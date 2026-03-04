import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

export async function POST(request) {
    try {
        const body = await request.json();
        const { imageBase64, mimeType, roomIndex, concept } = body;

        if (!imageBase64) {
            return NextResponse.json(
                { error: "이미지 데이터가 없습니다." },
                { status: 400 }
            );
        }

        // Save to public/generated_images for Next.js static serving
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
        const filename = `room_${roomIndex + 1}_${safeConcept}_${timestamp}.${ext}`;

        const filePath = path.join(outputDir, filename);
        const buffer = Buffer.from(imageBase64, "base64");
        await fs.writeFile(filePath, buffer);

        return NextResponse.json({
            success: true,
            filename,
            url: `/generated_images/${filename}`,
            size: buffer.length,
        });
    } catch (error) {
        console.error("Save error:", error);
        return NextResponse.json(
            { error: error.message || "이미지 저장 중 오류가 발생했습니다." },
            { status: 500 }
        );
    }
}
