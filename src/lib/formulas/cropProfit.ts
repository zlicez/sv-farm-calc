/** Crop revenue with fertilizer, quality and finite processing capacity. */
import { findCrop } from "@/data/crops";
import { getFertilizer } from "@/data/fertilizers";
import { ARTISAN_MULTIPLIER, TILLER_MULTIPLIER } from "@/data/processing";
import type { ProcessingType } from "@/types/crop";
import type { ProfitBreakdown, ProfitInputs } from "@/types/calculator";
import type {
  IncomeReceipt,
  ProcessingBatch,
  QualityDistribution,
} from "@/types/farm";
import { computeHarvests } from "./harvests";
import { goldPrice, rawUnitPrice, tillerApplies } from "./pricing";
import {
  processedUnitPrice,
  processingCollectionOffsetDays,
  processingDays,
  processingInputQuantity,
  saleUnitPrice,
} from "./processingProfit";
import { adjustedGrowthDays } from "./growth";
import {
  expectedRawUnitPrice,
  harvestQualityLots,
  QUALITY_ORDER,
} from "./quality";
import { emptyMachineUsage, simulateProcessing } from "./machineSchedule";

export { tillerApplies } from "./pricing";

export function effectiveUnitPrice(
  basePrice: number,
  productType: string,
  tillerBonus: boolean,
  processing: ProcessingType,
  artisanBonus: boolean,
  preservesPrice = 0,
  kegPrice = 0,
  tillerEligible = tillerApplies(productType),
  artisanEligible = true,
): number {
  if (processing !== "raw") {
    const price = processing === "preservesJar" ? preservesPrice : kegPrice;
    return goldPrice(
      price * (artisanBonus && artisanEligible ? ARTISAN_MULTIPLIER : 1),
    );
  }
  return goldPrice(
    basePrice * (tillerBonus && tillerEligible ? TILLER_MULTIPLIER : 1),
  );
}

export function calcProfit(input: ProfitInputs): ProfitBreakdown {
  const crop = findCrop(input.cropId);
  if (!crop) return emptyBreakdown(input.cropId, ["Неизвестная культура."]);
  if (!Number.isInteger(input.plants) || input.plants <= 0)
    return emptyBreakdown(input.cropId, [
      "Укажите целое число клеток больше нуля.",
    ]);
  if (
    !Number.isInteger(input.seasonLength) ||
    input.seasonLength <= 0 ||
    !Number.isInteger(input.plantDay) ||
    input.plantDay < 1 ||
    input.plantDay > input.seasonLength
  )
    return emptyBreakdown(input.cropId, [
      "День посадки должен быть внутри сезона.",
    ]);
  if (
    input.horizonDays !== undefined &&
    (!Number.isFinite(input.horizonDays) || input.horizonDays < 1)
  )
    return emptyBreakdown(input.cropId, [
      "Период расчёта должен быть больше нуля.",
    ]);
  if (
    input.farmingLevel !== undefined &&
    (!Number.isFinite(input.farmingLevel) ||
      input.farmingLevel < 0 ||
      input.farmingLevel > 14)
  )
    return emptyBreakdown(input.cropId, [
      "Уровень фермерства: 0–14 с учётом еды.",
    ]);
  if (
    input.fertilizerCost !== undefined &&
    (!Number.isFinite(input.fertilizerCost) || input.fertilizerCost < 0)
  )
    return emptyBreakdown(input.cropId, [
      "Цена удобрения должна быть неотрицательной.",
    ]);
  if (
    input.seedPriceOverride !== undefined &&
    (!Number.isFinite(input.seedPriceOverride) || input.seedPriceOverride < 0)
  )
    return emptyBreakdown(input.cropId, [
      "Цена семян должна быть неотрицательной.",
    ]);
  if (
    [input.jars, input.kegs, input.busyJars, input.busyKegs].some(
      (count) => count !== undefined && (!Number.isInteger(count) || count < 0),
    )
  )
    return emptyBreakdown(input.cropId, [
      "Укажите целое неотрицательное число машин.",
    ]);
  if (
    [input.jarReadyInDays, input.kegReadyInDays].some(
      (days) => days !== undefined && (!Number.isFinite(days) || days < 0),
    )
  )
    return emptyBreakdown(input.cropId, [
      "Срок освобождения машин должен быть неотрицательным.",
    ]);
  if (
    input.processingDeadline !== undefined &&
    (!Number.isInteger(input.processingDeadline) ||
      input.processingDeadline < input.plantDay)
  )
    return emptyBreakdown(input.cropId, [
      "Срок переработки должен быть после посадки.",
    ]);

  const greenhouse =
    input.greenhouse ||
    input.season === "any" ||
    (input.season === undefined && crop.seasons.includes("any"));
  if (!greenhouse && input.season && !crop.seasons.includes(input.season))
    return emptyBreakdown(input.cropId, [
      "Культура не растёт в выбранном сезоне.",
    ]);
  const warnings: string[] = [];
  const { harvests, growthDaysTotal, remainingDays, harvestDays } =
    computeHarvests(crop, input.plantDay, input.seasonLength, input);
  if (!harvests) warnings.push("До конца периода урожай не созреет.");
  if (crop.seedPrice === 0 || crop.seedAvailability === "found")
    warnings.push("Нужен собственный запас семян.");
  else if (crop.seedAvailability === "limited")
    warnings.push("Запас семян у продавца ограничен.");

  let effectiveProcessing = input.processing;
  if (processedUnitPrice(crop, effectiveProcessing) === null) {
    effectiveProcessing = "raw";
    warnings.push("Эта переработка недоступна: урожай продаётся напрямую.");
  }
  const lots = harvestDays.flatMap((day) =>
    harvestQualityLots(crop, day, input.plants, input),
  );
  const totalHarvestedUnits = lots.reduce((sum, lot) => sum + lot.units, 0);
  const qualityDistribution: QualityDistribution = {
    normal: 0,
    silver: 0,
    gold: 0,
    iridium: 0,
  };
  for (const lot of lots) qualityDistribution[lot.quality] += lot.units;
  if (totalHarvestedUnits > 0)
    for (const quality of QUALITY_ORDER)
      qualityDistribution[quality] /= totalHarvestedUnits;
  const seedPurchases = crop.regrowthDays === null ? Math.max(1, harvests) : 1;
  const seedCostTotal =
    (input.seedPriceOverride ?? crop.seedPrice) * input.plants * seedPurchases;
  // Fertilizer survives replanting and remains under a crop that survives a season change.
  const fertilizerCostTotal =
    (input.fertilizer ?? "none") === "none"
      ? 0
      : input.plants *
        (input.fertilizerCost ?? getFertilizer(input.fertilizer).cost);
  const costTotal = seedCostTotal + fertilizerCostTotal;
  const finiteMachines = input.jars !== undefined || input.kegs !== undefined;
  let receipts: IncomeReceipt[] = [];
  let processingBatches: ProcessingBatch[] = [];
  let machineUsage = {
    preservesJar: emptyMachineUsage(),
    keg: emptyMachineUsage(),
  };
  let processedUnits = 0;
  let rawUnitsSold = 0;
  let revenueTotal = 0;
  let cashFlowDays = 0;
  const productPrice = saleUnitPrice(
    crop,
    effectiveProcessing,
    input.tillerBonus,
    input.artisanBonus,
  )!;

  if (finiteMachines || effectiveProcessing === "raw") {
    const simulation = simulateProcessing(lots, {
      jars: input.jars ?? 0,
      kegs: input.kegs ?? 0,
      busyJars: input.busyJars,
      busyKegs: input.busyKegs,
      jarReadyInDays: input.jarReadyInDays,
      kegReadyInDays: input.kegReadyInDays,
      startDay: input.plantDay,
      tillerBonus: input.tillerBonus,
      artisanBonus: input.artisanBonus,
      strategy: effectiveProcessing,
      deadlineDay: input.processingDeadline ?? input.plantDay + remainingDays,
    });
    receipts = simulation.receipts;
    processingBatches = simulation.batches;
    machineUsage = simulation.machineUsage;
    processedUnits = simulation.processedUnits;
    rawUnitsSold = simulation.rawUnitsSold;
    revenueTotal = simulation.revenueTotal;
    if (effectiveProcessing !== "raw" && rawUnitsSold > 1e-8)
      warnings.push(
        "Часть урожая продаётся напрямую: машины или срок ограничивают переработку.",
      );
    if (processedUnits === 0) effectiveProcessing = "raw";
    cashFlowDays = Math.max(
      0,
      ...receipts.map((receipt) => receipt.day - input.plantDay),
      ...processingBatches.map(
        (batch) => batch.readyDay - input.plantDay + batch.readyMinute / 1600,
      ),
    );
  } else {
    // Compatibility for callers without machine counts: unlimited machines and post-season completion.
    const inputQuantity = processingInputQuantity(crop, effectiveProcessing);
    const stock: QualityDistribution = {
      normal: 0,
      silver: 0,
      gold: 0,
      iridium: 0,
    };
    const offset = processingCollectionOffsetDays(effectiveProcessing, crop);
    const duration = processingDays(effectiveProcessing, crop);
    for (const day of harvestDays) {
      for (const lot of lots.filter((lot) => lot.day === day))
        stock[lot.quality] += lot.units;
      let products = 0;
      for (const quality of QUALITY_ORDER) {
        const batches =
          inputQuantity === 1
            ? stock[quality]
            : Math.floor((stock[quality] + 1e-8) / inputQuantity);
        stock[quality] -= batches * inputQuantity;
        products += batches;
      }
      if (products > 1e-8) {
        receipts.push({
          cropId: crop.id,
          day: day + offset,
          revenue: products * productPrice,
          units: products,
          channel: effectiveProcessing,
        });
        processedUnits += products;
        cashFlowDays = Math.max(cashFlowDays, day - input.plantDay + duration);
      }
    }
    for (const quality of QUALITY_ORDER) {
      if (stock[quality] <= 1e-8 || !harvests) continue;
      const day = harvestDays.at(-1)!;
      receipts.push({
        cropId: crop.id,
        day,
        revenue:
          stock[quality] * rawUnitPrice(crop, input.tillerBonus, quality),
        units: stock[quality],
        channel: "raw",
      });
      rawUnitsSold += stock[quality];
      cashFlowDays = Math.max(cashFlowDays, day - input.plantDay);
    }
    revenueTotal = receipts.reduce((sum, receipt) => sum + receipt.revenue, 0);
  }
  receipts.sort((a, b) => a.day - b.day);
  const firstIncomeDay = receipts[0]?.day ?? null;
  const lastIncomeDay = receipts.at(-1)?.day ?? null;
  let cash = -costTotal;
  let breakEvenDay: number | null = null;
  for (const receipt of receipts) {
    cash += receipt.revenue;
    if (cash >= -1e-8) {
      breakEvenDay = receipt.day;
      break;
    }
  }
  const netProfit = revenueTotal - costTotal;
  const profitPerDay = cashFlowDays > 0 ? netProfit / cashFlowDays : 0;
  return {
    cropId: crop.id,
    harvests,
    unitSellPrice:
      effectiveProcessing === "raw"
        ? expectedRawUnitPrice(crop, input.tillerBonus, input)
        : productPrice,
    revenuePerHarvest:
      harvests > 0 ? revenueTotal / harvests / input.plants : 0,
    revenueTotal,
    seedCostTotal,
    fertilizerCostTotal,
    costTotal,
    growthDaysAdjusted: adjustedGrowthDays(
      crop,
      input.fertilizer,
      input.agriculturistBonus,
    ),
    qualityDistribution,
    receipts,
    processingBatches,
    machineUsage,
    netProfit,
    profitPerPlant: netProfit / input.plants,
    profitPerDay,
    profitPerDayPerPlot: profitPerDay / input.plants,
    marginPercent: revenueTotal > 0 ? (netProfit / revenueTotal) * 100 : 0,
    roiPercent:
      costTotal > 0
        ? (netProfit / costTotal) * 100
        : netProfit > 0
          ? Infinity
          : 0,
    breakEvenDay,
    firstIncomeDay,
    lastIncomeDay,
    totalGrowthDays: growthDaysTotal,
    cashFlowDays,
    remainingDays,
    harvestDays,
    seedPurchases,
    totalHarvestedUnits,
    processedUnits,
    rawUnitsSold,
    effectiveProcessing,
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
    fertilizerCostTotal: 0,
    costTotal: 0,
    growthDaysAdjusted: 0,
    qualityDistribution: { normal: 0, silver: 0, gold: 0, iridium: 0 },
    receipts: [],
    processingBatches: [],
    machineUsage: {
      preservesJar: emptyMachineUsage(),
      keg: emptyMachineUsage(),
    },
    netProfit: 0,
    profitPerPlant: 0,
    profitPerDay: 0,
    profitPerDayPerPlot: 0,
    marginPercent: 0,
    roiPercent: 0,
    breakEvenDay: null,
    firstIncomeDay: null,
    lastIncomeDay: null,
    totalGrowthDays: 0,
    cashFlowDays: 0,
    remainingDays: 0,
    harvestDays: [],
    seedPurchases: 0,
    totalHarvestedUnits: 0,
    processedUnits: 0,
    rawUnitsSold: 0,
    effectiveProcessing: "raw",
    warnings,
  };
}
