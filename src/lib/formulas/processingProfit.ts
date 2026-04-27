/** Сравнение каналов продажи: сырьё / банка / бочка.
 *
 *  Главная идея — учитываем ВРЕМЯ переработки, а не только цену.
 *  Самая дорогая продажа не всегда самая эффективная: вино = 3× × baseSellPrice,
 *  но ждать его 6.94 дня. Сырая продажа = 0 дней, цена ниже.
 *
 *  profitPerDayPerMachine = pricePerUnit / max(1, processingDays)
 *  Для сырья принимаем processingDays = 1 (один сбор = один игровой день
 *  работы фермы; без этой нормировки сырьё всегда «бесконечно эффективно»).
 */

import { findCrop } from "@/data/crops";
import {
  ARTISAN_MULTIPLIER,
  juiceKegPrice,
  MINUTES_PER_DAY,
  preservesJarPrice,
  TILLER_MULTIPLIER,
  wineKegPrice,
} from "@/data/processing";
import type { Crop, ProcessingType } from "@/types/crop";
import type { ProcessingComparison, ProcessingOption } from "@/types/calculator";
import { tillerApplies } from "./cropProfit";

export function processedUnitPrice(crop: Crop, type: ProcessingType): number | null {
  if (type === "raw") return crop.sellPriceBase;

  if (type === "preservesJar") {
    const r = crop.processing.preservesJar;
    if (!r.available) return null;
    if (r.priceFormula === "fixed" && r.fixedPrice !== undefined) return r.fixedPrice;
    return preservesJarPrice(crop.sellPriceBase);
  }

  // keg
  const k = crop.processing.keg;
  if (!k.available) return null;
  if (k.priceFormula === "fixed" && k.fixedPrice !== undefined) return k.fixedPrice;
  if (k.priceFormula === "3x") return wineKegPrice(crop.sellPriceBase);
  if (k.priceFormula === "2.25x") return juiceKegPrice(crop.sellPriceBase);
  return null;
}

export function processingDays(type: ProcessingType, crop: Crop): number {
  if (type === "raw") return 0;
  const minutes =
    type === "preservesJar"
      ? crop.processing.preservesJar.processingMinutes ?? 0
      : crop.processing.keg.processingMinutes ?? 0;
  return minutes / MINUTES_PER_DAY;
}

function buildOption(
  crop: Crop,
  type: ProcessingType,
  tillerBonus: boolean,
  artisanBonus: boolean,
): ProcessingOption | null {
  const base = processedUnitPrice(crop, type);
  if (base === null) return null;

  let pricePerUnit = base;
  let productName = "Урожай";

  if (type === "raw") {
    productName = crop.nameRu;
    if (tillerBonus && tillerApplies(crop.productType)) {
      pricePerUnit = pricePerUnit * TILLER_MULTIPLIER;
    }
  } else if (type === "preservesJar") {
    productName = crop.processing.preservesJar.productName ?? "Pickles/Jam";
    if (artisanBonus) pricePerUnit *= ARTISAN_MULTIPLIER;
  } else {
    productName = crop.processing.keg.productName ?? "Wine/Juice";
    if (artisanBonus) pricePerUnit *= ARTISAN_MULTIPLIER;
  }

  const procDays = processingDays(type, crop);
  // Эффективность на одну машину за день. Для raw нормируем на 1 день.
  const profitPerDayPerMachine =
    procDays === 0 ? pricePerUnit : pricePerUnit / procDays;

  return {
    type,
    productName,
    pricePerUnit,
    processingDays: procDays,
    profitPerUnit: pricePerUnit, // затрат на переработку нет (топливо/время не считаем)
    profitPerDayPerMachine,
  };
}

export function compareProcessing(
  cropId: string,
  tillerBonus: boolean,
  artisanBonus: boolean,
): ProcessingComparison | null {
  const crop = findCrop(cropId);
  if (!crop) return null;

  const raw = buildOption(crop, "raw", tillerBonus, artisanBonus)!;
  const preservesJar = buildOption(crop, "preservesJar", tillerBonus, artisanBonus);
  const keg = buildOption(crop, "keg", tillerBonus, artisanBonus);

  const all: ProcessingOption[] = [raw];
  if (preservesJar) all.push(preservesJar);
  if (keg) all.push(keg);

  const bestByDay = all.reduce((a, b) =>
    b.profitPerDayPerMachine > a.profitPerDayPerMachine ? b : a,
  );
  const bestByAbs = all.reduce((a, b) => (b.pricePerUnit > a.pricePerUnit ? b : a));

  return {
    cropId,
    raw,
    preservesJar,
    keg,
    bestByProfitPerDay: bestByDay.type,
    bestByAbsolute: bestByAbs.type,
  };
}
