export interface CostEstimate {
  baseLabor: number;
  materials: number;
  total: number;
  breakdown: {
    demolition?: number;
    plumbing?: number;
    electrical?: number;
    flooring?: number;
    cabinetry?: number;
    fixtures?: number;
    painting?: number;
    installation?: number;
  };
}

const ROOM_BASE_COSTS = {
  kitchen: { min: 15000, mid: 35000, high: 70000 },
  bathroom: { min: 8000, mid: 18000, high: 35000 },
  "living room": { min: 5000, mid: 12000, high: 25000 },
  bedroom: { min: 3000, mid: 8000, high: 15000 },
  office: { min: 3000, mid: 7000, high: 14000 },
};

const STYLE_MULTIPLIERS = {
  modern: 1.2,
  scandinavian: 1.15,
  industrial: 1.25,
  traditional: 1.1,
  minimalist: 1.0,
  luxury: 1.5,
};

export function calculateEstimatedCost(
  roomType: string,
  style: string,
  budget: number
): CostEstimate {
  const normalizedRoom = roomType.toLowerCase();
  const normalizedStyle = style.toLowerCase();

  const baseCosts = ROOM_BASE_COSTS[normalizedRoom as keyof typeof ROOM_BASE_COSTS] || 
    ROOM_BASE_COSTS["living room"];

  const styleMultiplier = STYLE_MULTIPLIERS[normalizedStyle as keyof typeof STYLE_MULTIPLIERS] || 1.1;

  let targetCost: number;
  if (budget < 10000) {
    targetCost = baseCosts.min;
  } else if (budget < 30000) {
    targetCost = baseCosts.mid;
  } else {
    targetCost = baseCosts.high;
  }

  const adjustedTotal = Math.round(targetCost * styleMultiplier);
  const baseLabor = Math.round(adjustedTotal * 0.4);
  const materials = Math.round(adjustedTotal * 0.6);

  const breakdown: CostEstimate["breakdown"] = {};

  if (normalizedRoom === "kitchen") {
    breakdown.demolition = Math.round(adjustedTotal * 0.08);
    breakdown.plumbing = Math.round(adjustedTotal * 0.12);
    breakdown.electrical = Math.round(adjustedTotal * 0.15);
    breakdown.cabinetry = Math.round(adjustedTotal * 0.35);
    breakdown.fixtures = Math.round(adjustedTotal * 0.15);
    breakdown.flooring = Math.round(adjustedTotal * 0.10);
    breakdown.painting = Math.round(adjustedTotal * 0.05);
  } else if (normalizedRoom === "bathroom") {
    breakdown.demolition = Math.round(adjustedTotal * 0.10);
    breakdown.plumbing = Math.round(adjustedTotal * 0.25);
    breakdown.electrical = Math.round(adjustedTotal * 0.10);
    breakdown.fixtures = Math.round(adjustedTotal * 0.30);
    breakdown.flooring = Math.round(adjustedTotal * 0.15);
    breakdown.painting = Math.round(adjustedTotal * 0.10);
  } else {
    breakdown.demolition = Math.round(adjustedTotal * 0.05);
    breakdown.electrical = Math.round(adjustedTotal * 0.10);
    breakdown.flooring = Math.round(adjustedTotal * 0.25);
    breakdown.painting = Math.round(adjustedTotal * 0.20);
    breakdown.installation = Math.round(adjustedTotal * 0.40);
  }

  return {
    baseLabor,
    materials,
    total: adjustedTotal,
    breakdown,
  };
}
