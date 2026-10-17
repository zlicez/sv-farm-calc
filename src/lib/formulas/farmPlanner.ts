import { CROPS, findCrop } from "@/data/crops";
import type { Crop, Season } from "@/types/crop";
import type {
  FarmAction,
  FarmAllocation,
  FarmAlternative,
  FarmPlan,
  FarmPlannerSettings,
  FarmPlanting,
  SeedOffer,
} from "@/types/planner";
import { calcProfit } from "./cropProfit";
import { activeDaysAvailable } from "./harvests";
import { adjustedGrowthDays } from "./growth";
import { harvestQualityLots } from "./quality";
import { simulateProcessing } from "./machineSchedule";
import type { HarvestLot, ProcessingSimulation } from "@/types/farm";

const SEASONS: Exclude<Season, "any">[] = [
  "spring",
  "summer",
  "fall",
  "winter",
];
const FESTIVALS: Record<string, number[]> = {
  spring: [13, 24],
  summer: [11],
  fall: [16, 27],
  winter: [8, 25],
};
const JOJA_CROPS = new Set([
  "parsnip",
  "green_bean",
  "cauliflower",
  "potato",
  "tulip",
  "kale",
  "blue_jazz",
  "tomato",
  "hot_pepper",
  "wheat",
  "radish",
  "melon",
  "hops",
  "poppy",
  "summer_spangle",
  "sunflower",
  "corn",
  "eggplant",
  "pumpkin",
  "amaranth",
  "grape",
  "yam",
  "bok_choy",
  "cranberries",
  "fairy_rose",
]);

interface Candidate {
  key: string;
  crop: Crop;
  plantDay: number;
  harvestDays: number[];
  seedPurchases: number;
  owned: number;
  offer: SeedOffer | null;
  initialLimit: number;
  fertilizerPerPlot: number;
}
interface Evaluation {
  selections: { candidate: Candidate; plots: number }[];
  allocations: FarmAllocation[];
  lots: HarvestLot[];
  simulation: ProcessingSimulation;
  cost: number;
  gain: number;
  score: number;
  visits: number;
  firstIncomeDay: number | null;
}

const whole = (value: number | undefined, maximum = 10000) =>
  Math.max(
    0,
    Math.min(maximum, Math.floor(Number.isFinite(value) ? value! : 0)),
  );
const positive = (value: number | undefined) =>
  Number.isFinite(value) ? Math.max(0, value!) : 0;

export function occupiedFarmPlots(plantings: FarmPlanting[] = []): number {
  return plantings
    .filter((p) => p.status !== "cleared" && p.status !== "harvested")
    .reduce((sum, p) => sum + whole(p.plots), 0);
}

export function availableFarmPlots(
  settings: Pick<FarmPlannerSettings, "plots">,
  plantings: FarmPlanting[] = [],
): number {
  return Math.max(0, whole(settings.plots) - occupiedFarmPlots(plantings));
}

function calendar(settings: FarmPlannerSettings, day: number) {
  const season =
    settings.season === "any"
      ? (settings.calendarSeason ?? "spring")
      : settings.season;
  const index = SEASONS.indexOf(season);
  const advance = Math.floor((day - 1) / 28);
  return {
    season: SEASONS[(index + advance) % 4],
    day: ((day - 1) % 28) + 1,
    year: (settings.year ?? 1) + Math.floor((index + advance) / 4),
  };
}

/** Only guaranteed seed stock is considered. Rare or found seeds require inventory. */
export function availableSeedOffer(
  cropId: string,
  settings: FarmPlannerSettings,
  day = settings.plantDay,
): SeedOffer | null {
  const crop = findCrop(cropId);
  if (
    !crop ||
    crop.seedPrice <= 0 ||
    crop.seedAvailability === "found" ||
    crop.id === "sweet_gem_berry"
  )
    return null;
  const date = calendar(settings, day);
  if ((crop.yearAvailable ?? 1) > date.year) return null;
  if (crop.id === "strawberry")
    return date.season === "spring" && date.day === 13
      ? { merchant: "Фестиваль яиц", day, price: 100 }
      : null;
  if (["rhubarb", "starfruit", "beet"].includes(crop.id)) {
    return settings.oasisUnlocked &&
      !(date.season === "spring" && date.day >= 15 && date.day <= 17)
      ? { merchant: "Оазис", day, price: crop.seedPrice }
      : null;
  }
  if (!crop.seasons.includes(date.season)) return null;
  if (FESTIVALS[date.season].includes(date.day)) return null;
  const offers: SeedOffer[] = [];
  if (settings.pierreAlwaysOpen || date.day % 7 !== 3)
    offers.push({
      merchant: "Пьер",
      day,
      price: crop.id === "sunflower" ? 200 : crop.seedPrice,
    });
  if (
    settings.jojaUnlocked &&
    JOJA_CROPS.has(crop.id) &&
    (crop.id !== "corn" || date.season === "fall")
  )
    offers.push({
      merchant: "Джоджа",
      day,
      price: crop.id === "sunflower" ? 125 : Math.floor(crop.seedPrice * 1.25),
    });
  return offers.sort((a, b) => a.price - b.price)[0] ?? null;
}

function firstOffer(
  crop: Crop,
  settings: FarmPlannerSettings,
  endDay: number,
): SeedOffer | null {
  for (let day = settings.plantDay; day <= endDay; day++) {
    const offer = availableSeedOffer(crop.id, settings, day);
    if (offer) return offer;
  }
  return null;
}

function plantingOffset(
  settings: FarmPlannerSettings,
  planting: FarmPlanting,
): number {
  const currentSeason =
    settings.season === "any"
      ? (settings.calendarSeason ?? "spring")
      : settings.season;
  const plantedSeason =
    planting.season === "any"
      ? (planting.calendarSeason ?? currentSeason)
      : planting.season;
  const currentIndex = SEASONS.indexOf(currentSeason);
  const plantedIndex = SEASONS.indexOf(plantedSeason);
  if (planting.year !== undefined)
    return (
      ((settings.year ?? 1) - planting.year) * 112 +
      (currentIndex - plantedIndex) * 28
    );
  return ((currentIndex - plantedIndex + 4) % 4) * 28;
}

function crossedInactiveSeason(
  crop: Crop,
  planting: FarmPlanting,
  today: number,
  offset: number,
): boolean {
  if (planting.season === "any") return false;
  const currentDay = today + offset;
  if (currentDay < planting.plantedDay) return false;
  const plantingSeason = SEASONS.indexOf(planting.season);
  const firstSeason = Math.floor((planting.plantedDay - 1) / 28);
  const currentSeason = Math.floor((currentDay - 1) / 28);
  // Four consecutive seasons cover every possible dormant season, even after a year jump.
  for (
    let step = 0;
    step < Math.min(4, currentSeason - firstSeason + 1);
    step++
  ) {
    if (
      !crop.seasons.includes(SEASONS[(plantingSeason + firstSeason + step) % 4])
    )
      return true;
  }
  return false;
}

function standingHarvests(
  settings: FarmPlannerSettings,
  planting: FarmPlanting,
  endDay: number,
): { days: number[]; offset: number; dead: boolean; harvestIndex: number } {
  const crop = findCrop(planting.cropId);
  const offset = plantingOffset(settings, planting);
  if (!crop) return { days: [], offset, dead: false, harvestIndex: 0 };
  const greenhouse = planting.season === "any";
  const calendarSeason =
    settings.season === "any"
      ? (settings.calendarSeason ?? "spring")
      : settings.season;
  if (
    !greenhouse &&
    (!crop.seasons.includes(calendarSeason) ||
      crossedInactiveSeason(crop, planting, settings.plantDay, offset))
  )
    return { days: [], offset, dead: true, harvestIndex: 0 };
  const seasonalEnd =
    settings.plantDay +
    activeDaysAvailable(crop, settings.plantDay, 28, {
      season: calendarSeason,
      greenhouse,
      horizonDays: endDay - settings.plantDay + 1,
    });
  const growth = adjustedGrowthDays(
    crop,
    planting.fertilizer ?? "none",
    planting.agriculturistBonus ?? false,
  );
  const lastHarvest =
    planting.lastHarvestDay === undefined
      ? -Infinity
      : planting.lastHarvestDay - offset;
  if (planting.harvestDays?.length) {
    const scheduled = planting.harvestDays
      .map((day) => day - offset)
      .sort((a, b) => a - b);
    const harvestIndex =
      planting.harvestIndex ??
      scheduled.filter((day) => day <= lastHarvest).length;
    const pending = scheduled.slice(harvestIndex);
    if (!pending.length) return { days: [], offset, dead: false, harvestIndex };
    const nextFromCollection = Number.isFinite(lastHarvest)
      ? lastHarvest + (crop.regrowthDays ?? growth)
      : pending[0];
    const sowDelay = planting.pendingSow
      ? Math.max(0, settings.plantDay - (planting.plantedDay - offset))
      : 0;
    const delay = Math.max(
      sowDelay,
      settings.plantDay - pending[0],
      nextFromCollection - pending[0],
      0,
    );
    const availableCycles =
      crop.regrowthDays === null
        ? 1 + Math.floor(positive(planting.prepaidSeeds) / planting.plots)
        : pending.length;
    // A missed harvest also delays the next regrowth or sowing cycle.
    return {
      days: pending
        .slice(0, availableCycles)
        .map((day) => day + delay)
        .filter((day) => day <= seasonalEnd),
      offset,
      dead: false,
      harvestIndex,
    };
  }
  let next =
    (planting.pendingSow
      ? Math.max(settings.plantDay, planting.plantedDay - offset)
      : planting.plantedDay - offset) + growth;
  if (crop.regrowthDays === null)
    return {
      days:
        next > lastHarvest && next <= seasonalEnd
          ? [Math.max(settings.plantDay, next)]
          : [],
      offset,
      dead: false,
      harvestIndex: planting.harvestIndex ?? 0,
    };
  if (lastHarvest >= next) next = lastHarvest + crop.regrowthDays;
  next = Math.max(settings.plantDay, next);
  const days: number[] = [];
  for (; next <= seasonalEnd; next += crop.regrowthDays) days.push(next);
  return {
    days,
    offset,
    dead: false,
    harvestIndex: planting.harvestIndex ?? 0,
  };
}

function selectionCost(candidate: Candidate, plots: number) {
  const seeds = candidate.seedPurchases * plots;
  const owned = Math.min(seeds, candidate.owned);
  return {
    seedsToBuy: seeds - owned,
    ownedSeedsUsed: owned,
    seedCost: (seeds - owned) * (candidate.offer?.price ?? 0),
    fertilizerCost: plots * candidate.fertilizerPerPlot,
  };
}

function affordablePlots(
  candidate: Candidate,
  budget: number,
  plots: number,
): number {
  let maximum = Math.min(plots, candidate.initialLimit);
  if (!candidate.offer)
    maximum = Math.min(
      maximum,
      Math.floor(candidate.owned / candidate.seedPurchases),
    );
  const price = candidate.offer?.price ?? 0;
  const denominator =
    candidate.seedPurchases * price + candidate.fertilizerPerPlot;
  if (candidate.fertilizerPerPlot > 0)
    maximum = Math.min(
      maximum,
      Math.floor(budget / candidate.fertilizerPerPlot),
    );
  if (denominator > 0)
    maximum = Math.min(
      maximum,
      Math.floor((budget + candidate.owned * price + 1e-7) / denominator),
    );
  // The additive inventory discount only applies while seeds are actually used.
  while (maximum > 0) {
    const cost = selectionCost(candidate, maximum);
    if (cost.seedCost + cost.fertilizerCost <= budget + 1e-7) break;
    maximum--;
  }
  return Math.max(0, maximum);
}

function makeCandidates(
  settings: FarmPlannerSettings,
  endDay: number,
  freePlots: number,
): Candidate[] {
  const result: Candidate[] = [];
  const greenhouse = settings.greenhouse || settings.season === "any";
  for (const crop of CROPS) {
    if (
      (!greenhouse && !crop.seasons.includes(settings.season)) ||
      (crop.id === "ancient_fruit_gh" && !greenhouse)
    )
      continue;
    // The outdoor and greenhouse records describe the same seed stock.
    if (crop.id === "ancient_fruit_gh") continue;
    const owned = whole(settings.seedInventory?.[crop.id], 1000000);
    const offer = firstOffer(crop, settings, endDay);
    if (!offer && !owned) continue;
    const starts = new Set<number>();
    if (owned || offer?.day === settings.plantDay)
      starts.add(settings.plantDay);
    if (offer) starts.add(offer.day);
    for (const plantDay of starts) {
      const date = calendar(settings, plantDay);
      const inputs = {
        cropId: crop.id,
        plants: 1,
        season: greenhouse ? ("any" as const) : date.season,
        plantDay: date.day,
        seasonLength: 28,
        greenhouse,
        horizonDays: endDay - plantDay + 1,
        tillerBonus: settings.tillerBonus ?? false,
        artisanBonus: settings.artisanBonus ?? false,
        agriculturistBonus: settings.agriculturistBonus ?? false,
        farmingLevel: settings.farmingLevel ?? 0,
        fertilizer: settings.fertilizer ?? "none",
        fertilizerCost: positive(settings.fertilizerCost),
        qualityMode: settings.qualityMode ?? ("expected" as const),
        processing: "raw" as const,
      };
      const profit = calcProfit(inputs);
      if (!profit.harvests) continue;
      const harvestDays = profit.harvestDays.map(
        (day) => day + plantDay - date.day,
      );
      // Owned seeds can be sown today while a closed shop supplies later cycles.
      const initialLimit =
        offer && offer.day > plantDay ? Math.min(freePlots, owned) : freePlots;
      const usableOffer =
        offer &&
        (offer.day <= plantDay ||
          (crop.regrowthDays === null && offer.day <= harvestDays[0]))
          ? offer
          : null;
      const cycles =
        crop.regrowthDays === null
          ? new Set([
              1,
              Math.ceil(profit.seedPurchases / 2),
              profit.seedPurchases,
            ])
          : new Set([1]);
      for (const seedPurchases of cycles) {
        const days =
          crop.regrowthDays === null
            ? harvestDays.slice(0, seedPurchases)
            : harvestDays;
        result.push({
          key: `${crop.id}:${plantDay}:${seedPurchases}`,
          crop,
          plantDay,
          harvestDays: days,
          seedPurchases,
          owned,
          offer: usableOffer,
          initialLimit,
          fertilizerPerPlot: profit.fertilizerCostTotal,
        });
      }
    }
  }
  return result;
}

function visitCount(allocations: FarmAllocation[]): number {
  return new Set(allocations.flatMap((row) => row.harvestDays)).size;
}

/** Bounded search of single crops and two-crop mixtures, with a shared machine queue. */
export function planFarm(
  settings: FarmPlannerSettings,
  plantings: FarmPlanting[] = [],
  stockLots: HarvestLot[] = [],
): FarmPlan {
  const today = Math.max(1, Math.min(28, whole(settings.plantDay, 28)));
  const farm = {
    ...settings,
    plantDay: today,
    budget: positive(settings.budget),
    plots: whole(settings.plots),
  };
  const greenhouse = farm.greenhouse || farm.season === "any";
  const horizon = Math.max(
    1,
    Math.min(
      112,
      whole(
        farm.horizonDays ?? (greenhouse || farm.spanSeasons ? 112 : 29 - today),
        112,
      ),
    ),
  );
  const endDay = today + horizon - 1;
  const active = plantings.filter(
    (p) =>
      p.status !== "cleared" && p.status !== "harvested" && whole(p.plots) > 0,
  );
  const occupiedPlots = occupiedFarmPlots(active);
  const freePlots = availableFarmPlots(farm, active);
  // Collected stock is available now, including inventory brought from previous seasons.
  const existingLots: HarvestLot[] = stockLots
    .filter(
      (lot) =>
        findCrop(lot.cropId) && Number.isFinite(lot.units) && lot.units > 0,
    )
    .map((lot) => ({ ...lot, day: today }));
  const existingActions: FarmAction[] = [];
  const warnings: string[] = [];
  if (occupiedPlots > farm.plots)
    warnings.push(
      `Посадки занимают ${occupiedPlots} клеток. Размер фермы: ${farm.plots}.`,
    );
  for (const planting of active) {
    const crop = findCrop(planting.cropId);
    if (!crop) continue;
    const forecast = standingHarvests(farm, planting, endDay);
    if (forecast.dead) {
      existingActions.push({
        id: `clear:${planting.id}`,
        type: "clear",
        day: today,
        cropId: crop.id,
        quantity: whole(planting.plots),
        plots: whole(planting.plots),
        plantingId: planting.id,
      });
      warnings.push(
        `${crop.nameRu}: освободите ${whole(planting.plots)} клеток после смены сезона.`,
      );
      continue;
    }
    if (planting.pendingSow) {
      const sowDay = Math.max(today, planting.plantedDay - forecast.offset);
      if (sowDay <= endDay) {
        existingActions.push({
          id: `sow:initial:${planting.id}`,
          type: "sow",
          day: sowDay,
          originDay: sowDay + forecast.offset,
          cropId: crop.id,
          quantity: whole(planting.plots),
          plots: whole(planting.plots),
          plantingId: planting.id,
          sourceId: planting.id,
        });
        if (planting.fertilizer && planting.fertilizer !== "none")
          existingActions.push({
            id: `fertilize:initial:${planting.id}`,
            type: "fertilize",
            day: sowDay,
            cropId: crop.id,
            quantity: whole(planting.plots),
            plots: whole(planting.plots),
            plantingId: planting.id,
            sourceId: planting.id,
            fertilizer: planting.fertilizer,
          });
        const purchaseDay =
          planting.purchaseDay === undefined
            ? sowDay
            : planting.purchaseDay - forecast.offset;
        if (
          (planting.seedsToBuy ?? 0) > 0 &&
          purchaseDay >= today &&
          purchaseDay <= endDay
        )
          existingActions.push({
            id: `purchase:initial:${planting.id}`,
            type: "purchase",
            day: purchaseDay,
            cropId: crop.id,
            quantity: planting.seedsToBuy!,
            merchant: planting.merchant,
            plantingId: planting.id,
            sourceId: planting.id,
          });
        if (!forecast.days.length)
          warnings.push(
            `${crop.nameRu}: посадка уже не успеет дать урожай. Освободите резерв грядок.`,
          );
      }
    }
    for (const [index, day] of forecast.days.entries()) {
      existingLots.push(
        ...harvestQualityLots(
          crop,
          day,
          whole(planting.plots),
          {
            farmingLevel: farm.farmingLevel ?? 0,
            fertilizer: planting.fertilizer ?? "none",
            qualityMode: farm.qualityMode ?? "expected",
          },
          planting.id,
        ),
      );
      existingActions.push({
        id: `harvest:${planting.id}:${day}`,
        type: "harvest",
        day,
        originDay: day + forecast.offset,
        harvestIndex: forecast.harvestIndex + index,
        cropId: crop.id,
        quantity: whole(planting.plots),
        plots: whole(planting.plots),
        plantingId: planting.id,
        sourceId: planting.id,
      });
      if (
        crop.regrowthDays === null &&
        index < forecast.days.length - 1 &&
        (planting.prepaidSeeds ?? 0) >= whole(planting.plots)
      )
        existingActions.push({
          id: `sow:${planting.id}:${day}`,
          type: "sow",
          day,
          originDay: day + forecast.offset,
          cropId: crop.id,
          quantity: whole(planting.plots),
          plots: whole(planting.plots),
          plantingId: planting.id,
          sourceId: planting.id,
        });
    }
  }
  const processingOptions = {
    jars: whole(farm.jars),
    kegs: whole(farm.kegs),
    busyJars: whole(farm.busyJars),
    busyKegs: whole(farm.busyKegs),
    jarReadyInDays: positive(farm.jarReadyInDays),
    kegReadyInDays: positive(farm.kegReadyInDays),
    startDay: today,
    tillerBonus: farm.tillerBonus ?? false,
    artisanBonus: farm.artisanBonus ?? false,
    strategy: farm.processing ?? ("auto" as const),
    deadlineDay: endDay,
    includeBatches: false,
  };
  const baseline = simulateProcessing(existingLots, processingOptions);
  const candidates = makeCandidates(farm, endDay, freePlots);
  const evaluations: Evaluation[] = [];
  const seen = new Set<string>();
  const evaluate = (selections: Evaluation["selections"]) => {
    if (!selections.length || selections.some((s) => s.plots <= 0)) return;
    const key = selections
      .map((s) => `${s.candidate.key}:${s.plots}`)
      .sort()
      .join("|");
    if (seen.has(key)) return;
    seen.add(key);
    const allocations: FarmAllocation[] = [];
    const lots = [...existingLots];
    let cost = 0;
    for (const { candidate, plots } of selections) {
      const expenses = selectionCost(candidate, plots);
      const rowCost = expenses.seedCost + expenses.fertilizerCost;
      cost += rowCost;
      const sourceId = `new:${candidate.key}`;
      for (const day of candidate.harvestDays)
        lots.push(
          ...harvestQualityLots(
            candidate.crop,
            day,
            plots,
            {
              farmingLevel: farm.farmingLevel ?? 0,
              fertilizer: farm.fertilizer ?? "none",
              qualityMode: farm.qualityMode ?? "expected",
            },
            sourceId,
          ),
        );
      allocations.push({
        cropId: candidate.crop.id,
        plots,
        plantDay: candidate.plantDay,
        season: farm.season,
        fertilizer: farm.fertilizer ?? "none",
        seedPurchases: candidate.seedPurchases,
        ...expenses,
        cost: rowCost,
        revenue: 0,
        netProfit: 0,
        harvestDays: candidate.harvestDays,
        firstIncomeDay: null,
        merchant: candidate.offer?.merchant,
        purchaseDay: candidate.offer?.day,
        processedUnits: 0,
        rawUnitsSold: 0,
        processingSummary: "",
      });
    }
    if (cost > farm.budget + 1e-7) return;
    const simulation = simulateProcessing(lots, processingOptions);
    const gain = simulation.revenueTotal - baseline.revenueTotal - cost;
    if (gain <= 0) return;
    for (const [index, allocation] of allocations.entries()) {
      const sourceId = `new:${selections[index].candidate.key}`;
      const receipts = simulation.receipts.filter(
        (r) => r.sourceId === sourceId,
      );
      allocation.revenue = receipts.reduce((sum, r) => sum + r.revenue, 0);
      allocation.netProfit = allocation.revenue - allocation.cost;
      allocation.firstIncomeDay = receipts.length
        ? Math.min(...receipts.map((r) => r.day))
        : null;
      allocation.rawUnitsSold = receipts
        .filter((r) => r.channel === "raw")
        .reduce((sum, r) => sum + r.units, 0);
      allocation.processedUnits = receipts
        .filter((r) => r.channel !== "raw")
        .reduce((sum, r) => sum + r.units, 0);
      allocation.processingSummary =
        allocation.processedUnits > 0
          ? `${Math.floor(allocation.processedUnits)} в машины · ${Math.ceil(allocation.rawUnitsSold)} на продажу`
          : "Продать урожай";
    }
    const visits = visitCount(allocations);
    const firstIncomeDay = allocations.some((a) => a.firstIncomeDay !== null)
      ? Math.min(
          ...allocations.flatMap((a) =>
            a.firstIncomeDay === null ? [] : [a.firstIncomeDay],
          ),
        )
      : null;
    let score = gain;
    if (farm.goal === "lowMaintenance") {
      const sowVisits = new Set(
        allocations
          .filter((a) => findCrop(a.cropId)?.regrowthDays === null)
          .flatMap((a) => a.harvestDays.slice(0, -1)),
      ).size;
      score /= 1 + visits + sowVisits * 0.5;
    }
    if (farm.goal === "fastCash") {
      const dailyDifference = new Map<number, number>();
      for (const r of simulation.receipts)
        dailyDifference.set(
          r.day,
          (dailyDifference.get(r.day) ?? 0) + r.revenue,
        );
      for (const r of baseline.receipts)
        dailyDifference.set(
          r.day,
          (dailyDifference.get(r.day) ?? 0) - r.revenue,
        );
      let balance = -cost;
      let payback = endDay;
      for (const [day, amount] of [...dailyDifference].sort(
        (a, b) => a[0] - b[0],
      )) {
        balance += amount;
        if (balance >= 0) {
          payback = day;
          break;
        }
      }
      score /= Math.max(1, payback - today);
    }
    evaluations.push({
      selections,
      allocations,
      lots,
      simulation,
      cost,
      gain,
      score,
      visits,
      firstIncomeDay,
    });
  };
  for (const candidate of candidates)
    evaluate([
      { candidate, plots: affordablePlots(candidate, farm.budget, freePlots) },
    ]);
  const ranked = [...evaluations].sort(
    (a, b) => b.score - a.score || b.gain - a.gain,
  );
  const shortlist = ranked
    .slice(0, 6)
    .map((result) => result.selections[0].candidate);
  // Small bounded mixtures also use seed-inventory discounts and the same pooled machines.
  for (const first of shortlist)
    for (const second of shortlist) {
      if (first.crop.id === second.crop.id) continue;
      const maximum = affordablePlots(first, farm.budget, freePlots);
      for (const fraction of [0.5, 0.75, 1]) {
        const firstPlots = Math.floor(maximum * fraction);
        if (!firstPlots) continue;
        const expenses = selectionCost(first, firstPlots);
        const budgetLeft =
          farm.budget - expenses.seedCost - expenses.fertilizerCost;
        const secondPlots = affordablePlots(
          second,
          budgetLeft,
          freePlots - firstPlots,
        );
        if (secondPlots)
          evaluate([
            { candidate: first, plots: firstPlots },
            { candidate: second, plots: secondPlots },
          ]);
      }
    }
  evaluations.sort(
    (a, b) => b.score - a.score || b.gain - a.gain || a.cost - b.cost,
  );
  const best = evaluations[0];
  const allocations = best?.allocations ?? [];
  const cost = best?.cost ?? 0;
  const plotsUsed = allocations.reduce((sum, row) => sum + row.plots, 0);
  const processing = simulateProcessing(best?.lots ?? existingLots, {
    ...processingOptions,
    includeBatches: true,
  });
  const actions = [...existingActions];
  for (const [index, row] of allocations.entries()) {
    const sourceId = `new:${best!.selections[index].candidate.key}`;
    if (row.seedsToBuy)
      actions.push({
        id: `purchase:${sourceId}`,
        type: "purchase",
        day: row.purchaseDay ?? row.plantDay,
        cropId: row.cropId,
        quantity: row.seedsToBuy,
        cost: row.seedCost,
        merchant: row.merchant,
        sourceId,
      });
    if (row.fertilizer !== "none")
      actions.push({
        id: `fertilize:${sourceId}`,
        type: "fertilize",
        day: row.plantDay,
        cropId: row.cropId,
        quantity: row.plots,
        plots: row.plots,
        fertilizer: row.fertilizer,
        cost: row.fertilizerCost,
        sourceId,
      });
    actions.push({
      id: `sow:${sourceId}`,
      type: "sow",
      day: row.plantDay,
      cropId: row.cropId,
      quantity: row.plots,
      plots: row.plots,
      sourceId,
    });
    for (const [harvestIndex, day] of row.harvestDays.entries()) {
      actions.push({
        id: `harvest:${sourceId}:${day}`,
        type: "harvest",
        day,
        cropId: row.cropId,
        quantity: row.plots,
        plots: row.plots,
        sourceId,
      });
      if (
        findCrop(row.cropId)?.regrowthDays === null &&
        harvestIndex < row.harvestDays.length - 1
      )
        actions.push({
          id: `sow:${sourceId}:${day}`,
          type: "sow",
          day,
          cropId: row.cropId,
          quantity: row.plots,
          plots: row.plots,
          sourceId,
        });
    }
  }
  for (const [index, batch] of processing.batches.entries()) {
    actions.push({
      id: `load:${index}`,
      type: "load",
      day: batch.startDay,
      cropId: batch.cropId,
      quantity: batch.inputUnits,
      machine: batch.type,
      machineCount: batch.machineCount,
      sourceId: batch.sourceId,
    });
    actions.push({
      id: `collect:${index}`,
      type: "collect",
      day: batch.readyDay,
      cropId: batch.cropId,
      quantity: batch.units,
      machine: batch.type,
      machineCount: batch.machineCount,
      sourceId: batch.sourceId,
    });
  }
  for (const [index, receipt] of processing.receipts.entries())
    if (receipt.channel === "raw")
      actions.push({
        id: `sell:${index}`,
        type: "sell",
        day: receipt.day,
        cropId: receipt.cropId,
        quantity: receipt.units,
        sourceId: receipt.sourceId,
      });
  const order: FarmAction["type"][] = [
    "clear",
    "purchase",
    "collect",
    "harvest",
    "fertilize",
    "sow",
    "load",
    "sell",
  ];
  actions.sort(
    (a, b) => a.day - b.day || order.indexOf(a.type) - order.indexOf(b.type),
  );
  if (!best && freePlots > 0) {
    const affordable = candidates.some(
      (candidate) => affordablePlots(candidate, farm.budget, freePlots) > 0,
    );
    warnings.push(
      affordable
        ? "Доход не покрывает затраты. Уменьшите стоимость удобрения или выберите другое."
        : candidates.length
          ? `Для посадок не хватает бюджета: ${Math.floor(farm.budget)}g.`
          : "Нет доступных семян, которые успеют дать урожай. Укажите собственный запас.",
    );
  }
  const alternativeKeys = new Set<string>();
  const alternatives: FarmAlternative[] = [];
  const winningKey = allocations
    .map((a) => a.cropId)
    .sort()
    .join("|");
  for (const result of evaluations.slice(1)) {
    const key = result.allocations
      .map((a) => a.cropId)
      .sort()
      .join("|");
    if (key === winningKey || alternativeKeys.has(key)) continue;
    alternativeKeys.add(key);
    alternatives.push({
      allocations: result.allocations,
      cost: result.cost,
      netProfit: result.gain,
      firstIncomeDay: result.firstIncomeDay,
      harvestVisits: result.visits,
    });
    if (alternatives.length === 3) break;
  }
  return {
    allocations,
    alternatives,
    actions,
    timeline: actions,
    totals: {
      cost,
      revenue: processing.revenueTotal,
      netProfit: processing.revenueTotal - cost,
      additionalProfit: best?.gain ?? 0,
      plotsUsed,
      occupiedPlots,
      freePlots,
      sparePlots: freePlots - plotsUsed,
      budgetLeft: farm.budget - cost,
      processedUnits: processing.processedUnits,
      rawUnitsSold: processing.rawUnitsSold,
      harvestVisits: best?.visits ?? 0,
    },
    warnings,
    processing,
    endDay,
    method: "boundedSearch",
  };
}
