import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Models to try in order (fallback chain)
const MODEL_CHAIN = [
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-preview-05-20",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generate an equirectangular panorama image using Gemini.
 * Includes retry logic with exponential backoff and model fallback.
 *
 * @param {object} options
 * @param {string} options.prompt - The text prompt for generation
 * @param {string} [options.referenceImageBase64] - Base64-encoded reference image
 * @param {string} [options.referenceImageMimeType] - MIME type of the reference image
 * @param {Array} [options.additionalImages] - Additional reference images
 * @param {string} [options.aspectRatio] - Aspect ratio (e.g. "21:9")
 * @param {string} [options.imageSize] - Output size tier ("0.5K", "1K", "2K", "4K")
 * @returns {Promise<{imageBase64: string, mimeType: string, textResponse: string}>}
 */
export async function generatePanorama({
  prompt,
  referenceImageBase64,
  referenceImageMimeType = "image/png",
  additionalImages = [],
  aspectRatio,
  imageSize,
}) {
  const contents = [];
  const parts = [];

  // If there's a primary reference image, include it first
  if (referenceImageBase64) {
    parts.push({
      inlineData: {
        mimeType: referenceImageMimeType,
        data: referenceImageBase64,
      },
    });
  }

  // Include any additional reference images
  for (const img of additionalImages) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType || "image/png",
        data: img.data,
      },
    });
  }

  // Add text prompt
  parts.push({ text: prompt });
  contents.push({ role: "user", parts });

  // Build config with imageConfig for aspect ratio and size control
  const config = {
    responseModalities: ["TEXT", "IMAGE"],
  };

  if (aspectRatio || imageSize) {
    config.imageConfig = {};
    if (aspectRatio) config.imageConfig.aspectRatio = aspectRatio;
    if (imageSize) config.imageConfig.imageSize = imageSize;
  }

  const MAX_RETRIES = 2;
  let lastError = null;

  for (const model of MODEL_CHAIN) {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        console.log(
          `[Gemini] Attempting model=${model}, attempt=${attempt + 1}/${MAX_RETRIES + 1}`
        );

        const response = await ai.models.generateContent({
          model,
          contents,
          config,
        });

        // Extract image and text from response
        let imageBase64 = null;
        let mimeType = null;
        let textResponse = "";

        if (response.candidates && response.candidates[0]) {
          const candidate = response.candidates[0];
          if (candidate.content && candidate.content.parts) {
            for (const part of candidate.content.parts) {
              if (part.inlineData) {
                imageBase64 = part.inlineData.data;
                mimeType = part.inlineData.mimeType;
              }
              if (part.text) {
                textResponse += part.text;
              }
            }
          }
        }

        if (!imageBase64) {
          throw new Error(
            "Gemini did not return an image. Response: " + textResponse
          );
        }

        console.log(`[Gemini] Success with model=${model}`);
        return { imageBase64, mimeType, textResponse };
      } catch (err) {
        lastError = err;
        const status = err?.status || err?.code;

        // Rate limit (429) — wait and retry
        if (status === 429 || String(err.message).includes("429")) {
          const waitMs = Math.pow(2, attempt) * 3000;
          console.warn(
            `[Gemini] Rate limited (429). Waiting ${waitMs}ms before retry...`
          );
          await sleep(waitMs);
          continue;
        }

        // Server error (5xx) — retry
        if (status >= 500 && status < 600) {
          const waitMs = Math.pow(2, attempt) * 2000;
          console.warn(
            `[Gemini] Server error (${status}). Waiting ${waitMs}ms before retry...`
          );
          await sleep(waitMs);
          continue;
        }

        // Other errors — don't retry, move to next model
        console.error(`[Gemini] Non-retryable error with model=${model}:`, err.message);
        break;
      }
    }
  }

  throw lastError || new Error("All Gemini models and retries exhausted.");
}
