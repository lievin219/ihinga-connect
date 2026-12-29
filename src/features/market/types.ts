export interface Listing {
  id: string;
  cropName: string;
  quantityAvailable: string;
  unit: string;
  unitWeightKg: string | null;
  pricePerUnitRwf: string | null;
  qualityGrade: "A" | "B" | "C" | null;
  availableFrom: string;
  isAvailable: boolean;
  isPerishable: boolean;
  description: string | null;
  photoUrl?: string | null;
  cooperativeId: string | null;
  location: { district: string; province: string | null; sector: string | null };
  farmer: { id: string; fullName: string; district: string };
  createdAt: string;
  updatedAt: string;
}

export interface ProduceRequest {
  id: string;
  cropName: string;
  quantityKg: string;
  maxPricePerKgRwf: string | null;
  district: string;
  neededBy: string | null;
  notes: string | null;
  isOpen: boolean;
  buyer: { fullName: string; district: string };
  createdAt: string;
}
