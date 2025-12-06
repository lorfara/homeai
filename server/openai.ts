import OpenAI from "openai";
import { Buffer } from "node:buffer";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

export async function generateRenovationDesign(
  roomType: string,
  style: string,
  budget: number
): Promise<Buffer> {
  const budgetTier = budget < 10000 ? "budget-friendly" : budget < 30000 ? "mid-range" : "high-end";
  
  const prompt = `A beautifully renovated ${roomType} in ${style} style. ${budgetTier} renovation with professional interior design. Modern American home interior, bright natural lighting, high-quality photography, architectural digest style. Clean, inviting, and functional space showcasing the best of ${style} design aesthetics. No text or labels in the image.`;

  const response = await openai.images.generate({
    model: "gpt-image-1",
    prompt,
    size: "1024x1024",
  });

  if (!response.data || !response.data[0]?.b64_json) {
    throw new Error("Failed to generate design image");
  }

  const base64 = response.data[0].b64_json;
  return Buffer.from(base64, "base64");
}
