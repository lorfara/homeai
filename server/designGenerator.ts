import { analyzeKitchenPhoto, analyzeInspirationImages } from "./visionAnalysis";
import { calculateEstimatedCost, CostEstimate } from "./utils/costEstimator";
import { jobManager, DesignJob, DesignVariant } from "./jobs";
import OpenAI, { toFile } from "openai";
import { Buffer } from "node:buffer";
import { randomUUID } from "crypto";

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

    // Calculate base cost estimate once for all design variants
    const baseCostEstimate = calculateEstimatedCost(job.roomType, job.style, job.budget);

    // Update status to generating
    jobManager.updateJob(jobId, { status: 'generating' });

    // Phase 2: Generate 3 design variants with shared base cost
    const designPromises = [
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 1, baseCostEstimate),
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 2, baseCostEstimate),
      generateSingleDesign(job, kitchenAnalysis, inspirationAnalysis, 3, baseCostEstimate),
    ];

    const designs = await Promise.all(designPromises);

    // Update job with results
    jobManager.updateJob(jobId, {
      status: 'completed',
      completedAt: new Date(),
      results: {
        designs,
        costBreakdown: {
          total: baseCostEstimate.total,
          labor: baseCostEstimate.baseLabor,
          materials: baseCostEstimate.materials,
          breakdown: baseCostEstimate.breakdown,
        },
        userBudget: job.budget,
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
  variantNumber: number,
  baseCostEstimate: CostEstimate
): Promise<DesignVariant> {
  // Create variant-specific prompts with cost multipliers
  const concepts = [
    {
      name: "Classic Elegance",
      emphasis: "timeless design with refined details and sophisticated materials",
      costMultiplier: 1.15, // Higher cost for classic materials
    },
    {
      name: "Modern Minimalism",
      emphasis: "clean lines, minimal ornamentation, and functional efficiency",
      costMultiplier: 0.95, // Lower cost due to simplicity
    },
    {
      name: "Warm Contemporary",
      emphasis: "inviting textures, natural materials, and comfortable modern aesthetic",
      costMultiplier: 1.05, // Moderate cost for natural materials
    },
  ];

  const concept = concepts[variantNumber - 1];

  // Build renovation prompt for editing
  let promptParts = [
    `Transform this ${job.roomType} with a ${job.style} style renovation.`,
    `Apply ${concept.name} design concept: ${concept.emphasis}.`,
  ];

  if (inspirationAnalysis && inspirationAnalysis.themes.length > 0) {
    promptParts.push(`Incorporate ${inspirationAnalysis.themes.join(", ")} elements.`);
    if (inspirationAnalysis.colors.length > 0) {
      promptParts.push(`Use colors: ${inspirationAnalysis.colors.join(", ")}.`);
    }
  }

  // Add budget tier context
  const budgetTier = job.budget < 10000 ? "budget-friendly" : 
                     job.budget < 30000 ? "mid-range" : "high-end";
  promptParts.push(`${budgetTier} quality finishes.`);
  promptParts.push(`Bright, well-lit space with abundant natural light and excellent illumination.`);
  promptParts.push(`Professional interior design, realistic, maintain the room structure.`);

  const prompt = promptParts.join(" ");

  console.log(`Generating design variant ${variantNumber} (${job.kitchenPhoto ? 'editing existing space' : 'from scratch'}):`, prompt.substring(0, 100) + "...");

  let response;
  
  if (job.kitchenPhoto) {
    // Use image editing to transform the existing space
    // Convert base64 to buffer
    const base64Data = job.kitchenPhoto.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');
    
    // Create a File object using OpenAI's toFile helper
    const file = await toFile(imageBuffer, 'kitchen.png', { type: 'image/png' });
    
    response = await openai.images.edit({
      model: "gpt-image-1",
      image: file,
      prompt,
    });
  } else {
    // Generate from scratch if no photo provided
    const fullPrompt = `Professional interior design photograph of a ${job.roomType} renovation in ${job.style} style. ${prompt}`;
    response = await openai.images.generate({
      model: "gpt-image-1",
      prompt: fullPrompt,
      size: "1024x1024",
    });
  }

  if (!response.data || !response.data[0]?.b64_json) {
    throw new Error("Failed to generate design image");
  }

  const base64 = response.data[0].b64_json;
  const imageBuffer = Buffer.from(base64, "base64");
  const base64Image = `data:image/png;base64,${imageBuffer.toString("base64")}`;

  // Create narrative description
  const narrative = createNarrative(concept, job, kitchenAnalysis, inspirationAnalysis, !!job.kitchenPhoto);

  // Calculate concept-specific cost estimate from shared base
  const adjustedTotal = Math.round(baseCostEstimate.total * concept.costMultiplier);
  const labor = Math.round(adjustedTotal * 0.4);
  const materials = Math.round(adjustedTotal * 0.6);
  
  // Adjust breakdown proportionally from shared base
  const breakdown: Record<string, number> = {};
  for (const [key, value] of Object.entries(baseCostEstimate.breakdown)) {
    breakdown[key] = Math.round((value as number) * concept.costMultiplier);
  }

  return {
    designId: randomUUID(),
    imageUrl: base64Image,
    conceptName: concept.name,
    narrative,
    conceptPrompt: prompt,
    version: 1,
    costBreakdown: {
      total: adjustedTotal,
      labor,
      materials,
      breakdown,
    },
  };
}

export async function regenerateDesignVariant(
  jobId: string,
  designId: string,
  adjustments: string
): Promise<void> {
  const job = jobManager.getJob(jobId);
  if (!job || !job.results?.designs) {
    throw new Error("Job or designs not found");
  }

  const designIndex = job.results.designs.findIndex(d => d.designId === designId);
  if (designIndex === -1) {
    throw new Error("Design variant not found");
  }

  const originalDesign = job.results.designs[designIndex];

  try {
    console.log(`Regenerating design ${designId} for job ${jobId} with adjustments: ${adjustments}`);

    // Build the modified prompt by combining original concept with adjustments
    // Ensure brightness is maintained even with modifications
    const modifiedPrompt = `${originalDesign.conceptPrompt} Additionally, ${adjustments}. Ensure bright, well-lit space with excellent illumination.`;

    console.log(`Modified prompt:`, modifiedPrompt.substring(0, 100) + "...");

    let response;

    // Use the original kitchen photo if available, or use the generated design image
    if (job.kitchenPhoto) {
      const base64Data = job.kitchenPhoto.replace(/^data:image\/\w+;base64,/, '');
      const imageBuffer = Buffer.from(base64Data, 'base64');
      const file = await toFile(imageBuffer, 'kitchen.png', { type: 'image/png' });

      response = await openai.images.edit({
        model: "gpt-image-1",
        image: file,
        prompt: modifiedPrompt,
      });
    } else {
      // If no original photo, use the previous design image as the base
      const previousImageData = originalDesign.imageUrl.replace(/^data:image\/\w+;base64,/, '');
      const imageBuffer = Buffer.from(previousImageData, 'base64');
      const file = await toFile(imageBuffer, 'design.png', { type: 'image/png' });

      response = await openai.images.edit({
        model: "gpt-image-1",
        image: file,
        prompt: modifiedPrompt,
      });
    }

    if (!response.data || !response.data[0]?.b64_json) {
      throw new Error("Failed to regenerate design image");
    }

    const base64 = response.data[0].b64_json;
    const imageBuffer = Buffer.from(base64, "base64");
    const base64Image = `data:image/png;base64,${imageBuffer.toString("base64")}`;

    // Recalculate cost - apply a small modifier based on adjustments
    // (In practice, you might want more sophisticated cost analysis)
    const costMultiplier = 1.0; // Default: no change
    const adjustedTotal = Math.round(originalDesign.costBreakdown.total * costMultiplier);
    const labor = Math.round(adjustedTotal * 0.4);
    const materials = Math.round(adjustedTotal * 0.6);

    const breakdown: Record<string, number> = {};
    for (const [key, value] of Object.entries(originalDesign.costBreakdown.breakdown)) {
      breakdown[key] = Math.round((value as number) * costMultiplier);
    }

    // Update modification history
    const modificationHistory = originalDesign.modificationHistory || [];
    modificationHistory.push({
      adjustments,
      timestamp: new Date(),
    });

    // Create updated design variant with incremented version
    const updatedDesign: DesignVariant = {
      ...originalDesign,
      imageUrl: base64Image,
      conceptPrompt: modifiedPrompt,
      version: originalDesign.version + 1,
      costBreakdown: {
        total: adjustedTotal,
        labor,
        materials,
        breakdown,
      },
      modificationHistory,
    };

    // Update the design in the job results
    job.results.designs[designIndex] = updatedDesign;
    jobManager.updateJob(jobId, { results: job.results });

    console.log(`Design ${designId} regenerated successfully as version ${updatedDesign.version}`);
  } catch (error: any) {
    console.error(`Failed to regenerate design ${designId}:`, error);
    throw error;
  }
}

function createNarrative(
  concept: { name: string; emphasis: string; costMultiplier: number },
  job: DesignJob,
  kitchenAnalysis: any,
  inspirationAnalysis: any,
  hasPhoto: boolean
): string {
  const parts = [
    hasPhoto 
      ? `This ${concept.name} transformation of your ${job.roomType} brings ${concept.emphasis}.`
      : `This ${concept.name} design brings ${concept.emphasis} to your ${job.roomType}.`,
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
