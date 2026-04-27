/** Урожаи и активный период.
 *
 *  Формулы из ТЗ:
 *
 *    Доступные дни после первого созревания
 *      = Оставшиеся дни сезона − Дни до созревания
 *
 *    Если культура одноразовая:
 *      Сборов = 1, если хватает дней; иначе 0.
 *
 *    Если культура многоразовая:
 *      Сборов = 1 + floor(Доступные дни после первого созревания / Дни регенерации)
 *
 *    Дни роста = Дни до созревания + (Сборов − 1) × Дни регенерации
 */

import type { Crop } from "@/types/crop";

/** Сколько дней доступно для культуры от дня посадки до конца сезона.
 *
 *  Многосезонные культуры (sezons.length > 1) расширяют период до
 *  суммарной длины своих сезонов. Для теплицы (any) — 112 дней.
 */
export function activeDaysAvailable(
  crop: Crop,
  plantDay: number,
  seasonLength: number,
): number {
  if (crop.seasons.includes("any")) {
    return 4 * seasonLength - (plantDay - 1);
  }
  const span = crop.seasons.length * seasonLength;
  // День посадки ≥ 1; «−1» — мы посадили в начале указанного дня.
  return Math.max(0, span - (plantDay - 1));
}

export function computeHarvests(
  crop: Crop,
  plantDay: number,
  seasonLength: number,
): { harvests: number; growthDaysTotal: number; remainingDays: number } {
  const available = activeDaysAvailable(crop, plantDay, seasonLength);

  if (available < crop.growthDays) {
    return { harvests: 0, growthDaysTotal: 0, remainingDays: available };
  }

  // Без регенерации — ровно один сбор.
  if (crop.regrowthDays === null) {
    return {
      harvests: 1,
      growthDaysTotal: crop.growthDays,
      remainingDays: available,
    };
  }

  const afterFirst = available - crop.growthDays;
  const harvests = 1 + Math.floor(afterFirst / crop.regrowthDays);
  const growthDaysTotal = crop.growthDays + (harvests - 1) * crop.regrowthDays;
  return { harvests, growthDaysTotal, remainingDays: available };
}
