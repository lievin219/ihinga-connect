export interface TransportJob {
  id: string;
  groupOrderId: string;
  status: "open" | "assigned" | "picked_up" | "delivered" | "cancelled";
  cropName: string;
  scheduledDate: string;
  weightKg: string;
  distanceKm: string;
  requiresCovered: boolean;
  driverFeeRwf: string;
  pickup: { district: string; sector: string | null };
  dropoff: { hubId: string; name: string; district: string; sector: string | null; address: string | null };
  pickupPhotoUrl?: string | null;
  deliveryPhotoUrl?: string | null;
  timeline: { createdAt: string; assignedAt: string | null; pickedUpAt: string | null; deliveredAt: string | null; cancelledAt: string | null };
  driver?: { id: string; fullName: string; phone: string; vehiclePlate: string; vehicleType: string };
  farmer?: { fullName: string; phone: string };
  pickupCode?: string;
  remainingCapacityKg?: string;
}

export interface DriverProfile {
  userId: string;
  fullName: string;
  phone?: string;
  nationalId?: string;
  licenseNumber?: string;
  insurancePolicyNumber?: string;
  transportPermitNumber?: string | null;
  licenseExpiresOn: string;
  insuranceExpiresOn: string;
  vehiclePlate: string;
  vehicleType: "motorcycle" | "pickup" | "van" | "truck";
  capacityKg: string;
  isCovered: boolean;
  isRefrigerated: boolean;
  homeDistrict: string | null;
  verificationStatus: "pending" | "approved" | "rejected" | "suspended";
  verificationNote: string | null;
  reviewedAt: string | null;
}
