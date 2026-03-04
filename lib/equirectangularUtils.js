import sharp from "sharp";

/**
 * Horizontally shift an equirectangular image so that the given yaw angle
 * becomes the center (0° longitude) of the output image.
 *
 * @param {Buffer} imageBuffer - The source equirectangular image buffer
 * @param {number} yawRad - Yaw angle in radians (0 = current center)
 * @returns {Promise<Buffer>} Shifted image buffer (PNG)
 */
export async function horizontalShift(imageBuffer, yawRad) {
    const metadata = await sharp(imageBuffer).metadata();
    const { width, height } = metadata;

    // Normalize yaw to [0, 2π)
    let yaw = ((yawRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    // Convert yaw to pixel offset (yaw=0 is center, so π means full wrap)
    // In equirectangular: pixel x = (yaw / 2π) * width, with center at width/2
    const shiftPixels = Math.round((yaw / (2 * Math.PI)) * width);

    if (shiftPixels === 0 || shiftPixels === width) {
        return imageBuffer; // No shift needed
    }

    // Split image into two halves and swap
    // Left part: from shiftPixels to end
    // Right part: from 0 to shiftPixels
    const leftPart = await sharp(imageBuffer)
        .extract({ left: shiftPixels, top: 0, width: width - shiftPixels, height })
        .toBuffer();

    const rightPart = await sharp(imageBuffer)
        .extract({ left: 0, top: 0, width: shiftPixels, height })
        .toBuffer();

    // Composite: place leftPart at x=0, rightPart at x=(width-shiftPixels)
    const result = await sharp({
        create: {
            width,
            height,
            channels: 3,
            background: { r: 0, g: 0, b: 0 },
        },
    })
        .composite([
            { input: leftPart, left: 0, top: 0 },
            { input: rightPart, left: width - shiftPixels, top: 0 },
        ])
        .png()
        .toBuffer();

    return result;
}

/**
 * Extract a perspective (rectilinear) view from an equirectangular image.
 * Uses inverse mapping: for each pixel in the output, find the corresponding
 * pixel in the equirectangular source.
 *
 * @param {Buffer} imageBuffer - The source equirectangular image buffer
 * @param {number} yawRad - Center yaw in radians
 * @param {number} pitchRad - Center pitch in radians
 * @param {number} [fovDeg=90] - Horizontal field of view in degrees
 * @param {number} [outSize=512] - Output image size (square)
 * @returns {Promise<Buffer>} Perspective view image buffer (PNG)
 */
export async function extractPerspective(
    imageBuffer,
    yawRad,
    pitchRad,
    fovDeg = 90,
    outSize = 512
) {
    const meta = await sharp(imageBuffer).metadata();
    const srcW = meta.width;
    const srcH = meta.height;

    // Get raw pixel data from source
    const { data: srcData } = await sharp(imageBuffer)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    // Output buffer (RGBA)
    const outData = Buffer.alloc(outSize * outSize * 4);

    const fovRad = (fovDeg * Math.PI) / 180;
    const f = (outSize / 2) / Math.tan(fovRad / 2); // focal length in pixels

    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);

    for (let py = 0; py < outSize; py++) {
        for (let px = 0; px < outSize; px++) {
            // Normalized coordinates in perspective image (center = 0,0)
            const x = px - outSize / 2;
            const y = -(py - outSize / 2); // flip y (image y is top-down)

            // 3D ray direction in camera space (looking along z-axis)
            const dx = x;
            const dy = y;
            const dz = f;
            const norm = Math.sqrt(dx * dx + dy * dy + dz * dz);

            // Normalize
            let rx = dx / norm;
            let ry = dy / norm;
            let rz = dz / norm;

            // Rotate by pitch (around x-axis)
            const ry2 = ry * cosP - rz * sinP;
            const rz2 = ry * sinP + rz * cosP;
            const rx2 = rx;

            // Rotate by yaw (around y-axis)
            const rx3 = rx2 * cosY + rz2 * sinY;
            const rz3 = -rx2 * sinY + rz2 * cosY;
            const ry3 = ry2;

            // Convert to spherical coordinates
            const lon = Math.atan2(rx3, rz3); // [-π, π]
            const lat = Math.asin(Math.max(-1, Math.min(1, ry3))); // [-π/2, π/2]

            // Map to equirectangular pixel coordinates
            let srcX = ((lon / Math.PI + 1) / 2) * srcW; // [0, srcW]
            let srcY = ((0.5 - lat / Math.PI)) * srcH;   // [0, srcH]

            // Clamp and wrap
            srcX = ((srcX % srcW) + srcW) % srcW;
            srcY = Math.max(0, Math.min(srcH - 1, srcY));

            // Nearest-neighbor sampling
            const sx = Math.floor(srcX);
            const sy = Math.floor(srcY);
            const srcIdx = (sy * srcW + sx) * 4;
            const outIdx = (py * outSize + px) * 4;

            outData[outIdx] = srcData[srcIdx];         // R
            outData[outIdx + 1] = srcData[srcIdx + 1]; // G
            outData[outIdx + 2] = srcData[srcIdx + 2]; // B
            outData[outIdx + 3] = 255;                 // A
        }
    }

    return sharp(outData, {
        raw: { width: outSize, height: outSize, channels: 4 },
    })
        .png()
        .toBuffer();
}

/**
 * Validate whether an image looks like an equirectangular projection.
 * Checks:
 * 1. Aspect ratio (should be roughly 2:1 to 2.33:1 for 21:9)
 * 2. Left-right edge color similarity (seamless wrap check)
 *
 * @param {Buffer} imageBuffer - Image buffer to validate
 * @returns {Promise<{valid: boolean, reason: string}>}
 */
export async function validateEquirectangular(imageBuffer) {
    const meta = await sharp(imageBuffer).metadata();
    const { width, height } = meta;
    const ratio = width / height;

    // Check 1: Aspect ratio should be >= 1.7 (close to 16:9 or wider)
    if (ratio < 1.7) {
        return {
            valid: false,
            reason: `비율 불일치: ${ratio.toFixed(2)}:1 (최소 1.7:1 이상 필요)`,
        };
    }

    // Check 2: Left-right edge color similarity
    // Sample pixels along the left and right edges and compare average colors
    const { data } = await sharp(imageBuffer)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const sampleCount = Math.min(height, 50);
    const step = Math.max(1, Math.floor(height / sampleCount));
    let totalDiff = 0;
    let samples = 0;

    for (let y = 0; y < height; y += step) {
        // Left edge pixel (x=0)
        const leftIdx = (y * width + 0) * 4;
        // Right edge pixel (x=width-1)
        const rightIdx = (y * width + (width - 1)) * 4;

        const dr = Math.abs(data[leftIdx] - data[rightIdx]);
        const dg = Math.abs(data[leftIdx + 1] - data[rightIdx + 1]);
        const db = Math.abs(data[leftIdx + 2] - data[rightIdx + 2]);

        totalDiff += (dr + dg + db) / 3;
        samples++;
    }

    const avgDiff = totalDiff / samples;

    // If average difference is > 80 (out of 255), edges are likely not seamless
    // This is a lenient threshold since generated images may not be perfectly seamless
    if (avgDiff > 80) {
        return {
            valid: false,
            reason: `좌우 엣지 불연속: 평균 차이 ${avgDiff.toFixed(1)} (80 이하 필요)`,
        };
    }

    return { valid: true, reason: "검증 통과" };
}
