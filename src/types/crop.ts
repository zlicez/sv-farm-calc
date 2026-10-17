/** Доменные типы — общий словарь между data, formulas и UI. */

export type Season = "spring" | "summer" | "fall" | "winter" | "any";

export type ProcessingType = "raw" | "preservesJar" | "keg";

export interface PreservesJarRule {
  available: boolean;
  /** Количество единиц урожая для одного готового продукта. Обычно 1. */
  inputQuantity?: number;
  /** Применяется ли бонус ремесленника. По умолчанию true. */
  artisanEligible?: boolean;
  productName?: string;
  /** Время переработки в минутах работы машины (1600 минут за полные сутки). */
  processingMinutes?: number;
  /** Цена готового продукта в g. Для базовой формулы вики:
   *  Pickles = 2 × baseSellPrice + 50, Jam = 2 × baseSellPrice + 50. */
  priceFormula?: "2x+50" | "fixed";
  fixedPrice?: number;
}

export interface KegRule {
  available: boolean;
  /** Кофе требует 5 зёрен; остальные продукты обычно требуют 1. */
  inputQuantity?: number;
  /** Кофе не получает бонус ремесленника. По умолчанию true. */
  artisanEligible?: boolean;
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
  /** Источник семян: магазин, ограниченный запас или поиск/крафт. */
  seedAvailability?: "shop" | "limited" | "found";
  /** Базовая цена продажи 1 плода обычного качества (g). */
  sellPriceBase: number;
  /** Дни до первого урожая. */
  growthDays: number;
  /** Ночи в стадиях роста до созревания; нужны для точного Speed-Gro. */
  growthPhases?: number[];
  /** Дни между повторными урожаями. null = одноразовая культура. */
  regrowthDays: number | null;
  /** Базовый урожай за сбор (черника 3, кофе 4, средний рис 1.5). */
  fruitsPerHarvest: number;
  /** Вероятность повторяемого дополнительного плода. Средняя добавка = p/(1−p). */
  extraYieldChance: number;
  /** Можно ли получить с помощью артефакт-точек / уникальных событий. */
  obtainHint?: string;
  /** Год появления в магазине (1 — сразу, 2 — со 2-го года). */
  yearAvailable?: 1 | 2;
  /** Тип растения для эстетики и ограничений переработки. */
  productType:
    "fruit" | "vegetable" | "flower" | "forage" | "grain" | "seed" | "other";
  /** Исключения для профессии Земледелец: кофе и сладкие самоцветы. */
  tillerEligible?: boolean;
  /** Где купить семена. */
  seedSource?: string;
  /** Произвольная заметка для справочника. */
  notes?: string;
  /** Правила переработки (см. data/processing.ts для общих правил). */
  processing: {
    preservesJar: PreservesJarRule;
    keg: KegRule;
  };
  /** Устаревшее поле данных. Интерфейс использует оригинальный спрайт по id культуры. */
  icon: string;
}
