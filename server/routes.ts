import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateRenovationDesign } from "./openai";
import { calculateEstimatedCost } from "./utils/costEstimator";
import { chatWithAssistant } from "./chat";
import { z } from "zod";
import { jobManager } from "./jobs";
import { generateThreeDesigns } from "./designGenerator";
import { setupAuth, isAuthenticated } from "./replitAuth";
import type { InsertProjectDesign, InsertProjectAsset, InsertProjectMessage } from "@shared/schema";
import { insertProjectMessageSchema } from "@shared/schema";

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

const designRequestSchema = z.object({
  roomType: z.string().min(1, "Room type is required"),
  style: z.string().min(1, "Style is required"),
  budget: z.number().min(1000, "Budget must be at least 1000"),
  kitchenPhoto: z.string().optional(),
  inspirationImages: z.array(z.string()).optional().default([]),
});

const regenerateDesignSchema = z.object({
  adjustments: z.string().min(1, "Adjustments description is required"),
});

// Helper function to extract designs from messages
function extractDesignsFromMessages(messages: any[]): Omit<InsertProjectDesign, 'projectId'>[] {
  const designs: Omit<InsertProjectDesign, 'projectId'>[] = [];
  
  for (const message of messages) {
    if (message.designs && Array.isArray(message.designs)) {
      // Get jobId from message to link designs to their originating message
      const jobId = message.jobId || null;
      
      for (const design of message.designs) {
        designs.push({
          designId: design.designId,
          jobId: jobId, // Link design to originating message
          imageUrl: design.imageUrl,
          conceptName: design.conceptName,
          narrative: design.narrative,
          conceptPrompt: design.conceptPrompt,
          version: design.version || 1,
          modificationHistory: design.modificationHistory || [],
          costBreakdown: design.costBreakdown,
          isSelected: 0,
        });
      }
    }
  }
  
  return designs;
}

// Helper function to extract assets (photos) from messages
function extractAssetsFromMessages(messages: any[]): Omit<InsertProjectAsset, 'projectId'>[] {
  const assets: Omit<InsertProjectAsset, 'projectId'>[] = [];
  
  for (const message of messages) {
    // Get jobId from message to link assets to their originating message
    const jobId = message.jobId || null;
    
    // Extract kitchen photo
    if (message.kitchenPhoto) {
      assets.push({
        jobId: jobId,
        assetType: 'kitchen_photo',
        assetUrl: message.kitchenPhoto,
      });
    }
    
    // Extract inspiration images
    if (message.inspirationImages && Array.isArray(message.inspirationImages)) {
      for (const imageUrl of message.inspirationImages) {
        assets.push({
          jobId: jobId,
          assetType: 'inspiration_image',
          assetUrl: imageUrl,
        });
      }
    }
  }
  
  return assets;
}

// Helper function to reconstruct messages with designs and assets from database
function reconstructMessagesWithDesignsAndAssets(
  dbMessages: any[],
  designs: any[],
  assets: any[]
): any[] {
  // Group designs by jobId for efficient lookup
  const designsByJobId = new Map<string, any[]>();
  for (const design of designs) {
    const jobId = design.jobId || 'no-job';
    if (!designsByJobId.has(jobId)) {
      designsByJobId.set(jobId, []);
    }
    designsByJobId.get(jobId)!.push(design);
  }
  
  // Group assets by jobId for efficient lookup
  const assetsByJobId = new Map<string, { kitchenPhoto?: string; inspirationImages: string[] }>();
  for (const asset of assets) {
    const jobId = asset.jobId || 'no-job';
    if (!assetsByJobId.has(jobId)) {
      assetsByJobId.set(jobId, { inspirationImages: [] });
    }
    
    const jobAssets = assetsByJobId.get(jobId)!;
    if (asset.assetType === 'kitchen_photo') {
      jobAssets.kitchenPhoto = asset.assetUrl;
    } else if (asset.assetType === 'inspiration_image') {
      jobAssets.inspirationImages.push(asset.assetUrl);
    }
  }
  
  // Reconstruct messages
  return dbMessages.map((msg: any) => {
    // Start with message content from database
    const message: any = {
      role: msg.role,
      content: msg.content,
      ...(msg.metadata || {}),
    };
    
    // IMPORTANT: Drop any designs/assets from metadata - database is source of truth
    // This prevents stale data from appearing after load
    delete message.designs;
    delete message.kitchenPhoto;
    delete message.inspirationImages;
    
    // Add designs ONLY from database if this message has a jobId and we have matching designs
    if (message.jobId) {
      const matchingDesigns = designsByJobId.get(message.jobId);
      if (matchingDesigns && matchingDesigns.length > 0) {
        message.designs = matchingDesigns.map(d => ({
          designId: d.designId,
          imageUrl: d.imageUrl,
          conceptName: d.conceptName,
          narrative: d.narrative,
          conceptPrompt: d.conceptPrompt,
          version: d.version,
          modificationHistory: d.modificationHistory,
          costBreakdown: d.costBreakdown,
        }));
      }
      
      // Add photos ONLY from database if this message has matching assets
      const matchingAssets = assetsByJobId.get(message.jobId);
      if (matchingAssets) {
        if (matchingAssets.kitchenPhoto) {
          message.kitchenPhoto = matchingAssets.kitchenPhoto;
        }
        if (matchingAssets.inspirationImages.length > 0) {
          message.inspirationImages = matchingAssets.inspirationImages;
        }
      }
    }
    
    return message;
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Increase payload limit to handle large base64 images (up to 50MB)
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Setup authentication
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Project routes (protected)
  app.get('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projects = await storage.getUserProjects(userId);
      res.json({ success: true, projects });
    } catch (error: any) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { messages, ...projectData } = req.body;
      
      // If messages are provided, use atomic transaction to create everything together
      if (messages && Array.isArray(messages)) {
        // Extract designs and assets from messages
        const designs = extractDesignsFromMessages(messages);
        const assets = extractAssetsFromMessages(messages);
        
        // Transform and validate messages from frontend format to database format
        // Note: projectId will be set by the storage method after project creation
        const validatedMessages: InsertProjectMessage[] = messages.map(msg => {
          // Extract metadata fields from message object
          const { role, content, ...metadata } = msg;
          
          // Create message object for validation (projectId will be added later)
          const messageToValidate = {
            projectId: 'temp', // Placeholder, will be replaced in storage method
            role,
            content,
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          };
          
          // Validate using schema
          const validated = insertProjectMessageSchema.parse(messageToValidate);
          return validated;
        });

        // Use atomic transaction to create project, messages, designs, and assets together
        const result = await storage.createProjectWithMessagesDesignsAndAssets(
          { ...projectData, userId },
          validatedMessages,
          designs,
          assets
        );
        
        res.json({ success: true, project: result.project });
      } else {
        // No messages provided, just create the project
        const project = await storage.createProject({
          ...projectData,
          userId,
        });
        
        res.json({ success: true, project });
      }
    } catch (error: any) {
      console.error("Error creating project:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ success: false, error: "Project not found" });
      }

      if (project.userId !== userId) {
        return res.status(403).json({ success: false, error: "Forbidden" });
      }

      // Load all project data
      const designs = await storage.getProjectDesigns(project.id);
      const dbMessages = await storage.getProjectMessages(project.id);
      const assets = await storage.getProjectAssets(project.id);

      // Reconstruct messages with designs and assets integrated
      const messages = reconstructMessagesWithDesignsAndAssets(dbMessages, designs, assets);

      res.json({
        success: true,
        project: {
          ...project,
          messages,
        },
      });
    } catch (error: any) {
      console.error("Error fetching project:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.patch('/api/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ success: false, error: "Project not found" });
      }

      if (project.userId !== userId) {
        return res.status(403).json({ success: false, error: "Forbidden" });
      }

      const { messages, ...projectData } = req.body;

      // If messages are provided, validate and use atomic transaction
      if (messages !== undefined) {
        // Validate that messages is an array
        if (!Array.isArray(messages)) {
          return res.status(400).json({
            success: false,
            error: "Invalid payload: messages must be an array",
          });
        }
        
        // Extract designs and assets from messages
        const designs = extractDesignsFromMessages(messages);
        const assets = extractAssetsFromMessages(messages);
        
        // Transform and validate messages from frontend format to database format
        const validatedMessages: InsertProjectMessage[] = messages.map(msg => {
          // Extract metadata fields from message object
          const { role, content, ...metadata } = msg;
          
          // Create message object for validation
          const messageToValidate = {
            projectId: req.params.id,
            role,
            content,
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          };
          
          // Validate using schema
          const validated = insertProjectMessageSchema.parse(messageToValidate);
          return validated;
        });

        // Use atomic transaction to update project, messages, designs, and assets together
        const result = await storage.updateProjectWithMessagesDesignsAndAssets(
          req.params.id,
          projectData,
          validatedMessages,
          designs,
          assets
        );
        
        return res.json({ 
          success: true, 
          project: {
            ...result.project,
            messages: result.messages.map((msg: any) => ({
              role: msg.role,
              content: msg.content,
              ...(msg.metadata || {}),
            })),
          }
        });
      }
      
      // If no messages provided, just update the project
      const updated = await storage.updateProject(req.params.id, projectData);
      res.json({ success: true, project: updated });
    } catch (error: any) {
      console.error("Error updating project:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }
      
      if (error.message?.includes("Invalid message")) {
        return res.status(400).json({ success: false, error: error.message });
      }
      
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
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

  // New async design generation endpoints
  app.post("/api/design-requests", async (req, res) => {
    try {
      const validatedData = designRequestSchema.parse(req.body);
      const { roomType, style, budget, kitchenPhoto, inspirationImages } = validatedData;

      // Create job
      const jobId = jobManager.createJob({
        roomType,
        style,
        budget,
        kitchenPhoto,
        inspirationImages: inspirationImages || [],
      });

      // Start async generation (don't await - let it run in background)
      generateThreeDesigns(jobId).catch((error) => {
        console.error(`Background job ${jobId} failed:`, error);
      });

      res.json({
        success: true,
        jobId,
        message: "Design generation started. Use the jobId to check status.",
      });
    } catch (error: any) {
      console.error("Create design request error:", error);

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || "Failed to create design request",
      });
    }
  });

  app.get("/api/design-requests/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      const job = jobManager.getJob(jobId);

      if (!job) {
        return res.status(404).json({
          success: false,
          error: "Job not found",
        });
      }

      res.json({
        success: true,
        job: {
          id: job.id,
          status: job.status,
          results: job.results,
          error: job.error,
          createdAt: job.createdAt,
          completedAt: job.completedAt,
        },
      });
    } catch (error: any) {
      console.error("Get design request error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch design request",
      });
    }
  });

  app.post("/api/design-requests/:jobId/designs/:designId/regenerate", async (req, res) => {
    try {
      const { jobId, designId } = req.params;
      const validatedData = regenerateDesignSchema.parse(req.body);
      const { adjustments } = validatedData;

      const job = jobManager.getJob(jobId);
      if (!job) {
        return res.status(404).json({
          success: false,
          error: "Job not found",
        });
      }

      if (!job.results?.designs) {
        return res.status(400).json({
          success: false,
          error: "Original designs not found. Please generate designs first.",
        });
      }

      const design = job.results.designs.find(d => d.designId === designId);
      if (!design) {
        return res.status(404).json({
          success: false,
          error: "Design variant not found",
        });
      }

      // Import the regeneration function dynamically to avoid circular dependency
      const { regenerateDesignVariant } = await import("./designGenerator");

      // Start async regeneration
      regenerateDesignVariant(jobId, designId, adjustments).catch((error) => {
        console.error(`Regeneration for job ${jobId}, design ${designId} failed:`, error);
      });

      res.json({
        success: true,
        message: "Design regeneration started",
        jobId,
        designId,
      });
    } catch (error: any) {
      console.error("Regenerate design error:", error);

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation error",
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || "Failed to regenerate design",
      });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
