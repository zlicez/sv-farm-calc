/** Сравнение цены продукции и дополнительной прибыли за занятое время машины. */

import { findCrop } from "@/data/crops";
import {
  ARTISAN_MULTIPLIER,
  juiceKegPrice,
  MINUTES_PER_DAY,
  preservesJarPrice,
  wineKegPrice,
} from "@/data/processing";
import type { Crop, ProcessingType } from "@/types/crop";
import type {
  ProcessingComparison,
  ProcessingOption,
} from "@/types/calculator";
import { goldPrice, rawUnitPrice } from "./pricing";
import type { FarmFactors } from "@/types/farm";
import { expectedRawUnitPrice } from "./quality";

export function processedUnitPrice(
  crop: Crop,
  type: ProcessingType,
): number | null {
  if (type === "raw") return crop.sellPriceBase;

  if (type === "preservesJar") {
    const rule = crop.processing.preservesJar;
    if (!rule.available) return null;
    if (rule.priceFormula === "fixed") return rule.fixedPrice ?? null;
    return preservesJarPrice(crop.sellPriceBase);
  }

  const rule = crop.processing.keg;
  if (!rule.available) return null;
  if (rule.priceFormula === "fixed") return rule.fixedPrice ?? null;
  if (rule.priceFormula === "3x") return wineKegPrice(crop.sellPriceBase);
  if (rule.priceFormula === "2.25x") return juiceKegPrice(crop.sellPriceBase);
  return null;
}

export function processingInputQuantity(
  crop: Crop,
  type: ProcessingType,
): number {
  if (type === "raw") return 1;
  const rule =
    type === "preservesJar"
      ? crop.processing.preservesJar
      : crop.processing.keg;
  return Math.max(1, Math.floor(rule.inputQuantity ?? 1));
}

export function saleUnitPrice(
  crop: Crop,
  type: ProcessingType,
  tillerBonus: boolean,
  artisanBonus: boolean,
): number | null {
  if (type === "raw") return rawUnitPrice(crop, tillerBonus);
  const price = processedUnitPrice(crop, type);
  if (price === null) return null;
  const rule =
    type === "preservesJar"
      ? crop.processing.preservesJar
      : crop.processing.keg;
  return goldPrice(
    price *
      (artisanBonus && rule.artisanEligible !== false ? ARTISAN_MULTIPLIER : 1),
  );
}

/** Полные игровые сутки: 1600 минут работы машины, включая ускоренную ночь. */
export function processingDays(type: ProcessingType, crop: Crop): number {
  if (type === "raw" || processedUnitPrice(crop, type) === null) return 0;
  const minutes =
    type === "preservesJar"
      ? (crop.processing.preservesJar.processingMinutes ?? 0)
      : (crop.processing.keg.processingMinutes ?? 0);
  return minutes / MINUTES_PER_DAY;
}

/** Загрузка в 06:00; продукты, готовые после 02:00, забираются следующим утром. */
export function processingCollectionOffsetDays(
  type: ProcessingType,
  crop: Crop,
): number {
  const days = processingDays(type, crop);
  const fullDays = Math.floor(days);
  const daytimeMinutes = (days - fullDays) * MINUTES_PER_DAY;
  return fullDays + (daytimeMinutes >= 1200 - 1e-9 ? 1 : 0);
}

function buildOption(
  crop: Crop,
  type: ProcessingType,
  tillerBonus: boolean,
  artisanBonus: boolean,
  factors: FarmFactors = {},
): ProcessingOption | null {
  const pricePerUnit =
    type === "raw"
      ? expectedRawUnitPrice(crop, tillerBonus, factors)
      : saleUnitPrice(crop, type, tillerBonus, artisanBonus);
  if (pricePerUnit === null) return null;

  const rule =
    type === "preservesJar"
      ? crop.processing.preservesJar
      : crop.processing.keg;
  const productName =
    type === "raw" ? crop.nameRu : (rule.productName ?? "Готовый продукт");
  const inputQuantity = processingInputQuantity(crop, type);
  const rawInputValue =
    expectedRawUnitPrice(crop, tillerBonus, factors) * inputQuantity;
  const profitPerUnit = type === "raw" ? 0 : pricePerUnit - rawInputValue;
  const procDays = processingDays(type, crop);

  return {
    type,
    productName,
    pricePerUnit,
    processingDays: procDays,
    inputQuantity,
    rawInputValue,
    profitPerUnit,
    profitPerDayPerMachine: procDays > 0 ? profitPerUnit / procDays : 0,
  };
}

export function compareProcessing(
  cropId: string,
  tillerBonus: boolean,
  artisanBonus: boolean,
  factors: FarmFactors = {},
): ProcessingComparison | null {
  const crop = findCrop(cropId);
  if (!crop) return null;

  const raw = buildOption(crop, "raw", tillerBonus, artisanBonus, factors)!;
  const preservesJar = buildOption(
    crop,
    "preservesJar",
    tillerBonus,
    artisanBonus,
    factors,
  );
  const keg = buildOption(crop, "keg", tillerBonus, artisanBonus, factors);
  const all: ProcessingOption[] = [raw, preservesJar, keg].filter(
    (option): option is ProcessingOption => option !== null,
  );
  const bestByDay = all.reduce((best, option) =>
    option.profitPerDayPerMachine > best.profitPerDayPerMachine ? option : best,
  );
  // Сравнение на одинаковое количество сырья: кофе требует пять зёрен.
  const bestByAbs = all.reduce((best, option) =>
    option.pricePerUnit / option.inputQuantity >
    best.pricePerUnit / best.inputQuantity
      ? option
      : best,
  );

  return {
    cropId,
    raw,
    preservesJar,
    keg,
    bestByProfitPerDay: bestByDay.type,
    bestByAbsolute: bestByAbs.type,
  };
}
