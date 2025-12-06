import {
  type User,
  type UpsertUser,
  type Contractor,
  type Project,
  type InsertProject,
  type ProjectDesign,
  type InsertProjectDesign,
  type ProjectMessage,
  type InsertProjectMessage,
  type ProjectAsset,
  type InsertProjectAsset,
  users,
  projects,
  projectDesigns,
  projectMessages,
  projectAssets,
  contractors,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User operations (required by Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Project operations
  getUserProjects(userId: string): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<InsertProject>): Promise<Project>;
  
  // Project design operations
  getProjectDesigns(projectId: string): Promise<ProjectDesign[]>;
  createProjectDesign(design: InsertProjectDesign): Promise<ProjectDesign>;
  updateProjectDesign(id: string, updates: Partial<InsertProjectDesign>): Promise<ProjectDesign>;
  getDesignByDesignId(projectId: string, designId: string): Promise<ProjectDesign | undefined>;
  
  // Project message operations
  getProjectMessages(projectId: string): Promise<ProjectMessage[]>;
  createProjectMessage(message: InsertProjectMessage): Promise<ProjectMessage>;
  deleteProjectMessages(projectId: string): Promise<void>;
  replaceProjectMessages(projectId: string, messages: InsertProjectMessage[]): Promise<void>;
  updateProjectWithMessages(projectId: string, projectData: Partial<InsertProject>, messages: InsertProjectMessage[]): Promise<{ project: Project; messages: ProjectMessage[] }>;
  
  // Project asset operations
  getProjectAssets(projectId: string): Promise<ProjectAsset[]>;
  createProjectAsset(asset: InsertProjectAsset): Promise<ProjectAsset>;
  
  // Comprehensive project create (with messages, designs, and assets)
  createProjectWithMessagesDesignsAndAssets(
    projectData: InsertProject,
    messages: InsertProjectMessage[],
    designs: Omit<InsertProjectDesign, 'projectId'>[],
    assets: Omit<InsertProjectAsset, 'projectId'>[]
  ): Promise<{ project: Project; messages: ProjectMessage[]; designs: ProjectDesign[]; assets: ProjectAsset[] }>;
  
  // Comprehensive project update (with messages, designs, and assets)
  updateProjectWithMessagesDesignsAndAssets(
    projectId: string,
    projectData: Partial<InsertProject>,
    messages: InsertProjectMessage[],
    designs: Omit<InsertProjectDesign, 'projectId'>[],
    assets: Omit<InsertProjectAsset, 'projectId'>[]
  ): Promise<{ project: Project; messages: ProjectMessage[]; designs: ProjectDesign[]; assets: ProjectAsset[] }>;
  
  // Contractor operations
  getContractors(filters?: { specialization?: string; location?: string }): Promise<Contractor[]>;
  getContractor(id: string): Promise<Contractor | undefined>;
}

export class DatabaseStorage implements IStorage {
  // User operations (required by Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Project operations
  async getUserProjects(userId: string): Promise<Project[]> {
    return db.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.updatedAt));
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(projectData: InsertProject): Promise<Project> {
    const [project] = await db.insert(projects).values(projectData).returning();
    return project;
  }

  async updateProject(id: string, updates: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  // Project design operations
  async getProjectDesigns(projectId: string): Promise<ProjectDesign[]> {
    return db.select().from(projectDesigns).where(eq(projectDesigns.projectId, projectId)).orderBy(desc(projectDesigns.createdAt));
  }

  async createProjectDesign(designData: InsertProjectDesign & { projectId: string }): Promise<ProjectDesign> {
    const [design] = await db.insert(projectDesigns).values(designData).returning();
    return design;
  }

  async updateProjectDesign(id: string, updates: Partial<InsertProjectDesign>): Promise<ProjectDesign> {
    const [design] = await db
      .update(projectDesigns)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projectDesigns.id, id))
      .returning();
    return design;
  }

  async getDesignByDesignId(projectId: string, designId: string): Promise<ProjectDesign | undefined> {
    const [design] = await db
      .select()
      .from(projectDesigns)
      .where(and(eq(projectDesigns.projectId, projectId), eq(projectDesigns.designId, designId)));
    return design;
  }

  // Project message operations
  async getProjectMessages(projectId: string): Promise<ProjectMessage[]> {
    return db.select().from(projectMessages).where(eq(projectMessages.projectId, projectId)).orderBy(projectMessages.createdAt);
  }

  async createProjectMessage(messageData: InsertProjectMessage): Promise<ProjectMessage> {
    const [message] = await db.insert(projectMessages).values(messageData).returning();
    return message;
  }

  async deleteProjectMessages(projectId: string): Promise<void> {
    await db.delete(projectMessages).where(eq(projectMessages.projectId, projectId));
  }

  async replaceProjectMessages(projectId: string, messages: InsertProjectMessage[]): Promise<void> {
    // Use transaction to ensure atomicity - all-or-nothing operation
    await db.transaction(async (tx) => {
      // Delete all existing messages
      await tx.delete(projectMessages).where(eq(projectMessages.projectId, projectId));
      
      // Insert all new messages
      if (messages.length > 0) {
        for (const message of messages) {
          await tx.insert(projectMessages).values({
            ...message,
            projectId,
          });
        }
      }
    });
  }

  async updateProjectWithMessages(
    projectId: string, 
    projectData: Partial<InsertProject>,
    messages: InsertProjectMessage[]
  ): Promise<{ project: Project; messages: ProjectMessage[] }> {
    // Use single transaction to update project and replace messages atomically
    return await db.transaction(async (tx) => {
      // Update project metadata
      const [updated] = await tx
        .update(projects)
        .set({ ...projectData, updatedAt: new Date() })
        .where(eq(projects.id, projectId))
        .returning();
      
      if (!updated) {
        throw new Error("Project not found");
      }
      
      // Replace all messages
      await tx.delete(projectMessages).where(eq(projectMessages.projectId, projectId));
      
      const insertedMessages: ProjectMessage[] = [];
      if (messages.length > 0) {
        for (const message of messages) {
          const [inserted] = await tx.insert(projectMessages).values({
            ...message,
            projectId,
          }).returning();
          insertedMessages.push(inserted);
        }
      }
      
      return { project: updated, messages: insertedMessages };
    });
  }

  async createProjectWithMessagesDesignsAndAssets(
    projectData: InsertProject,
    messages: InsertProjectMessage[],
    designs: Omit<InsertProjectDesign, 'projectId'>[],
    assets: Omit<InsertProjectAsset, 'projectId'>[]
  ): Promise<{ project: Project; messages: ProjectMessage[]; designs: ProjectDesign[]; assets: ProjectAsset[] }> {
    // Use single transaction to create project, messages, designs, and assets atomically
    return await db.transaction(async (tx) => {
      // Create the project
      const [created] = await tx
        .insert(projects)
        .values(projectData)
        .returning();
      
      const projectId = created.id;
      
      // Insert all messages
      const insertedMessages: ProjectMessage[] = [];
      if (messages.length > 0) {
        for (const message of messages) {
          const [inserted] = await tx.insert(projectMessages).values({
            ...message,
            projectId,
          }).returning();
          insertedMessages.push(inserted);
        }
      }
      
      // Insert all designs
      const insertedDesigns: ProjectDesign[] = [];
      if (designs.length > 0) {
        for (const design of designs) {
          const [inserted] = await tx.insert(projectDesigns).values({
            ...design,
            projectId,
          }).returning();
          insertedDesigns.push(inserted);
        }
      }
      
      // Insert all assets
      const insertedAssets: ProjectAsset[] = [];
      if (assets.length > 0) {
        for (const asset of assets) {
          const [inserted] = await tx.insert(projectAssets).values({
            ...asset,
            projectId,
          }).returning();
          insertedAssets.push(inserted);
        }
      }
      
      return { 
        project: created, 
        messages: insertedMessages,
        designs: insertedDesigns,
        assets: insertedAssets
      };
    });
  }

  async updateProjectWithMessagesDesignsAndAssets(
    projectId: string,
    projectData: Partial<InsertProject>,
    messages: InsertProjectMessage[],
    designs: Omit<InsertProjectDesign, 'projectId'>[],
    assets: Omit<InsertProjectAsset, 'projectId'>[]
  ): Promise<{ project: Project; messages: ProjectMessage[]; designs: ProjectDesign[]; assets: ProjectAsset[] }> {
    // Use single transaction to update project, messages, designs, and assets atomically
    return await db.transaction(async (tx) => {
      // Update project metadata
      const [updated] = await tx
        .update(projects)
        .set({ ...projectData, updatedAt: new Date() })
        .where(eq(projects.id, projectId))
        .returning();
      
      if (!updated) {
        throw new Error("Project not found");
      }
      
      // Replace all messages
      await tx.delete(projectMessages).where(eq(projectMessages.projectId, projectId));
      const insertedMessages: ProjectMessage[] = [];
      if (messages.length > 0) {
        for (const message of messages) {
          const [inserted] = await tx.insert(projectMessages).values({
            ...message,
            projectId,
          }).returning();
          insertedMessages.push(inserted);
        }
      }
      
      // Replace all designs
      await tx.delete(projectDesigns).where(eq(projectDesigns.projectId, projectId));
      const insertedDesigns: ProjectDesign[] = [];
      if (designs.length > 0) {
        for (const design of designs) {
          const [inserted] = await tx.insert(projectDesigns).values({
            ...design,
            projectId,
          }).returning();
          insertedDesigns.push(inserted);
        }
      }
      
      // Replace all assets
      await tx.delete(projectAssets).where(eq(projectAssets.projectId, projectId));
      const insertedAssets: ProjectAsset[] = [];
      if (assets.length > 0) {
        for (const asset of assets) {
          const [inserted] = await tx.insert(projectAssets).values({
            ...asset,
            projectId,
          }).returning();
          insertedAssets.push(inserted);
        }
      }
      
      return { 
        project: updated, 
        messages: insertedMessages,
        designs: insertedDesigns,
        assets: insertedAssets
      };
    });
  }

  // Project asset operations
  async getProjectAssets(projectId: string): Promise<ProjectAsset[]> {
    return db.select().from(projectAssets).where(eq(projectAssets.projectId, projectId)).orderBy(projectAssets.createdAt);
  }

  async createProjectAsset(assetData: InsertProjectAsset): Promise<ProjectAsset> {
    const [asset] = await db.insert(projectAssets).values(assetData).returning();
    return asset;
  }

  // Contractor operations
  async getContractors(filters?: { specialization?: string; location?: string }): Promise<Contractor[]> {
    // Try to get from database, if empty seed the database
    let contractorList = await db.select().from(contractors);
    
    if (contractorList.length === 0) {
      // Database is empty, seed it
      await this.seedContractorsToDatabase();
      contractorList = await db.select().from(contractors);
    }
    
    // Apply filters
    if (filters?.specialization) {
      contractorList = contractorList.filter(c => 
        c.specialization.toLowerCase().includes(filters.specialization!.toLowerCase())
      );
    }
    
    if (filters?.location) {
      contractorList = contractorList.filter(c => 
        c.location.toLowerCase().includes(filters.location!.toLowerCase())
      );
    }
    
    return contractorList;
  }

  async getContractor(id: string): Promise<Contractor | undefined> {
    const [contractor] = await db.select().from(contractors).where(eq(contractors.id, id));
    return contractor;
  }

  private async seedContractorsToDatabase() {
    const sampleContractors = [
      {
        id: randomUUID(),
        name: "Mike Johnson",
        specialization: "Kitchen Renovation",
        location: "Los Angeles, CA",
        rating: 5,
        projectsCompleted: 127,
        yearsExperience: 15,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=mike",
        bio: "Specialist in modern kitchen designs with sustainable materials. Award-winning contractor serving Southern California."
      },
      {
        id: randomUUID(),
        name: "Sarah Williams",
        specialization: "Bathroom Remodeling",
        location: "New York, NY",
        rating: 5,
        projectsCompleted: 89,
        yearsExperience: 12,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=sarah",
        bio: "Expert in luxury bathroom transformations. Specialized in spa-style bathrooms and water-efficient fixtures."
      },
      {
        id: randomUUID(),
        name: "David Martinez",
        specialization: "Living Room Design",
        location: "Chicago, IL",
        rating: 4,
        projectsCompleted: 156,
        yearsExperience: 18,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=david",
        bio: "Creating warm, functional living spaces. Expert in open-plan concepts and modern design aesthetics."
      },
      {
        id: randomUUID(),
        name: "Emily Thompson",
        specialization: "Complete Home Renovation",
        location: "Houston, TX",
        rating: 5,
        projectsCompleted: 203,
        yearsExperience: 22,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=emily",
        bio: "Full-service renovation specialist. From concept to completion, delivering dream homes across Texas."
      },
      {
        id: randomUUID(),
        name: "James Anderson",
        specialization: "Kitchen Renovation",
        location: "Phoenix, AZ",
        rating: 4,
        projectsCompleted: 94,
        yearsExperience: 10,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=james",
        bio: "Modern kitchen specialist with expertise in smart home integration and energy-efficient appliances."
      },
      {
        id: randomUUID(),
        name: "Jessica Brown",
        specialization: "Bathroom Remodeling",
        location: "San Francisco, CA",
        rating: 5,
        projectsCompleted: 112,
        yearsExperience: 14,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=jessica",
        bio: "Bathroom renovation expert focusing on accessibility and contemporary American design trends."
      }
    ];

    try {
      await db.insert(contractors).values(sampleContractors);
      console.log('Seeded contractors to database');
    } catch (error) {
      console.log('Contractors already seeded or error seeding:', error);
    }
  }
}

export const storage = new DatabaseStorage();
