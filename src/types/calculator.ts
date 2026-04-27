/** Входы и выходы калькуляторов — отделены от UI, чтобы их можно было
 *  переиспользовать в любых клиентах (CLI, тесты, будущий API). */

import type { ProcessingType, Season } from "./crop";

export interface ProfitInputs {
  cropId: string;
  /** День посадки в сезоне (1..28). */
  plantDay: number;
  /** Длина сезона в днях (по умолчанию 28). */
  seasonLength: number;
  /** Количество посаженных клеток (растений). */
  plants: number;
  /** Бонус «Земледелец» (+10% к цене продажи овощей). */
  tillerBonus: boolean;
  /** Учитывать переработку. */
  processing: ProcessingType;
  /** Бонус «Ремесленник» (+40% к ремесленным товарам — банки/бочки). */
  artisanBonus: boolean;
}

export interface ProfitBreakdown {
  cropId: string;
  /** Сколько раз будет собран урожай при заданном дне посадки. */
  harvests: number;
  /** Полезная цена продажи 1 единицы урожая (с учётом множителей). */
  unitSellPrice: number;
  /** Эффективный «доход за один сбор» = unit × fruitsPerHarvest × extraChanceMultiplier. */
  revenuePerHarvest: number;
  /** Совокупная выручка за сезон при заданном числе клеток. */
  revenueTotal: number;
  /** Совокупные затраты на семена. */
  seedCostTotal: number;
  /** Чистая прибыль. */
  netProfit: number;
  /** Прибыль на единицу площади (1 клетка). */
  profitPerPlant: number;
  /** Прибыль за один игровой день активного жизненного цикла. */
  profitPerDay: number;
  /** Маржа в процентах (если выручка нулевая, возвращаем 0). */
  marginPercent: number;
  /** ROI в процентах (если затраты нулевые, возвращаем Infinity для UI-обработки). */
  roiPercent: number;
  /** День окупаемости (день сезона, когда чистый кэш-флоу >= 0). null если не окупается. */
  breakEvenDay: number | null;
  /** День первого дохода. null, если культура не успевает вырасти. */
  firstIncomeDay: number | null;
  /** Дней роста всего (созревание + регенерация × (n−1)). */
  totalGrowthDays: number;
  /** Сколько дней сезона ещё доступно. */
  remainingDays: number;
  /** Подсказки/предупреждения для UI. */
  warnings: string[];
}

export interface ProcessingComparison {
  cropId: string;
  /** Базовая продажа без переработки. */
  raw: ProcessingOption;
  /** Банка для консервирования (если доступна). */
  preservesJar: ProcessingOption | null;
  /** Бочка (если доступна). */
  keg: ProcessingOption | null;
  /** id лучшего по profitPerDayPerMachine. */
  bestByProfitPerDay: ProcessingType;
  /** id лучшего по абсолютной цене (без учёта времени). */
  bestByAbsolute: ProcessingType;
}

export interface ProcessingOption {
  type: ProcessingType;
  productName: string;
  pricePerUnit: number;
  /** Время переработки в игровых днях. raw = 0. */
  processingDays: number;
  /** Прибыль за единицу — выручка с учётом всех множителей минус нет (без затрат). */
  profitPerUnit: number;
  /** Прибыль на одну машину за день (учитывает время переработки). */
  profitPerDayPerMachine: number;
}

export interface SeedBudgetInputs {
  budget: number;
  season: Season;
  plantDay: number;
  seasonLength: number;
  /** Доступная площадь (количество клеток). */
  availablePlots: number;
  /** Конкретная культура или "auto" — выбрать лучшую. */
  cropId: string | "auto";
  tillerBonus: boolean;
  artisanBonus: boolean;
  processing: ProcessingType;
  considerRegrowth: boolean;
}

export interface SeedBudgetResult {
  cropId: string;
  cropName: string;
  seedsToBuy: number;
  plotsUsed: number;
  budgetSpent: number;
  budgetLeft: number;
  /** Полный расчёт прибыли при найденных параметрах. */
  profit: ProfitBreakdown;
  /** Краткое объяснение, почему этот вариант. */
  reason: string;
  /** Что стало узким местом: бюджет, площадь или ни то, ни другое. */
  limitedBy: "budget" | "plots" | "none";
}
