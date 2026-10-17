import type { FarmState } from "@/app/FarmContext";
import { findCrop } from "@/data/crops";
import { FERTILIZERS } from "@/data/fertilizers";
import type { HarvestLot } from "@/types/farm";
import type { FarmPlan, FarmPlanting } from "@/types/planner";
import { createId } from "@/lib/utils/createId";
import { occupiedFarmPlots } from "./farmPlanner";
import { adjustedGrowthDays } from "./growth";
import { rawUnitPrice } from "./pricing";

const MAX_WALLET = 100000000;
const MAX_LOT_UNITS = 1000000;
const MAX_CALENDAR_DAY = 12000;
const SEASONS = ["spring", "summer", "fall", "winter", "any"];
const QUALITIES = ["normal", "silver", "gold", "iridium"];
const integer = (value: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isInteger(value) && value >= min && value <= max;
const validAmount = (value: number) => Number.isFinite(value) && value >= 0;

function actualLot(lot: HarvestLot): boolean {
  return (
    !!lot &&
    !!findCrop(lot.cropId) &&
    QUALITIES.includes(lot.quality) &&
    integer(lot.units, 1, MAX_LOT_UNITS) &&
    integer(lot.day, 1, MAX_CALENDAR_DAY)
  );
}

function validPlanting(planting: FarmPlanting): boolean {
  return (
    !!findCrop(planting.cropId) &&
    typeof planting.id === "string" &&
    integer(planting.plots, 1, 10000) &&
    integer(planting.plantedDay, 1, MAX_CALENDAR_DAY) &&
    SEASONS.includes(planting.season) &&
    (planting.status === undefined ||
      ["growing", "harvested", "cleared"].includes(planting.status)) &&
    (planting.year === undefined || integer(planting.year, 1, 99)) &&
    (planting.calendarSeason === undefined ||
      SEASONS.slice(0, 4).includes(planting.calendarSeason)) &&
    (!planting.fertilizer ||
      FERTILIZERS.some((f) => f.id === planting.fertilizer)) &&
    (planting.farmingLevel === undefined ||
      integer(planting.farmingLevel, 0, 14)) &&
    (planting.agriculturistBonus === undefined ||
      typeof planting.agriculturistBonus === "boolean") &&
    (planting.qualityMode === undefined ||
      [...QUALITIES, "expected"].includes(planting.qualityMode)) &&
    (planting.pendingSow === undefined ||
      typeof planting.pendingSow === "boolean") &&
    (planting.purchaseDay === undefined ||
      integer(planting.purchaseDay, 1, MAX_CALENDAR_DAY)) &&
    (planting.seedsToBuy === undefined ||
      integer(planting.seedsToBuy, 0, MAX_LOT_UNITS)) &&
    (planting.ownedSeedsUsed === undefined ||
      integer(planting.ownedSeedsUsed, 0, MAX_LOT_UNITS)) &&
    (planting.purchasedSeeds === undefined ||
      integer(planting.purchasedSeeds, 0, MAX_LOT_UNITS)) &&
    (planting.reservationCost === undefined ||
      (validAmount(planting.reservationCost) &&
        planting.reservationCost <= MAX_WALLET)) &&
    (planting.lastHarvestDay === undefined ||
      integer(planting.lastHarvestDay, 1, MAX_CALENDAR_DAY)) &&
    (planting.harvestIndex === undefined ||
      integer(planting.harvestIndex, 0, MAX_CALENDAR_DAY)) &&
    (planting.prepaidSeeds === undefined ||
      integer(planting.prepaidSeeds, 0, MAX_LOT_UNITS)) &&
    (planting.harvestDays === undefined ||
      (Array.isArray(planting.harvestDays) &&
        planting.harvestDays.length <= 500 &&
        planting.harvestDays.every((day) => integer(day, 1, MAX_CALENDAR_DAY))))
  );
}

/** Actual inventory is aggregated by crop and grade, preserving every unit. */
export function mergeHarvestStock(
  current: HarvestLot[],
  incoming: HarvestLot[],
): HarvestLot[] {
  const accepted = incoming.filter(actualLot);
  if (!accepted.length) return current;
  const grouped = new Map<string, HarvestLot>();
  for (const lot of [...current, ...accepted]) {
    if (!actualLot(lot)) continue;
    const key = `${lot.cropId}:${lot.quality}`;
    const previous = grouped.get(key);
    if (previous) {
      previous.units += lot.units;
      previous.day = Math.max(previous.day, lot.day);
    } else grouped.set(key, { ...lot, sourceId: `stock:${key}` });
  }
  const result: HarvestLot[] = [];
  for (const lot of grouped.values()) {
    for (let units = lot.units; units > 0; units -= MAX_LOT_UNITS)
      result.push({ ...lot, units: Math.min(MAX_LOT_UNITS, units) });
  }
  return result;
}

/** Every resource check reads the current state, including repeated UI dispatches. */
export function applyPlanToState(
  current: FarmState,
  plan: FarmPlan,
  idFactory: () => string = createId,
): FarmState {
  if (
    !plan?.allocations?.length ||
    !validAmount(plan.totals?.cost) ||
    plan.totals.cost > current.farm.budget ||
    current.plantings.length + plan.allocations.length > 200
  )
    return current;
  const seedNeeds = new Map<string, number>();
  let plots = 0;
  let cost = 0;
  for (const row of plan.allocations) {
    if (
      !findCrop(row.cropId) ||
      !integer(row.plots, 1, 10000) ||
      !integer(row.plantDay, 1, MAX_CALENDAR_DAY) ||
      !SEASONS.includes(row.season) ||
      !FERTILIZERS.some((f) => f.id === row.fertilizer) ||
      !integer(row.seedPurchases, 1, 500) ||
      !integer(row.ownedSeedsUsed, 0, MAX_LOT_UNITS) ||
      !integer(row.seedsToBuy, 0, MAX_LOT_UNITS) ||
      row.ownedSeedsUsed + row.seedsToBuy !== row.plots * row.seedPurchases ||
      !validAmount(row.cost) ||
      !validAmount(row.seedCost) ||
      !validAmount(row.fertilizerCost) ||
      Math.abs(row.cost - row.seedCost - row.fertilizerCost) > 1e-7 ||
      !Array.isArray(row.harvestDays) ||
      !row.harvestDays.length ||
      row.harvestDays.some(
        (day) => !integer(day, row.plantDay + 1, MAX_CALENDAR_DAY),
      )
    )
      return current;
    const crop = findCrop(row.cropId)!;
    if (
      crop.regrowthDays === null &&
      row.harvestDays.length !== row.seedPurchases
    )
      return current;
    if (crop.regrowthDays !== null && row.seedPurchases !== 1) return current;
    seedNeeds.set(
      row.cropId,
      (seedNeeds.get(row.cropId) ?? 0) + row.ownedSeedsUsed,
    );
    plots += row.plots;
    cost += row.cost;
  }
  if (
    Math.abs(cost - plan.totals.cost) > 1e-7 ||
    occupiedFarmPlots(current.plantings) + plots > current.farm.plots
  )
    return current;
  for (const [cropId, needed] of seedNeeds)
    if (needed > (current.farm.seedInventory[cropId] ?? 0)) return current;
  const seedInventory = { ...current.farm.seedInventory };
  for (const [cropId, needed] of seedNeeds)
    seedInventory[cropId] = (seedInventory[cropId] ?? 0) - needed;
  const added: FarmPlanting[] = plan.allocations.map((row) => ({
    id: idFactory(),
    cropId: row.cropId,
    plots: row.plots,
    plantedDay: row.plantDay,
    season: row.season,
    fertilizer: row.fertilizer,
    status: "growing",
    harvestDays: [...row.harvestDays],
    harvestIndex: 0,
    prepaidSeeds: Math.max(0, (row.seedPurchases - 1) * row.plots),
    farmingLevel: current.farm.farmingLevel,
    agriculturistBonus: current.farm.agriculturistBonus,
    qualityMode: current.farm.qualityMode,
    calendarSeason: current.farm.calendarSeason,
    year: current.farm.year,
    pendingSow: row.plantDay > current.farm.plantDay,
    purchaseDay: row.purchaseDay,
    seedsToBuy: row.seedsToBuy,
    merchant: row.merchant,
    reservationCost: row.cost,
    ownedSeedsUsed: row.ownedSeedsUsed,
    purchasedSeeds: row.seedsToBuy,
  }));
  if (
    added.some((row) => !validPlanting(row)) ||
    new Set([...current.plantings, ...added].map((p) => p.id)).size !==
      current.plantings.length + added.length
  )
    return current;
  return {
    ...current,
    farm: {
      ...current.farm,
      budget: Math.max(0, current.farm.budget - cost),
      seedInventory,
    },
    plantings: [...current.plantings, ...added],
  };
}

export function addPlantingToState(
  current: FarmState,
  input: Omit<FarmPlanting, "id">,
  idFactory: () => string = createId,
): FarmState {
  if (
    current.plantings.length >= 200 ||
    occupiedFarmPlots(current.plantings) + input.plots > current.farm.plots
  )
    return current;
  const planting = { ...input, id: idFactory() };
  if (
    !validPlanting(planting) ||
    current.plantings.some((p) => p.id === planting.id)
  )
    return current;
  return { ...current, plantings: [...current.plantings, planting] };
}

export function collectPlantingToState(
  current: FarmState,
  id: string,
  originDay: number,
  harvestIndex?: number,
  lots: HarvestLot[] = [],
): FarmState {
  const planting = current.plantings.find((p) => p.id === id);
  if (
    !planting ||
    (planting.status && planting.status !== "growing") ||
    planting.pendingSow ||
    !integer(originDay, 1, MAX_CALENDAR_DAY) ||
    (planting.lastHarvestDay ?? 0) >= originDay
  )
    return current;
  const expectedIndex =
    planting.harvestIndex ??
    planting.harvestDays?.filter((day) => day <= (planting.lastHarvestDay ?? 0))
      .length ??
    0;
  if (
    harvestIndex !== undefined &&
    (!integer(harvestIndex, 0, MAX_CALENDAR_DAY - 1) ||
      harvestIndex !== expectedIndex)
  )
    return current;
  if (planting.harvestDays && expectedIndex >= planting.harvestDays.length)
    return current;
  const crop = findCrop(planting.cropId);
  if (!crop) return current;
  const firstReady =
    planting.plantedDay +
    adjustedGrowthDays(
      crop,
      planting.fertilizer ?? "none",
      planting.agriculturistBonus ?? false,
    );
  const nextReady =
    crop.regrowthDays !== null && planting.lastHarvestDay !== undefined
      ? planting.lastHarvestDay + crop.regrowthDays
      : firstReady;
  if (
    originDay < nextReady ||
    lots.some((lot) => !actualLot(lot) || lot.cropId !== planting.cropId)
  )
    return current;
  const harvestedLots = mergeHarvestStock(current.harvestedLots, lots);
  if (harvestedLots.length > 2000) return current;
  const nextIndex = expectedIndex + 1;
  const repeats = crop.regrowthDays !== null;
  const futureHarvest =
    !!planting.harvestDays &&
    nextIndex < planting.harvestDays.length &&
    (planting.prepaidSeeds ?? 0) >= planting.plots;
  const updated: FarmPlanting = {
    ...planting,
    lastHarvestDay: originDay,
    harvestIndex: nextIndex,
    status: repeats || futureHarvest ? "growing" : "harvested",
    plantedDay: !repeats && futureHarvest ? originDay : planting.plantedDay,
    prepaidSeeds:
      !repeats && futureHarvest
        ? Math.max(0, (planting.prepaidSeeds ?? 0) - planting.plots)
        : planting.prepaidSeeds,
  };
  return {
    ...current,
    harvestedLots,
    plantings: current.plantings.map((p) => (p.id === id ? updated : p)),
  };
}

export function sellStockToState(
  current: FarmState,
  cropId: string,
): FarmState {
  const crop = findCrop(cropId);
  const sold = current.harvestedLots.filter((lot) => lot.cropId === cropId);
  if (!crop || !sold.length) return current;
  const revenue = sold.reduce(
    (sum, lot) =>
      sum +
      lot.units * rawUnitPrice(crop, current.farm.tillerBonus, lot.quality),
    0,
  );
  return {
    ...current,
    farm: {
      ...current.farm,
      budget: Math.min(MAX_WALLET, current.farm.budget + revenue),
    },
    harvestedLots: current.harvestedLots.filter((lot) => lot.cropId !== cropId),
  };
}

export function removePlantingToState(
  current: FarmState,
  id: string,
): FarmState {
  const planting = current.plantings.find((row) => row.id === id);
  if (!planting) return current;
  const seedInventory = { ...current.farm.seedInventory };
  const returnedSeeds = planting.pendingSow
    ? (planting.ownedSeedsUsed ?? 0)
    : (planting.prepaidSeeds ?? 0);
  if (returnedSeeds > 0)
    seedInventory[planting.cropId] = Math.min(
      MAX_LOT_UNITS,
      (seedInventory[planting.cropId] ?? 0) + returnedSeeds,
    );
  const refund = planting.pendingSow
    ? Math.max(0, planting.reservationCost ?? 0)
    : 0;
  return {
    ...current,
    farm: {
      ...current.farm,
      budget: Math.min(MAX_WALLET, current.farm.budget + refund),
      seedInventory,
    },
    plantings: current.plantings.filter((row) => row.id !== id),
  };
}
