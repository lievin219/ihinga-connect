export const CATEGORIES = ["seed", "fertilizer", "pesticide", "herbicide", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  category: Category;
  crop: string | null;
  manufacturer: string | null;
  unit: string;
  registrationNumber: string | null;
  description: string | null;
  isActive: boolean;
}

export interface SubsidizedPrice {
  product: { id: string; name: string; category: Category; unit: string };
  priceRwf: string;
  season: string;
  scope: "national" | "district";
  validFrom: string;
  validTo: string | null;
  source: string | null;
}

export interface Seller {
  userId: string;
  businessName: string;
  licenseNumber: string;
  district: string;
  province: string | null;
  sector: string | null;
  address: string | null;
  phone: string;
  verificationStatus: "pending" | "approved" | "rejected" | "suspended";
  verificationNote?: string | null;
  reviewedAt?: string | null;
  proximity?: "same_district" | "same_province" | "elsewhere";
}

export interface Offer {
  id: string;
  product: { id: string; name: string; category: Category; unit: string };
  seller: { userId: string; businessName: string; district: string };
  priceRwf: string;
  stockQuantity: string;
  bulkMinQuantity: string | null;
  bulkPriceRwf: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface InputOrder {
  id: string;
  status: "open" | "confirmed" | "ready" | "fulfilled" | "cancelled";
  product: { id: string; name: string; unit: string; category: Category };
  seller: { userId: string; businessName: string; district: string; address: string | null };
  district: string;
  memberCount: number;
  totalQuantity: string;
  pricing: {
    regularPriceRwf: string;
    bulkMinQuantity: string | null;
    bulkPriceRwf: string | null;
    bulkReached: boolean;
    quantityToBulk: string | null;
    unitPriceRwf: string | null;
  };
  closesAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  members?: Array<{ id: string; farmerId: string; fullName: string; quantity: string; status: "joined" | "collected" }>;
  myMembership?: { id: string; quantity: string; status: "joined" | "collected"; amountDueRwf: string | null };
}
