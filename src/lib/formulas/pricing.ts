import { TILLER_MULTIPLIER } from "@/data/processing";
import type { Crop } from "@/types/crop";
import type { CropQuality } from "@/types/farm";

/** Профессия применяется к выращенным культурам, кроме отдельных исключений. */
export function tillerApplies(productType: string): boolean {
  return ["vegetable", "fruit", "flower", "grain"].includes(productType);
}

/** Цена каждой единицы в игре округляется вниз до целого золота. */
export function goldPrice(value: number): number {
  return Math.floor(value + 1e-9);
}

export function rawUnitPrice(
  crop: Crop,
  tillerBonus: boolean,
  quality: CropQuality = "normal",
): number {
  const eligible = crop.tillerEligible ?? tillerApplies(crop.productType);
  return goldPrice(
    goldPrice(
      crop.sellPriceBase *
        { normal: 1, silver: 1.25, gold: 1.5, iridium: 2 }[quality],
    ) * (tillerBonus && eligible ? TILLER_MULTIPLIER : 1),
  );
}

/** Дополнительный плод проверяется повторно до первой неудачной попытки. */
export function expectedYieldPerHarvest(
  crop: Crop,
  farmingLevel?: number,
): number {
  const probability = Math.min(0.9, Math.max(0, crop.extraYieldChance));
  const baseYield =
    crop.id === "unmilled_rice" && farmingLevel !== undefined
      ? (3 + Math.floor(Math.max(0, farmingLevel) / 10)) / 2
      : crop.fruitsPerHarvest;
  return baseYield + probability / (1 - probability);
}
