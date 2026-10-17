import type { ProcessingType, Season } from "./crop";
import type { FertilizerId, QualityMode, ProcessingSimulation } from "./farm";

export type FarmGoal = "profit" | "lowMaintenance" | "fastCash";

export interface FarmPlannerSettings {
  season: Season;
  calendarSeason?: Exclude<Season, "any">;
  plantDay: number;
  plots: number;
  budget: number;
  year?: number;
  tillerBonus?: boolean;
  artisanBonus?: boolean;
  agriculturistBonus?: boolean;
  farmingLevel?: number;
  fertilizer?: FertilizerId;
  fertilizerCost?: number;
  qualityMode?: QualityMode;
  jars?: number;
  kegs?: number;
  busyJars?: number;
  busyKegs?: number;
  jarReadyInDays?: number;
  kegReadyInDays?: number;
  processing?: ProcessingType | "auto";
  greenhouse?: boolean;
  spanSeasons?: boolean;
  horizonDays?: number;
  oasisUnlocked?: boolean;
  jojaUnlocked?: boolean;
  pierreAlwaysOpen?: boolean;
  seedInventory?: Record<string, number>;
  goal?: FarmGoal;
}

export interface FarmPlanting {
  id: string;
  cropId: string;
  plots: number;
  plantedDay: number;
  season: Season;
  calendarSeason?: Exclude<Season, "any">;
  year?: number;
  fertilizer?: FertilizerId;
  pendingSow?: boolean;
  purchaseDay?: number;
  seedsToBuy?: number;
  merchant?: SeedOffer["merchant"];
  reservationCost?: number;
  ownedSeedsUsed?: number;
  purchasedSeeds?: number;
  status?: "growing" | "harvested" | "cleared";
  lastHarvestDay?: number;
  harvestIndex?: number;
  /** Planned harvest dates, measured from the planting season. */
  harvestDays?: number[];
  /** Seeds already paid for and reserved for the next sowing cycles. */
  prepaidSeeds?: number;
  farmingLevel?: number;
  agriculturistBonus?: boolean;
  qualityMode?: QualityMode;
}

export interface SeedOffer {
  merchant: "Пьер" | "Джоджа" | "Оазис" | "Фестиваль яиц";
  day: number;
  price: number;
}

export interface FarmAllocation {
  cropId: string;
  plots: number;
  plantDay: number;
  season: Season;
  fertilizer: FertilizerId;
  seedPurchases: number;
  seedsToBuy: number;
  ownedSeedsUsed: number;
  seedCost: number;
  fertilizerCost: number;
  cost: number;
  revenue: number;
  netProfit: number;
  harvestDays: number[];
  firstIncomeDay: number | null;
  merchant?: SeedOffer["merchant"];
  purchaseDay?: number;
  processedUnits: number;
  rawUnitsSold: number;
  processingSummary: string;
}

export interface FarmAction {
  id: string;
  type:
    | "purchase"
    | "sow"
    | "fertilize"
    | "harvest"
    | "load"
    | "collect"
    | "sell"
    | "clear";
  day: number;
  /** Date in the planting's original season, for recording completed harvests. */
  originDay?: number;
  harvestIndex?: number;
  cropId: string;
  quantity: number;
  plots?: number;
  plantingId?: string;
  sourceId?: string;
  machine?: "preservesJar" | "keg";
  machineCount?: number;
  cost?: number;
  merchant?: SeedOffer["merchant"];
  fertilizer?: FertilizerId;
}

export interface FarmAlternative {
  allocations: FarmAllocation[];
  cost: number;
  netProfit: number;
  firstIncomeDay: number | null;
  harvestVisits: number;
}

export interface FarmPlan {
  allocations: FarmAllocation[];
  alternatives: FarmAlternative[];
  actions: FarmAction[];
  timeline: FarmAction[];
  totals: {
    cost: number;
    revenue: number;
    netProfit: number;
    /** Improvement over tending existing plants alone. */
    additionalProfit: number;
    plotsUsed: number;
    occupiedPlots: number;
    freePlots: number;
    sparePlots: number;
    budgetLeft: number;
    processedUnits: number;
    rawUnitsSold: number;
    harvestVisits: number;
  };
  warnings: string[];
  processing: ProcessingSimulation;
  endDay: number;
  method: "boundedSearch";
}
