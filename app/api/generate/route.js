import { NextResponse } from "next/server";
import { generatePanorama } from "@/lib/gemini";
import {
    horizontalShift,
    extractPerspective,
    validateEquirectangular,
} from "@/lib/equirectangularUtils";
import fs from "fs/promises";
import path from "path";

// Increase timeout for large panorama images
export const maxDuration = 120;
export const dynamic = "force-dynamic";

// Map resolution selector values to Gemini API imageConfig
function resolveImageConfig(resolution) {
    const aspectRatio = resolution?.aspectRatio || "21:9";
    const imageSize = resolution?.imageSize || "1K";
    return { aspectRatio, imageSize };
}

/**
 * Save image to generated_images directory and return URL path
 */
async function saveImage(imageBase64, mimeType, concept, roomIndex) {
    const outputDir = path.join(process.cwd(), "public", "generated_images");
    await fs.mkdir(outputDir, { recursive: true });

    const ext = mimeType?.includes("jpeg") ? "jpg" : "png";
    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, 19);
    const safeConcept = (concept || "room")
        .replace(/[^a-zA-Z0-9가-힣\s]/g, "")
        .trim()
        .slice(0, 30)
        .replace(/\s+/g, "_");
    const filename = `room_${(roomIndex || 0) + 1}_${safeConcept}_${timestamp}.${ext}`;

    const filePath = path.join(outputDir, filename);
    const buffer = Buffer.from(imageBase64, "base64");
    await fs.writeFile(filePath, buffer);

    // Return the public URL path
    return {
        filename,
        url: `/generated_images/${filename}`,
        size: buffer.length,
    };
}

/**
 * Load the equirectangular template reference image
 */
async function loadEquirectangularTemplate() {
    try {
        const templatePath = path.join(
            process.cwd(),
            "public",
            "reference",
            "equirectangular_template.jpg"
        );
        const buffer = await fs.readFile(templatePath);
        return buffer.toString("base64");
    } catch {
        console.warn("[Generate] Equirectangular template not found, skipping.");
        return null;
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const {
            mode,
            concept,
            doorStyle,
            referenceImageBase64,
            uploadedImageBase64,
            resolution,
            selectedPoint,
            roomCount,
        } = body;

        if (!concept) {
            return NextResponse.json(
                { error: "공간 컨셉을 입력해주세요." },
                { status: 400 }
            );
        }

        if (!process.env.GEMINI_API_KEY) {
            return NextResponse.json(
                {
                    error: "GEMINI_API_KEY가 설정되지 않았습니다. .env.local 파일을 확인해주세요.",
                },
                { status: 500 }
            );
        }

        const { aspectRatio, imageSize } = resolveImageConfig(resolution);
        const isPanorama = ["21:9", "16:9"].includes(aspectRatio);

        const hasUploadedImage = !!uploadedImageBase64;
        const uploadedImageNote = hasUploadedImage
            ? "\n- Use the uploaded reference image as a style/mood guide for the space's overall look and feel"
            : "";

        // Core equirectangular projection instructions
        const equirectangularInstructions = isPanorama
            ? `CRITICAL — Equirectangular Projection Requirements:
- This image MUST be an equirectangular projection (latitude-longitude projection)
- The image represents a full 360° horizontal × 180° vertical spherical view mapped onto a flat rectangle
- LEFT and RIGHT edges represent the SAME direction and must connect seamlessly when wrapped into a cylinder
- The HORIZONTAL CENTER is the front view (0° longitude)
- TOP edge = zenith (straight up) — objects stretched/distorted horizontally
- BOTTOM edge = nadir (straight down) — objects stretched/distorted horizontally
- Vertical CENTER LINE = horizon/equator with minimal distortion
- Floor visible as distorted circle at bottom, ceiling at top
- Straight lines appear as sinusoidal curves (except horizon and vertical meridians)
- The FIRST reference image shows the exact equirectangular projection format you MUST match
- DO NOT generate a regular flat photograph or a fisheye image`
            : `Composition Requirements:
- Create a well-composed, cinematic scene suitable for the ${aspectRatio} aspect ratio
- Use proper lighting and depth`;

        let prompt = "";
        const referenceImages = [];

        // ──────────────────────────────────────────────
        // 1. Always load equirectangular template for panorama modes
        // ──────────────────────────────────────────────
        if (isPanorama) {
            const templateBase64 = await loadEquirectangularTemplate();
            if (templateBase64) {
                referenceImages.push({
                    data: templateBase64,
                    mimeType: "image/jpeg",
                });
            }
        }

        // ──────────────────────────────────────────────
        // 2. Build prompt based on mode
        // ──────────────────────────────────────────────
        if (mode === "initial") {
            prompt = `Generate an equirectangular panoramic image.

Space concept: ${concept}
Door/portal style: ${doorStyle || "standard wooden door"}

${equirectangularInstructions}

Scene Requirements:
- Create a photorealistic, highly detailed interior space matching the concept
- Include a clearly visible door or portal matching the specified style on one wall
- The space should feel immersive, rich in detail, and atmospheric
- Use proper lighting suitable for VR/360° viewing
- Ensure consistent perspective distortion following equirectangular projection rules${uploadedImageNote}`;
        } else if (mode === "chain") {
            // Chain mode: build directional instruction
            let connectionInstruction;
            if (selectedPoint) {
                connectionInstruction = `- The user selected a specific viewpoint direction: ${selectedPoint.direction} (yaw: ${selectedPoint.yawDeg}°, pitch: ${selectedPoint.pitchDeg}°)
- The LAST reference image shows the perspective view from that direction in the previous space
- Generate a new 360° space that naturally continues from what is seen in that perspective view
- The transition/opening to the previous space should be at the camera's rear (opposite of center)`;
            } else {
                connectionInstruction = `- Keep the door/portal design from the reference image at the camera's rear (left and right edges)
- Blend the door/portal from the reference image seamlessly with the new space concept`;
            }

            prompt = `Generate an equirectangular panoramic image.

This is the NEXT room connected to the previous space shown in the reference image.

${equirectangularInstructions}

Connection Requirements:
${connectionInstruction}

Scene Requirements:
- The new space concept is: ${concept}
- Create a photorealistic, detailed interior that feels like a natural continuation
- Make the space feel rich, detailed, and atmospheric
- Use proper lighting suitable for VR/360° viewing${uploadedImageNote}`;
        } else {
            return NextResponse.json(
                { error: "잘못된 모드입니다. 'initial' 또는 'chain'을 사용해주세요." },
                { status: 400 }
            );
        }

        // ──────────────────────────────────────────────
        // 3. Add reference images
        // ──────────────────────────────────────────────

        // Chain mode: include the current room's panorama
        if (mode === "chain" && referenceImageBase64) {
            let base64Data = referenceImageBase64;
            // Strip data URL prefix if present
            if (base64Data.startsWith("data:")) {
                base64Data = base64Data.replace(/^data:image\/\w+;base64,/, "");
            }
            referenceImages.push({
                data: base64Data,
                mimeType: "image/png",
            });
        }

        // Chain mode + selectedPoint: extract perspective crop
        if (mode === "chain" && selectedPoint && referenceImageBase64) {
            try {
                let rawBase64 = referenceImageBase64;
                if (rawBase64.startsWith("data:")) {
                    rawBase64 = rawBase64.replace(/^data:image\/\w+;base64,/, "");
                }
                const refBuffer = Buffer.from(rawBase64, "base64");
                const perspectiveCrop = await extractPerspective(
                    refBuffer,
                    selectedPoint.yaw,
                    selectedPoint.pitch,
                    90,
                    512
                );
                referenceImages.push({
                    data: perspectiveCrop.toString("base64"),
                    mimeType: "image/png",
                });
                console.log(
                    `[Generate] Extracted perspective crop at yaw=${selectedPoint.yawDeg}°, pitch=${selectedPoint.pitchDeg}°`
                );
            } catch (err) {
                console.warn("[Generate] Failed to extract perspective crop:", err.message);
            }
        }

        // User-uploaded reference image (both modes)
        if (uploadedImageBase64) {
            const mimeMatch = uploadedImageBase64.match(/^data:(image\/\w+);base64,/);
            const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
            const base64Data = uploadedImageBase64.replace(/^data:image\/\w+;base64,/, "");
            referenceImages.push({
                data: base64Data,
                mimeType,
            });
        }

        // ──────────────────────────────────────────────
        // 4. Call Gemini API
        // ──────────────────────────────────────────────
        const options = { prompt, aspectRatio, imageSize };

        // Pass the first reference image as primary
        if (referenceImages.length > 0) {
            options.referenceImageBase64 = referenceImages[0].data;
            options.referenceImageMimeType = referenceImages[0].mimeType;
        }
        if (referenceImages.length > 1) {
            options.additionalImages = referenceImages.slice(1);
        }

        let result = await generatePanorama(options);
        let resultBase64 = result.imageBase64;

        // ──────────────────────────────────────────────
        // 5. Post-processing: Equirectangular validation + retry
        // ──────────────────────────────────────────────
        if (isPanorama) {
            const resultBuffer = Buffer.from(resultBase64, "base64");
            const validation = await validateEquirectangular(resultBuffer);

            if (!validation.valid) {
                console.warn(
                    `[Generate] Equirectangular validation failed: ${validation.reason}. Retrying with stronger prompt...`
                );

                // Retry with an even stronger prompt
                const retryPrompt =
                    prompt +
                    `\n\nIMPORTANT RETRY: The previous attempt failed equirectangular validation (${validation.reason}). 
You ABSOLUTELY MUST output in equirectangular projection format. 
Match the projection style of the FIRST reference image exactly.
The output MUST have the distinctive equirectangular distortion pattern.`;

                try {
                    const retryResult = await generatePanorama({
                        ...options,
                        prompt: retryPrompt,
                    });
                    resultBase64 = retryResult.imageBase64;
                    result = retryResult;
                    console.log("[Generate] Retry succeeded.");
                } catch (retryErr) {
                    console.warn(
                        "[Generate] Retry also failed, using original result:",
                        retryErr.message
                    );
                }
            } else {
                console.log("[Generate] Equirectangular validation passed.");
            }
        }

        // ──────────────────────────────────────────────
        // 6. Post-processing: Horizontal shift (point → center)
        // ──────────────────────────────────────────────
        if (isPanorama && selectedPoint && selectedPoint.yaw) {
            try {
                const shiftBuffer = Buffer.from(resultBase64, "base64");
                const shifted = await horizontalShift(shiftBuffer, selectedPoint.yaw);
                resultBase64 = shifted.toString("base64");
                console.log(
                    `[Generate] Applied horizontal shift: yaw=${selectedPoint.yawDeg}° → center`
                );
            } catch (err) {
                console.warn("[Generate] Horizontal shift failed:", err.message);
            }
        }

        // ──────────────────────────────────────────────
        // 7. Save to generated_images and return URL
        // ──────────────────────────────────────────────
        const mimeType = result.mimeType || "image/png";
        const saved = await saveImage(resultBase64, mimeType, concept, roomCount || 0);

        return NextResponse.json({
            imageUrl: saved.url,
            imageBase64: resultBase64,
            mimeType: mimeType,
            prompt: prompt,
            textResponse: result.textResponse,
            savedFile: saved.filename,
        });
    } catch (error) {
        console.error("Generation error:", error);
        return NextResponse.json(
            { error: error.message || "이미지 생성 중 오류가 발생했습니다." },
            { status: 500 }
        );
    }
}
