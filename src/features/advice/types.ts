export const TOPICS = ["planting", "fertilizer", "pests", "disease", "harvest", "storage", "marketing", "other"] as const;

export interface Article {
  id: string;
  title: string;
  body?: string;
  excerpt?: string;
  crop: string | null;
  topic: (typeof TOPICS)[number];
  language: "rw" | "en";
  keywords: string[];
  status: "draft" | "published" | "archived";
  reviewed: boolean;
  publishedAt: string | null;
  updatedAt: string;
}

export interface Question {
  id: string;
  farmerId: string;
  cropName: string | null;
  body: string;
  channel: string;
  language: string;
  district: string | null;
  status: "suggested" | "escalated" | "answered" | "resolved" | "closed";
  createdAt: string;
  escalatedAt: string | null;
  answeredAt: string | null;
}

export interface Planting {
  id: string;
  cropName: string;
  plantedOn: string;
  areaHectares: string | null;
  district: string | null;
  inputsUsed: string | null;
  notes: string | null;
  status: "growing" | "harvested" | "failed";
  harvestedOn: string | null;
  harvestQuantityKg: string | null;
  createdAt: string;
}
