export type OrderStatus = "open" | "awaiting_payment" | "ready_for_pickup" | "in_transit" | "delivered" | "cancelled";

export interface Hub {
  id: string;
  name: string;
  district: string;
  sector: string | null;
  address: string | null;
  latitude?: string | null;
  longitude?: string | null;
  isActive?: boolean;
}

export interface Participant {
  id: string;
  buyer: { id: string; fullName: string; district: string };
  quantity: string;
  goodsAmountRwf: string;
  transportShareRwf: string | null;
  status: "joined" | "paid" | "left" | "refunded";
  joinedAt: string;
  paidAt: string | null;
}

export interface GroupOrder {
  id: string;
  listingId: string;
  cropName: string;
  unit: string;
  unitWeightKg: string;
  pricePerUnitRwf: string;
  status: OrderStatus;
  closesAt: string | null;
  participantCount: number;
  totalQuantity: string;
  totalWeightKg: string;
  listingQuantityAvailable: string;
  distanceKm: string | null;
  transportCostRwf: string | null;
  paymentDueAt: string | null;
  cancelReason: string | null;
  farmer: { id: string; fullName: string; pickupDistrict: string };
  hub: Hub;
  timeline: { createdAt: string; confirmedAt: string | null; readyAt: string | null; deliveredAt: string | null; cancelledAt: string | null };
  participants?: Participant[];
  myParticipation?: {
    quantity: string;
    goodsAmountRwf: string;
    transportShareRwf: string | null;
    amountDueRwf: string | null;
    status: "joined" | "paid";
    deliveryCode?: string;
  };
}

export interface Payment {
  id: string;
  amountRwf: string;
  phone: string;
  purpose: string;
  referenceId: string;
  provider: string;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}
