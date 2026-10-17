import type { FertilizerId } from "@/types/farm";

export interface Fertilizer {
  id: FertilizerId;
  nameRu: string;
  qualityLevel: 0 | 1 | 2 | 3;
  speedBonus: number;
  growthBonus?: number;
  /** Покупная цена. Для непокупных видов — стоимость ингредиентов на одну клетку. */
  cost: number;
  price?: number;
  source: string;
}

/** Stardew Valley 1.6: Fertilizer, Pierre's stock and crafting ingredient sale values. */
export const FERTILIZERS: Fertilizer[] = [
  {
    id: "none",
    nameRu: "Без удобрения",
    qualityLevel: 0,
    speedBonus: 0,
    cost: 0,
    source: "",
  },
  {
    id: "basic",
    nameRu: "Обычное удобрение",
    qualityLevel: 1,
    speedBonus: 0,
    cost: 100,
    source: "Пьер · 100g",
  },
  {
    id: "quality",
    nameRu: "Качественное удобрение",
    qualityLevel: 2,
    speedBonus: 0,
    cost: 150,
    source: "Пьер · 150g · со 2-го года",
  },
  {
    id: "deluxe",
    nameRu: "Удобрение делюкс",
    qualityLevel: 3,
    speedBonus: 0,
    cost: 216,
    source: "Крафт · ингредиенты 216g/шт.",
  },
  {
    id: "speedGro",
    nameRu: "Speed-Gro",
    qualityLevel: 0,
    speedBonus: 0.1,
    cost: 100,
    source: "Пьер · 100g · с 15 весны",
  },
  {
    id: "deluxeSpeedGro",
    nameRu: "Deluxe Speed-Gro",
    qualityLevel: 0,
    speedBonus: 0.25,
    cost: 150,
    source: "Пьер · 150g · со 2-го года; Оазис · 80g по четвергам",
  },
  {
    id: "hyperSpeedGro",
    nameRu: "Hyper Speed-Gro",
    qualityLevel: 0,
    speedBonus: 0.33,
    cost: 376,
    source: "Крафт · ингредиенты 376g/шт.",
  },
];

for (const fertilizer of FERTILIZERS) {
  fertilizer.price = fertilizer.cost;
  fertilizer.growthBonus = fertilizer.speedBonus;
}

export const FERTILIZER_LABELS = Object.fromEntries(
  FERTILIZERS.map((item) => [item.id, item.nameRu]),
) as Record<FertilizerId, string>;

export function getFertilizer(id: FertilizerId = "none"): Fertilizer {
  return (
    FERTILIZERS.find((fertilizer) => fertilizer.id === id) ?? FERTILIZERS[0]
  );
}
