export const listing = {
  id: "11111111-1111-4111-8111-111111111111",
  cropName: "Irish potatoes",
  quantityAvailable: "400.000",
  unit: "kg",
  unitWeightKg: "1.000",
  pricePerUnitRwf: "250.00",
  qualityGrade: "A",
  availableFrom: "2026-01-01",
  isAvailable: true,
  isPerishable: false,
  description: "Fresh from Kinigi.",
  cooperativeId: null,
  location: { district: "Musanze", province: "Northern", sector: "Kinigi" },
  farmer: { id: "farmer-1", fullName: "Jean Habimana", district: "Musanze" },
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

export const hub = { id: "22222222-2222-4222-8222-222222222222", name: "Nyabugogo hub", district: "Nyarugenge", sector: null, address: "Gate 3" };

export function order(overrides: Record<string, unknown> = {}) {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    listingId: listing.id,
    cropName: "Irish potatoes",
    unit: "kg",
    unitWeightKg: "1.000",
    pricePerUnitRwf: "250.00",
    status: "open",
    closesAt: null,
    participantCount: 1,
    totalQuantity: "100.000",
    totalWeightKg: "100.000",
    listingQuantityAvailable: "300.000",
    distanceKm: null,
    transportCostRwf: null,
    paymentDueAt: null,
    cancelReason: null,
    farmer: { id: "farmer-1", fullName: "Jean Habimana", pickupDistrict: "Musanze" },
    hub,
    timeline: { createdAt: "2026-12-01T00:00:00Z", confirmedAt: null, readyAt: null, deliveredAt: null, cancelledAt: null },
    ...overrides,
  };
}

export const districts = { items: [{ name: "Musanze", province: "Northern" }, { name: "Huye", province: "Southern" }, { name: "Nyarugenge", province: "Kigali" }] };
