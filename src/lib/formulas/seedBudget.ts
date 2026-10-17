/** Закупка всех семян для плана, включая повторные посадки, в пределах бюджета. */

import { CROPS, findCrop } from "@/data/crops";
import type { Crop } from "@/types/crop";
import type { SeedBudgetInputs, SeedBudgetResult } from "@/types/calculator";
import { calcProfit } from "./cropProfit";
import { processedUnitPrice } from "./processingProfit";
import { availableSeedOffer } from "./farmPlanner";

function isEligible(crop: Crop, input: SeedBudgetInputs): boolean {
  const greenhouse = input.greenhouse || input.season === "any";
  return (
    (greenhouse || crop.seasons.includes(input.season)) &&
    crop.seedPrice > 0 &&
    crop.seedAvailability !== "found" &&
    (crop.yearAvailable ?? 1) <= (input.year ?? 2) &&
    // В первый год до Фестиваля яиц ещё нельзя приобрести семена клубники.
    !(
      crop.id === "strawberry" &&
      input.season === "spring" &&
      input.year === 1 &&
      input.plantDay < 13
    ) &&
    (input.considerRegrowth || crop.regrowthDays === null) &&
    processedUnitPrice(crop, input.processing) !== null
  );
}

const hasMerchantSettings = (input: SeedBudgetInputs) =>
  input.oasisUnlocked !== undefined ||
  input.jojaUnlocked !== undefined ||
  input.pierreAlwaysOpen !== undefined;

export function calcSeedBudget(
  input: SeedBudgetInputs,
): SeedBudgetResult | null {
  if (
    !Number.isFinite(input.budget) ||
    input.budget <= 0 ||
    !Number.isInteger(input.availablePlots) ||
    input.availablePlots <= 0
  )
    return null;

  const selected = findCrop(input.cropId);
  const candidates: Crop[] = (
    input.cropId === "auto" ? CROPS : selected ? [selected] : []
  ).filter((crop) => isEligible(crop, input));
  let best: SeedBudgetResult | null = null;

  for (const crop of candidates) {
    const offer = hasMerchantSettings(input)
      ? availableSeedOffer(crop.id, { ...input, plots: input.availablePlots })
      : null;
    if (hasMerchantSettings(input) && !offer) continue;
    const baseInputs = {
      seedPriceOverride: offer?.price,
      farmingLevel: input.farmingLevel,
      fertilizer: input.fertilizer,
      fertilizerCost: input.fertilizerCost,
      qualityMode: input.qualityMode,
      agriculturistBonus: input.agriculturistBonus,
      jars: input.jars,
      kegs: input.kegs,
      busyJars: input.busyJars,
      busyKegs: input.busyKegs,
      jarReadyInDays: input.jarReadyInDays,
      kegReadyInDays: input.kegReadyInDays,
      processingDeadline: input.processingDeadline,
      cropId: crop.id,
      plantDay: input.plantDay,
      seasonLength: input.seasonLength,
      season: input.season,
      greenhouse: input.greenhouse,
      horizonDays: input.horizonDays,
      tillerBonus: input.tillerBonus,
      artisanBonus: input.artisanBonus,
      processing: input.processing,
    };
    const onePlot = calcProfit({ ...baseInputs, plants: 1 });
    if (onePlot.harvests === 0) continue;

    const affordablePlots = Math.floor(input.budget / onePlot.costTotal);
    const plotsUsed = Math.min(affordablePlots, input.availablePlots);
    if (plotsUsed <= 0) continue;
    const profit = calcProfit({ ...baseInputs, plants: plotsUsed });
    if (input.cropId === "auto" && profit.netProfit <= 0) continue;

    const candidate: SeedBudgetResult = {
      cropId: crop.id,
      cropName: crop.nameRu,
      seedsToBuy: plotsUsed * profit.seedPurchases,
      plotsUsed,
      budgetSpent: profit.costTotal,
      budgetLeft: input.budget - profit.costTotal,
      profit,
      limitedBy:
        affordablePlots < input.availablePlots
          ? "budget"
          : affordablePlots > input.availablePlots
            ? "plots"
            : "none",
      reason:
        input.cropId === "auto"
          ? "Наибольшая прибыль среди доступных покупных семян."
          : "Семена и удобрения укладываются в бюджет.",
    };
    if (!best || candidate.profit.netProfit > best.profit.netProfit)
      best = candidate;
  }
  return best;
}
