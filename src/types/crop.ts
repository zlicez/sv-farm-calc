/** Доменные типы — общий словарь между data, formulas и UI. */

export type Season = "spring" | "summer" | "fall" | "winter" | "any";

export type ProcessingType = "raw" | "preservesJar" | "keg";

export interface PreservesJarRule {
  available: boolean;
  productName?: string;
  /** Время переработки в игровых минутах (1 день = 1440 минут). */
  processingMinutes?: number;
  /** Цена готового продукта в g. Для базовой формулы вики:
   *  Pickles = 2 × baseSellPrice + 50, Jam = 2 × baseSellPrice + 50. */
  priceFormula?: "2x+50" | "fixed";
  fixedPrice?: number;
}

export interface KegRule {
  available: boolean;
  productName?: string;
  processingMinutes?: number;
  /** Wine = 3× base, Juice = 2.25× base, Pale Ale/Beer = fixed. */
  priceFormula?: "3x" | "2.25x" | "fixed";
  fixedPrice?: number;
}

export interface Crop {
  id: string;
  nameRu: string;
  nameEn: string;
  /** Список сезонов, в которых культура растёт. Например, кукуруза — лето+осень. */
  seasons: Season[];
  /** Цена покупки 1 семени (g). 0 = семена недоступны в магазине / получаются иначе. */
  seedPrice: number;
  /** Базовая цена продажи 1 плода обычного качества (g). */
  sellPriceBase: number;
  /** Дни до первого урожая. */
  growthDays: number;
  /** Дни между повторными урожаями. null = одноразовая культура. */
  regrowthDays: number | null;
  /** Сколько плодов даёт одна сборка (черника = 3, клюква = 2, кофе = 4). */
  fruitsPerHarvest: number;
  /** Шанс дополнительного плода при сборе (картофель ≈ 0.2). */
  extraYieldChance: number;
  /** Можно ли получить с помощью артефакт-точек / уникальных событий. */
  obtainHint?: string;
  /** Год появления в магазине (1 — сразу, 2 — со 2-го года). */
  yearAvailable?: 1 | 2;
  /** Тип растения для эстетики и ограничений переработки. */
  productType: "fruit" | "vegetable" | "flower" | "forage" | "grain";
  /** Где купить семена. */
  seedSource?: string;
  /** Произвольная заметка для справочника. */
  notes?: string;
  /** Правила переработки (см. data/processing.ts для общих правил). */
  processing: {
    preservesJar: PreservesJarRule;
    keg: KegRule;
  };
  /** Иконка emoji — простой и легальный аналог пиксельного спрайта. */
  icon: string;
}
