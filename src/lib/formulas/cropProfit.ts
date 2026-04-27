/** Расчёт прибыли культуры — основная формула приложения.
 *
 *  Базовая формула из ТЗ:
 *    Прибыль/день = ((Сборов × Цена за единицу урожая) − Цена семян) / Дни роста
 *
 *  Цена за единицу урожая для нашей реализации:
 *    unit = sellPriceBase × tillerMul × (1 + extraYieldChance) × fruitsPerHarvest
 *
 *  Это объединяет:
 *    • +10% бонус «Земледелец» (только овощи и цветы по правилам игры —
 *      но фрукты он тоже не трогает, так что мы отделяем по productType);
 *    • шанс дополнительного плода (картофель ≈ 0.2);
 *    • количество плодов за один сбор (черника — 3, клюква — 2, кофе — 4).
 */

import { findCrop } from "@/data/crops";
import { TILLER_MULTIPLIER } from "@/data/processing";
import type { ProcessingType } from "@/types/crop";
import type { ProfitBreakdown, ProfitInputs } from "@/types/calculator";
import { computeHarvests } from "./harvests";
import { processedUnitPrice, processingDays } from "./processingProfit";

/** Tiller (+10%) применяется ко всем выращиваемым культурам:
 *  овощи, фрукты, цветы, злаки. Не применяется к собирательству (forage)
 *  и к ремесленным товарам (банки/бочки — там уже Artisan).
 */
export function tillerApplies(productType: string): boolean {
  return (
    productType === "vegetable" ||
    productType === "fruit" ||
    productType === "flower" ||
    productType === "grain"
  );
}

/** Цена 1 фрукта/овоща обычного качества с учётом профессий. */
export function effectiveUnitPrice(
  basePrice: number,
  productType: string,
  tillerBonus: boolean,
  processing: ProcessingType,
  artisanBonus: boolean,
  preservesPrice = 0,
  kegPrice = 0,
): number {
  if (processing === "preservesJar") {
    // Банка — это ремесленный товар. Tiller не применяется к Pickles.
    return preservesPrice * (artisanBonus ? 1.4 : 1);
  }
  if (processing === "keg") {
    return kegPrice * (artisanBonus ? 1.4 : 1);
  }
  // Сырая продажа.
  const tiller = tillerBonus && tillerApplies(productType) ? TILLER_MULTIPLIER : 1;
  return basePrice * tiller;
}

export function calcProfit(input: ProfitInputs): ProfitBreakdown {
  const crop = findCrop(input.cropId);
  const warnings: string[] = [];

  if (!crop) {
    return emptyBreakdown(input.cropId, ["Неизвестная культура"]);
  }
  if (input.plants <= 0) {
    warnings.push("Количество клеток должно быть больше 0.");
  }
  if (input.plantDay < 1 || input.plantDay > input.seasonLength * 4) {
    warnings.push("День посадки вне диапазона сезонов.");
  }

  const { harvests, growthDaysTotal, remainingDays } = computeHarvests(
    crop,
    input.plantDay,
    input.seasonLength,
  );

  if (harvests === 0) {
    warnings.push("Культура не успевает вырасти — посадка слишком поздняя.");
  }

  // Цена единицы продукции с учётом выбранного канала.
  const preservesPrice = processedUnitPrice(crop, "preservesJar");
  const kegPrice = processedUnitPrice(crop, "keg");

  const unitSellPrice = effectiveUnitPrice(
    crop.sellPriceBase,
    crop.productType,
    input.tillerBonus,
    input.processing,
    input.artisanBonus,
    preservesPrice ?? 0,
    kegPrice ?? 0,
  );

  // Доход за сбор: количество плодов × цена + ожидание доп. плода (только raw).
  const extraMul = input.processing === "raw" ? 1 + crop.extraYieldChance : 1;
  const fruits = crop.fruitsPerHarvest * extraMul;
  const revenuePerHarvest = fruits * unitSellPrice;

  const revenueTotal = revenuePerHarvest * harvests * Math.max(0, input.plants);
  const seedCostTotal = crop.seedPrice * Math.max(0, input.plants);
  const netProfit = revenueTotal - seedCostTotal;

  const profitPerPlant = input.plants > 0 ? netProfit / input.plants : 0;
  const profitPerDay = growthDaysTotal > 0 ? netProfit / growthDaysTotal : 0;
  const marginPercent = revenueTotal > 0 ? (netProfit / revenueTotal) * 100 : 0;
  const roiPercent = seedCostTotal > 0
    ? (netProfit / seedCostTotal) * 100
    : netProfit > 0
      ? Infinity
      : 0;

  // Первый доход = день посадки + рост (+ время переработки, если есть).
  const procDays = processingDays(input.processing, crop);
  const firstIncomeRaw = harvests > 0
    ? input.plantDay + crop.growthDays + procDays
    : null;
  const firstIncomeDay = firstIncomeRaw !== null ? Math.ceil(firstIncomeRaw) : null;

  // Окупаемость: за сколько урожаев чистый кэш-флоу станет положительным.
  let breakEvenDay: number | null = null;
  if (harvests > 0 && revenuePerHarvest > 0) {
    let cash = -seedCostTotal;
    for (let h = 1; h <= harvests; h++) {
      const day =
        crop.regrowthDays === null
          ? input.plantDay + crop.growthDays
          : input.plantDay + crop.growthDays + (h - 1) * crop.regrowthDays;
      cash += revenuePerHarvest * Math.max(0, input.plants);
      if (cash >= 0) {
        breakEvenDay = Math.ceil(day + procDays);
        break;
      }
    }
  }

  return {
    cropId: crop.id,
    harvests,
    unitSellPrice,
    revenuePerHarvest,
    revenueTotal,
    seedCostTotal,
    netProfit,
    profitPerPlant,
    profitPerDay,
    marginPercent,
    roiPercent,
    breakEvenDay,
    firstIncomeDay,
    totalGrowthDays: growthDaysTotal,
    remainingDays,
    warnings,
  };
}

function emptyBreakdown(cropId: string, warnings: string[]): ProfitBreakdown {
  return {
    cropId,
    harvests: 0,
    unitSellPrice: 0,
    revenuePerHarvest: 0,
    revenueTotal: 0,
    seedCostTotal: 0,
    netProfit: 0,
    profitPerPlant: 0,
    profitPerDay: 0,
    marginPercent: 0,
    roiPercent: 0,
    breakEvenDay: null,
    firstIncomeDay: null,
    totalGrowthDays: 0,
    remainingDays: 0,
    warnings,
  };
}
