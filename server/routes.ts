import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateRenovationDesign } from "./openai";
import { calculateEstimatedCost } from "./utils/costEstimator";
import { chatWithAssistant } from "./chat";
import { z } from "zod";

const generateDesignSchema = z.object({
  roomType: z.string().min(1, "Room type is required"),
  style: z.string().min(1, "Style is required"),
  budget: z.number().min(1000, "Budget must be at least 1000"),
});

const estimateCostSchema = z.object({
  roomType: z.string().min(1, "Room type is required"),
  style: z.string().min(1, "Style is required"),
  budget: z.number().min(1000, "Budget must be at least 1000"),
});

const chatSchema = z.object({
  message: z.string().min(1, "Message is required"),
  conversationHistory: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string(),
    })
  ),
  isRespondingToConfirmation: z.boolean().optional().default(false),
});

export async function registerRoutes(app: Express): Promise<Server> {
  
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  app.post("/api/generate-design", async (req, res) => {
    try {
      const validatedData = generateDesignSchema.parse(req.body);
      const { roomType, style, budget } = validatedData;

      const imageBuffer = await generateRenovationDesign(roomType, style, budget);
      const base64Image = imageBuffer.toString("base64");
      const dataUrl = `data:image/png;base64,${base64Image}`;

      const costEstimate = calculateEstimatedCost(roomType, style, budget);

      res.json({
        success: true,
        designImageUrl: dataUrl,
        estimatedCost: costEstimate.total,
        costBreakdown: costEstimate,
      });
    } catch (error: any) {
      console.error("Design generation error:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || "Failed to generate design",
      });
    }
  });

  app.post("/api/estimate-cost", async (req, res) => {
    try {
      const validatedData = estimateCostSchema.parse(req.body);
      const { roomType, style, budget } = validatedData;

      const costEstimate = calculateEstimatedCost(roomType, style, budget);

      res.json({
        success: true,
        estimate: costEstimate,
      });
    } catch (error: any) {
      console.error("Cost estimation error:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || "Failed to estimate cost",
      });
    }
  });

  app.get("/api/contractors", async (req, res) => {
    try {
      const { specialization, location } = req.query;

      const filters = {
        specialization: specialization as string | undefined,
        location: location as string | undefined,
      };

      const contractors = await storage.getContractors(filters);

      res.json({
        success: true,
        contractors,
      });
    } catch (error: any) {
      console.error("Get contractors error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch contractors",
      });
    }
  });

  app.get("/api/contractors/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const contractor = await storage.getContractor(id);

      if (!contractor) {
        return res.status(404).json({
          success: false,
          error: "Contractor not found",
        });
      }

      res.json({
        success: true,
        contractor,
      });
    } catch (error: any) {
      console.error("Get contractor error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch contractor",
      });
    }
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const validatedData = chatSchema.parse(req.body);
      const { message, conversationHistory, isRespondingToConfirmation } = validatedData;

      const { message: assistantMessage, renovationDetails, readyToGenerate, askingForConfirmation } = await chatWithAssistant(
        message,
        conversationHistory,
        isRespondingToConfirmation || false
      );

      // Only generate the design if user has confirmed AND we have all the information
      if (readyToGenerate && renovationDetails.roomType && renovationDetails.style && renovationDetails.budget) {
        const imageBuffer = await generateRenovationDesign(
          renovationDetails.roomType,
          renovationDetails.style,
          renovationDetails.budget
        );
        const base64Image = imageBuffer.toString("base64");
        const dataUrl = `data:image/png;base64,${base64Image}`;

        const costEstimate = calculateEstimatedCost(
          renovationDetails.roomType,
          renovationDetails.style,
          renovationDetails.budget
        );

        return res.json({
          success: true,
          message: "Perfect! I'm generating your personalized renovation design now. This will take about 45-60 seconds...",
          designImageUrl: dataUrl,
          estimatedCost: costEstimate.total,
          costBreakdown: costEstimate,
        });
      }

      // Otherwise, just return the chat message
      res.json({
        success: true,
        message: assistantMessage,
        askingForConfirmation,
      });
    } catch (error: any) {
      console.error("Chat error:", error);

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || "Failed to process chat message",
      });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
