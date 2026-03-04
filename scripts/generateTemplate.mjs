// Generate a simple equirectangular reference template image
// This creates a gradient-based image that clearly shows equirectangular characteristics:
// - Grid lines that curve correctly for the projection
// - Seamless left-right edges
// - Zenith/nadir distortion at top/bottom
import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const W = 1024;
const H = 512; // 2:1 ratio
const channels = 3;
const data = Buffer.alloc(W * H * channels);

for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
        const idx = (y * W + x) * channels;

        // Map to spherical coordinates
        const lon = ((x / W) * 2 - 1) * Math.PI; // [-π, π]
        const lat = ((0.5 - y / H)) * Math.PI;     // [-π/2, π/2]

        // Create a simple room-like pattern
        // Floor and ceiling: darker at extremes
        const latFactor = Math.cos(lat);

        // Grid lines (longitude and latitude)
        const lonGrid = Math.abs(Math.sin(lon * 4)) < 0.05 ? 1 : 0;
        const latGrid = Math.abs(Math.sin(lat * 6)) < 0.05 ? 1 : 0;

        // Base color: warm room tone
        let r = Math.floor(180 * latFactor + 40);
        let g = Math.floor(160 * latFactor + 30);
        let b = Math.floor(140 * latFactor + 20);

        // Grid lines in darker color
        if (lonGrid || latGrid) {
            r = Math.floor(r * 0.5);
            g = Math.floor(g * 0.5);
            b = Math.floor(b * 0.5);
        }

        // Horizon line highlight
        if (Math.abs(lat) < 0.03) {
            r = Math.min(255, r + 60);
            g = Math.min(255, g + 60);
            b = Math.min(255, b + 20);
        }

        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, b));
    }
}

const outputPath = path.join(__dirname, "..", "public", "reference", "equirectangular_template.jpg");
await sharp(data, { raw: { width: W, height: H, channels } })
    .jpeg({ quality: 60 })
    .toFile(outputPath);

console.log(`Template written to ${outputPath} (${W}x${H})`);
