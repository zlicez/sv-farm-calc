import type { ProcessingType } from "./crop";

export type CropQuality = "normal" | "silver" | "gold" | "iridium";
export type QualityMode = CropQuality | "expected";
export type FertilizerId =
  | "none"
  | "basic"
  | "quality"
  | "deluxe"
  | "speedGro"
  | "deluxeSpeedGro"
  | "hyperSpeedGro";
export type ProcessingStrategy = ProcessingType | "auto";

export interface FarmFactors {
  farmingLevel?: number;
  fertilizer?: FertilizerId;
  /** Стоимость одного внесения на клетку; 0 означает собственный запас. */
  fertilizerCost?: number;
  qualityMode?: QualityMode;
  agriculturistBonus?: boolean;
  /** undefined сохраняет прежний расчёт без ограничения машин. */
  jars?: number;
  kegs?: number;
  busyJars?: number;
  busyKegs?: number;
  jarReadyInDays?: number;
  kegReadyInDays?: number;
  /** Последний день получения готовой продукции, от начала выбранного сезона. */
  processingDeadline?: number;
}

export type QualityDistribution = Record<CropQuality, number>;

export interface HarvestLot {
  cropId: string;
  day: number;
  quality: CropQuality;
  units: number;
  sourceId?: string;
}

export interface IncomeReceipt {
  day: number;
  cropId: string;
  sourceId?: string;
  revenue: number;
  units: number;
  channel: ProcessingType;
}

export interface ProcessingBatch {
  cropId: string;
  sourceId?: string;
  type: Exclude<ProcessingType, "raw">;
  quality: CropQuality | "mixed";
  units: number;
  inputUnits: number;
  startDay: number;
  readyDay: number;
  revenue: number;
  machineIndex: number;
  machineCount: number;
  startMinute: number;
  readyMinute: number;
}

export interface MachineUsage {
  available: number;
  used: number;
  batches: number;
  occupiedMinutes: number;
  utilization: number;
}

export interface CropProcessingTotals {
  revenueTotal: number;
  rawUnitsSold: number;
  processedUnits: number;
  processedInputUnits: number;
}

export interface ProcessingSimulation {
  revenueTotal: number;
  processedUnits: number;
  rawUnitsSold: number;
  processedInputUnits: number;
  rawRevenue: number;
  processedRevenue: number;
  receipts: IncomeReceipt[];
  batches: ProcessingBatch[];
  machineUsage: Record<"preservesJar" | "keg", MachineUsage>;
  byCrop: Record<string, CropProcessingTotals>;
}
