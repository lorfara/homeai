import { randomUUID } from "crypto";

export interface DesignVariant {
  designId: string;
  imageUrl: string;
  conceptName: string;
  narrative: string;
  conceptPrompt: string;
  version: number;
  costBreakdown: {
    total: number;
    labor: number;
    materials: number;
    breakdown: Record<string, number>;
  };
  modificationHistory?: Array<{
    adjustments: string;
    timestamp: Date;
  }>;
}

export interface DesignJob {
  id: string;
  status: 'pending' | 'analyzing' | 'generating' | 'completed' | 'failed';
  roomType: string;
  style: string;
  budget: number;
  kitchenPhoto?: string;
  inspirationImages: string[];
  results?: {
    designs: DesignVariant[];
    costBreakdown: {
      total: number;
      labor: number;
      materials: number;
      breakdown: Record<string, number>;
    };
    userBudget: number;
  };
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

class JobManager {
  private jobs: Map<string, DesignJob> = new Map();

  createJob(params: {
    roomType: string;
    style: string;
    budget: number;
    kitchenPhoto?: string;
    inspirationImages: string[];
  }): string {
    const jobId = randomUUID();
    const job: DesignJob = {
      id: jobId,
      status: 'pending',
      ...params,
      createdAt: new Date(),
    };
    this.jobs.set(jobId, job);
    return jobId;
  }

  getJob(jobId: string): DesignJob | undefined {
    return this.jobs.get(jobId);
  }

  updateJob(jobId: string, updates: Partial<DesignJob>): void {
    const job = this.jobs.get(jobId);
    if (job) {
      Object.assign(job, updates);
      this.jobs.set(jobId, job);
    }
  }

  getAllJobs(): DesignJob[] {
    return Array.from(this.jobs.values());
  }
}

export const jobManager = new JobManager();
