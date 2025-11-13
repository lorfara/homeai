import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export interface KitchenAnalysis {
  layout: string;
  lighting: string;
  colors: string[];
  materials: string[];
  appliances: string[];
  dimensions: string;
  features: string[];
}

export interface StyleAnalysis {
  themes: string[];
  colors: string[];
  materials: string[];
  patterns: string[];
  mood: string;
}

export async function analyzeKitchenPhoto(kitchenPhotoBase64: string): Promise<KitchenAnalysis> {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyze this kitchen photo and extract the following details in JSON format:
{
  "layout": "description of the kitchen layout (L-shaped, galley, U-shaped, etc.)",
  "lighting": "description of lighting (natural, overhead, under-cabinet, etc.)",
  "colors": ["array of dominant colors"],
  "materials": ["array of materials visible (wood, granite, tile, etc.)"],
  "appliances": ["array of visible appliances"],
  "dimensions": "estimated size description (small, medium, large, spacious)",
  "features": ["array of notable features (island, peninsula, open shelving, etc.)"]
}

Be specific and concise.`,
          },
          {
            type: "image_url",
            image_url: {
              url: kitchenPhotoBase64,
            },
          },
        ],
      },
    ],
    max_tokens: 500,
  });

  const content = response.choices[0]?.message?.content || "{}";
  
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error("Failed to parse kitchen analysis:", error);
  }

  return {
    layout: "unknown",
    lighting: "unknown",
    colors: [],
    materials: [],
    appliances: [],
    dimensions: "unknown",
    features: [],
  };
}

export async function analyzeInspirationImages(inspirationImagesBase64: string[]): Promise<StyleAnalysis> {
  if (inspirationImagesBase64.length === 0) {
    return {
      themes: [],
      colors: [],
      materials: [],
      patterns: [],
      mood: "modern",
    };
  }

  const content = inspirationImagesBase64.map((img, idx) => ([
    {
      type: "text" as const,
      text: `Image ${idx + 1}:`,
    },
    {
      type: "image_url" as const,
      image_url: {
        url: img,
      },
    },
  ])).flat();

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyze these design inspiration images and extract common style elements in JSON format:
{
  "themes": ["array of design themes (modern, rustic, industrial, etc.)"],
  "colors": ["array of dominant colors"],
  "materials": ["array of featured materials"],
  "patterns": ["array of design patterns or motifs"],
  "mood": "overall mood/feeling"
}

Find common elements across all images.`,
          },
          ...content,
        ],
      },
    ],
    max_tokens: 500,
  });

  const responseContent = response.choices[0]?.message?.content || "{}";
  
  try {
    const jsonMatch = responseContent.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error("Failed to parse inspiration analysis:", error);
  }

  return {
    themes: [],
    colors: [],
    materials: [],
    patterns: [],
    mood: "modern",
  };
}
