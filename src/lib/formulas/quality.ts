import { getFertilizer } from "@/data/fertilizers";
import type { Crop } from "@/types/crop";
import type {
  CropQuality,
  FarmFactors,
  FertilizerId,
  HarvestLot,
  QualityDistribution,
} from "@/types/farm";
import { expectedYieldPerHarvest, rawUnitPrice } from "./pricing";

export const QUALITY_ORDER: CropQuality[] = [
  "normal",
  "silver",
  "gold",
  "iridium",
];
export const QUALITY_MULTIPLIERS: Record<CropQuality, number> = {
  normal: 1,
  silver: 1.25,
  gold: 1.5,
  iridium: 2,
};

export function cropQualityProbabilities(
  farmingLevel = 0,
  fertilizer: FertilizerId = "none",
): QualityDistribution {
  const level = Math.max(
    0,
    Math.min(14, Number.isFinite(farmingLevel) ? farmingLevel : 0),
  );
  const fertilizerLevel = getFertilizer(fertilizer).qualityLevel;
  const goldChance =
    (0.2 * level) / 10 + (0.2 * fertilizerLevel * (level + 2)) / 12 + 0.01;
  const iridium = fertilizerLevel >= 3 ? goldChance / 2 : 0;
  const gold = (1 - iridium) * Math.min(1, goldChance);
  const silver =
    Math.max(0, 1 - iridium - gold) *
    (fertilizerLevel >= 3 ? 1 : Math.min(0.75, 2 * goldChance));
  return {
    normal: Math.max(0, 1 - iridium - gold - silver),
    silver,
    gold,
    iridium,
  };
}

export function harvestQualityLots(
  crop: Crop,
  day: number,
  plants: number,
  factors: Pick<
    FarmFactors,
    "farmingLevel" | "fertilizer" | "qualityMode"
  > = {},
  sourceId?: string,
): HarvestLot[] {
  const yieldPerPlant = expectedYieldPerHarvest(crop, factors.farmingLevel);
  const mode =
    factors.qualityMode ??
    (factors.farmingLevel !== undefined || factors.fertilizer !== undefined
      ? "expected"
      : "normal");
  if (mode !== "expected")
    return [
      {
        cropId: crop.id,
        day,
        quality: mode,
        units: yieldPerPlant * plants,
        sourceId,
      },
    ];
  const probabilities = cropQualityProbabilities(
    factors.farmingLevel,
    factors.fertilizer,
  );
  return QUALITY_ORDER.map((quality) => ({
    cropId: crop.id,
    day,
    quality,
    units:
      plants *
      (probabilities[quality] +
        (quality === "normal" ? Math.max(0, yieldPerPlant - 1) : 0)),
    sourceId,
  })).filter((lot) => lot.units > 1e-9);
}

export function expectedRawUnitPrice(
  crop: Crop,
  tillerBonus: boolean,
  factors: Pick<
    FarmFactors,
    "farmingLevel" | "fertilizer" | "qualityMode"
  > = {},
): number {
  const lots = harvestQualityLots(crop, 1, 1, factors);
  const units = lots.reduce((sum, lot) => sum + lot.units, 0);
  return units > 0
    ? lots.reduce(
        (sum, lot) =>
          sum + lot.units * rawUnitPrice(crop, tillerBonus, lot.quality),
        0,
      ) / units
    : 0;
}
