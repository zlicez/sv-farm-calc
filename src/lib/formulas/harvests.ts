/** Полив каждый день; одноразовые культуры пересаживаются в день сбора. */

import type { Crop, Season } from "@/types/crop";
import type { FertilizerId } from "@/types/farm";
import { adjustedGrowthDays } from "./growth";

const SEASON_ORDER: Season[] = ["spring", "summer", "fall", "winter"];

export interface HarvestOptions {
  season?: Season;
  greenhouse?: boolean;
  /** Окно от дня посадки, включая этот день. */
  horizonDays?: number;
  fertilizer?: FertilizerId;
  agriculturistBonus?: boolean;
}

/** Число ночей роста. Посадка 1-го, рост 4 дня: сбор 5-го. */
export function activeDaysAvailable(
  crop: Crop,
  plantDay: number,
  seasonLength: number,
  options: HarvestOptions = {},
): number {
  if (
    !Number.isInteger(seasonLength) ||
    seasonLength < 1 ||
    !Number.isInteger(plantDay) ||
    plantDay < 1 ||
    plantDay > seasonLength
  )
    return 0;

  const greenhouse =
    options.greenhouse ||
    options.season === "any" ||
    (options.season === undefined && crop.seasons.includes("any"));
  let available: number;

  if (greenhouse) {
    available = 4 * seasonLength - plantDay;
  } else {
    const season = options.season ?? crop.seasons[0];
    const start = SEASON_ORDER.indexOf(season);
    if (start < 0 || !crop.seasons.includes(season)) return 0;

    let span = 1;
    while (
      span < SEASON_ORDER.length &&
      crop.seasons.includes(SEASON_ORDER[(start + span) % SEASON_ORDER.length])
    )
      span += 1;
    available = span * seasonLength - plantDay;
  }

  if (options.horizonDays !== undefined) {
    if (!Number.isFinite(options.horizonDays) || options.horizonDays < 1)
      return 0;
    const requested = Math.floor(options.horizonDays) - 1;
    available = greenhouse ? requested : Math.min(available, requested);
  }
  return Math.max(0, available);
}

export function computeHarvests(
  crop: Crop,
  plantDay: number,
  seasonLength: number,
  options: HarvestOptions = {},
): {
  harvests: number;
  growthDaysTotal: number;
  remainingDays: number;
  harvestDays: number[];
} {
  const available = activeDaysAvailable(crop, plantDay, seasonLength, options);
  const growthDays = adjustedGrowthDays(
    crop,
    options.fertilizer,
    options.agriculturistBonus,
  );
  if (growthDays <= 0 || available < growthDays) {
    return {
      harvests: 0,
      growthDaysTotal: 0,
      remainingDays: available,
      harvestDays: [],
    };
  }

  const interval = crop.regrowthDays ?? growthDays;
  if (interval <= 0) {
    return {
      harvests: 0,
      growthDaysTotal: 0,
      remainingDays: available,
      harvestDays: [],
    };
  }
  const harvests = 1 + Math.floor((available - growthDays) / interval);
  const growthDaysTotal = growthDays + (harvests - 1) * interval;
  const harvestDays = Array.from(
    { length: harvests },
    (_, index) => plantDay + growthDays + index * interval,
  );
  return { harvests, growthDaysTotal, remainingDays: available, harvestDays };
}
