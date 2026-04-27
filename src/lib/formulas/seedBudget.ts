/** Расчёт оптимальной закупки семян под бюджет.
 *
 *  Входы: бюджет, сезон, площадь, день посадки, режим (auto / конкретная культура).
 *  Выход: лучший выбор + полный профиль прибыли.
 *
 *  Логика «auto»: перебираем все культуры доступного сезона/года и выбираем
 *  ту, чья netProfit при заданном бюджете и площади максимальна.
 */

import { CROPS, findCrop } from "@/data/crops";
import type { Crop, Season } from "@/types/crop";
import type { SeedBudgetInputs, SeedBudgetResult } from "@/types/calculator";
import { calcProfit } from "./cropProfit";

function isCropInSeason(crop: Crop, season: Season): boolean {
  if (season === "any") return true;
  return crop.seasons.includes(season) || crop.seasons.includes("any");
}

type LimitedBy = "budget" | "plots" | "none";

/** Сколько семян можно купить, на сколько клеток и что стало узким местом. */
function planPurchase(crop: Crop, budget: number, plots: number) {
  if (crop.seedPrice <= 0) {
    // Бесплатные семена (артефакт-точки и т.п.) — ограничены только площадью.
    const seeds = Math.max(0, plots);
    return { seeds, spent: 0, plots: seeds, limitedBy: "plots" as LimitedBy };
  }
  const affordable = Math.floor(budget / crop.seedPrice);
  const seeds = Math.max(0, Math.min(affordable, plots));
  // Какой из лимитов меньше — тот и связал руки.
  const limitedBy: LimitedBy =
    affordable < plots ? "budget" : affordable > plots ? "plots" : "none";
  return { seeds, spent: seeds * crop.seedPrice, plots: seeds, limitedBy };
}

export function calcSeedBudget(input: SeedBudgetInputs): SeedBudgetResult | null {
  const candidates: Crop[] =
    input.cropId === "auto"
      ? CROPS.filter((c) => isCropInSeason(c, input.season))
      : [findCrop(input.cropId)].filter(Boolean) as Crop[];

  if (candidates.length === 0) return null;

  // Только однолетние, если пользователь не учитывает повторные урожаи.
  const filtered = input.considerRegrowth
    ? candidates
    : candidates.filter((c) => c.regrowthDays === null);

  let best: SeedBudgetResult | null = null;

  for (const crop of filtered.length ? filtered : candidates) {
    const { seeds, spent, plots, limitedBy } = planPurchase(
      crop,
      input.budget,
      input.availablePlots,
    );
    if (seeds === 0) continue;

    const profit = calcProfit({
      cropId: crop.id,
      plantDay: input.plantDay,
      seasonLength: input.seasonLength,
      plants: plots,
      tillerBonus: input.tillerBonus,
      artisanBonus: input.artisanBonus,
      processing: input.processing,
    });

    const candidate: SeedBudgetResult = {
      cropId: crop.id,
      cropName: crop.nameRu,
      seedsToBuy: seeds,
      plotsUsed: plots,
      budgetSpent: spent,
      budgetLeft: input.budget - spent,
      profit,
      limitedBy,
      reason:
        input.cropId === "auto"
          ? `Лучшая чистая прибыль среди ${filtered.length || candidates.length} культур сезона.`
          : "Параметры для выбранной культуры.",
    };

    if (!best || candidate.profit.netProfit > best.profit.netProfit) {
      best = candidate;
    }
  }

  return best;
}
