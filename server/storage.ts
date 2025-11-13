import { type User, type InsertUser, type Contractor } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getContractors(filters?: { specialization?: string; location?: string }): Promise<Contractor[]>;
  getContractor(id: string): Promise<Contractor | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private contractors: Map<string, Contractor>;

  constructor() {
    this.users = new Map();
    this.contractors = new Map();
    this.seedContractors();
  }

  private seedContractors() {
    const sampleContractors: Contractor[] = [
      {
        id: randomUUID(),
        name: "Jan van der Berg",
        specialization: "Kitchen Renovation",
        location: "Amsterdam",
        rating: 5,
        projectsCompleted: 127,
        yearsExperience: 15,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=jan",
        bio: "Specialist in modern kitchen designs with sustainable materials. Award-winning contractor with focus on Dutch homes."
      },
      {
        id: randomUUID(),
        name: "Sophie de Vries",
        specialization: "Bathroom Remodeling",
        location: "Rotterdam",
        rating: 5,
        projectsCompleted: 89,
        yearsExperience: 12,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=sophie",
        bio: "Expert in luxury bathroom transformations. Specialized in spa-style bathrooms and water-efficient fixtures."
      },
      {
        id: randomUUID(),
        name: "Lars Jansen",
        specialization: "Living Room Design",
        location: "Utrecht",
        rating: 4,
        projectsCompleted: 156,
        yearsExperience: 18,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=lars",
        bio: "Creating warm, functional living spaces. Expert in open-plan concepts and Scandinavian design aesthetics."
      },
      {
        id: randomUUID(),
        name: "Emma Bakker",
        specialization: "Complete Home Renovation",
        location: "Den Haag",
        rating: 5,
        projectsCompleted: 203,
        yearsExperience: 22,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=emma",
        bio: "Full-service renovation specialist. From concept to completion, delivering dream homes across the Netherlands."
      },
      {
        id: randomUUID(),
        name: "Thomas Peters",
        specialization: "Kitchen Renovation",
        location: "Eindhoven",
        rating: 4,
        projectsCompleted: 94,
        yearsExperience: 10,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=thomas",
        bio: "Modern kitchen specialist with expertise in smart home integration and energy-efficient appliances."
      },
      {
        id: randomUUID(),
        name: "Lisa Smit",
        specialization: "Bathroom Remodeling",
        location: "Amsterdam",
        rating: 5,
        projectsCompleted: 112,
        yearsExperience: 14,
        profileImageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=lisa",
        bio: "Bathroom renovation expert focusing on accessibility and contemporary Dutch design trends."
      }
    ];

    sampleContractors.forEach(contractor => {
      this.contractors.set(contractor.id, contractor);
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getContractors(filters?: { specialization?: string; location?: string }): Promise<Contractor[]> {
    let contractors = Array.from(this.contractors.values());
    
    if (filters?.specialization) {
      contractors = contractors.filter(c => 
        c.specialization.toLowerCase().includes(filters.specialization!.toLowerCase())
      );
    }
    
    if (filters?.location) {
      contractors = contractors.filter(c => 
        c.location.toLowerCase().includes(filters.location!.toLowerCase())
      );
    }
    
    return contractors;
  }

  async getContractor(id: string): Promise<Contractor | undefined> {
    return this.contractors.get(id);
  }
}

export const storage = new MemStorage();
