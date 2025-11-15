import { analyzeKitchenPhoto, analyzeInspirationImages } from "./visionAnalysis";
import { calculateEstimatedCost } from "./utils/costEstimator";
import { jobManager, DesignJob } from "./jobs";
import OpenAI from "openai";
import { Buffer } from "node:buffer";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

export async function generateThreeDesigns(jobId: string): Promise<void> {
  const job = jobManager.getJob(jobId);
  if (!job) {
    console.error(`Job ${jobId} not found`);
    return;
  }

  try {
    // Update status to analyzing
    jobManager.updateJob(jobId, { status: 'analyzing' });

    // Phase 1: Analyze images with GPT-4 Vision (with fallback)
    let kitchenAnalysis = null;
    let inspirationAnalysis = null;

    if (job.kitchenPhoto) {
      try {
        console.log(`Analyzing kitchen photo for job ${jobId}...`);
        kitchenAnalysis = await analyzeKitchenPhoto(job.kitchenPhoto);
        console.log(`Kitchen analysis complete:`, kitchenAnalysis);
      } catch (error: any) {
        console.warn(`Vision analysis failed for kitchen photo, continuing without it:`, error.message);
        // Continue without kitchen analysis
      }
    }

    if (job.inspirationImages.length > 0) {
      try {
        console.log(`Analyzing ${job.inspirationImages.length} inspiration images for job ${jobId}...`);
        inspirationAnalysis = await analyzeInspirationImages(job.inspirationImages);
        console.log(`Inspiration analysis complete:`, inspirationAnalysis);
      } catch (error: any) {
        console.warn(`Vision analysis failed for inspiration images, continuing without it:`, error.message);
        // Continue without inspiration analysis
      }
    }

    // Update status to generating
    jobManager.updateJob(jobId, { status: 'generating' });

    // Phase 2: Generate 3 design variants
    const designPromises = [
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 1),
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 2),
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 3),
    ];

    const designs = await Promise.all(designPromises);

    // Calculate cost breakdown
    const costEstimate = calculateEstimatedCost(job.roomType, job.style, job.budget);

    // Update job with results
    jobManager.updateJob(jobId, {
      status: 'completed',
      completedAt: new Date(),
      results: {
        designs,
        costBreakdown: {
          total: costEstimate.total,
          labor: costEstimate.baseLabor,
          materials: costEstimate.materials,
          breakdown: costEstimate.breakdown,
        },
      },
    });

    console.log(`Job ${jobId} completed successfully with 3 designs`);
  } catch (error: any) {
    console.error(`Job ${jobId} failed:`, error);
    jobManager.updateJob(jobId, {
      status: 'failed',
      error: error.message,
      completedAt: new Date(),
    });
  }
}

async function generateSingleDesign(
  job: DesignJob,
  kitchenAnalysis: any,
  inspirationAnalysis: any,
  variantNumber: number
): Promise<{ imageUrl: string; conceptName: string; narrative: string }> {
  // Create variant-specific prompts
  const concepts = [
    {
      name: "Classic Elegance",
      emphasis: "timeless design with refined details and sophisticated materials",
    },
    {
      name: "Modern Minimalism",
      emphasis: "clean lines, minimal ornamentation, and functional efficiency",
    },
    {
      name: "Warm Contemporary",
      emphasis: "inviting textures, natural materials, and comfortable modern aesthetic",
    },
  ];

  const concept = concepts[variantNumber - 1];

  // Build enhanced prompt incorporating all analysis
  let promptParts = [
    `Professional interior design photograph of a ${job.roomType} renovation in ${job.style} style.`,
    `Design concept: ${concept.name} - ${concept.emphasis}.`,
  ];

  if (kitchenAnalysis) {
    promptParts.push(
      `Space characteristics: ${kitchenAnalysis.layout} layout, ${kitchenAnalysis.dimensions} size, ${kitchenAnalysis.lighting} lighting.`
    );
    if (kitchenAnalysis.features.length > 0) {
      promptParts.push(`Key features: ${kitchenAnalysis.features.join(", ")}.`);
    }
  }

  if (inspirationAnalysis && inspirationAnalysis.themes.length > 0) {
    promptParts.push(`Inspired by: ${inspirationAnalysis.themes.join(", ")} themes.`);
    if (inspirationAnalysis.colors.length > 0) {
      promptParts.push(`Color palette: ${inspirationAnalysis.colors.join(", ")}.`);
    }
  }

  // Add budget tier context
  const budgetTier = job.budget < 10000 ? "budget-friendly" : 
                     job.budget < 30000 ? "mid-range" : "high-end";
  promptParts.push(`${budgetTier} renovation quality.`);
  promptParts.push(`Dutch home interior, high-quality realistic photograph, professional lighting, architectural photography.`);

  const prompt = promptParts.join(" ");

  console.log(`Generating design variant ${variantNumber}:`, prompt.substring(0, 100) + "...");

  // Generate image using custom prompt
  const response = await openai.images.generate({
    model: "gpt-image-1",
    prompt,
    size: "1024x1024",
  });

  if (!response.data || !response.data[0]?.b64_json) {
    throw new Error("Failed to generate design image");
  }

  const base64 = response.data[0].b64_json;
  const imageBuffer = Buffer.from(base64, "base64");
  const base64Image = `data:image/png;base64,${imageBuffer.toString("base64")}`;

  // Create narrative description
  const narrative = createNarrative(concept, job, kitchenAnalysis, inspirationAnalysis);

  return {
    imageUrl: base64Image,
    conceptName: concept.name,
    narrative,
  };
}

function createNarrative(
  concept: { name: string; emphasis: string },
  job: DesignJob,
  kitchenAnalysis: any,
  inspirationAnalysis: any
): string {
  const parts = [
    `This ${concept.name} design brings ${concept.emphasis} to your ${job.roomType}.`,
  ];

  if (kitchenAnalysis && kitchenAnalysis.layout !== "unknown") {
    parts.push(`The design maximizes your ${kitchenAnalysis.layout} layout while enhancing natural flow.`);
  }

  if (inspirationAnalysis && inspirationAnalysis.themes.length > 0) {
    parts.push(`Drawing inspiration from your selected images, we've incorporated ${inspirationAnalysis.themes.slice(0, 2).join(" and ")} elements.`);
  }

  parts.push(`Perfect for a ${job.budget < 10000 ? "budget-conscious" : job.budget < 30000 ? "quality-focused" : "premium"} renovation.`);

  return parts.join(" ");
}
