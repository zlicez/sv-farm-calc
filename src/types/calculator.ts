/** Входы и выходы калькуляторов — отделены от UI, чтобы их можно было
 *  переиспользовать в любых клиентах (CLI, тесты, будущий API). */

import type { ProcessingType, Season } from "./crop";
import type {
  FarmFactors,
  IncomeReceipt,
  MachineUsage,
  ProcessingBatch,
  QualityDistribution,
} from "./farm";

export interface ProfitInputs extends FarmFactors {
  cropId: string;
  /** Цена выбранного магазина, если она отличается от каталога. */
  seedPriceOverride?: number;
  /** День посадки в сезоне (1..28). */
  plantDay: number;
  /** Длина сезона в днях (по умолчанию 28). */
  seasonLength: number;
  /** Сезон посадки; без значения используется первый сезон культуры. */
  season?: Season;
  /** Теплица: любые культуры, горизонт по умолчанию 112 дней. */
  greenhouse?: boolean;
  /** Полная длина окна расчёта, включая день посадки. */
  horizonDays?: number;
  /** Количество посаженных клеток (растений). */
  plants: number;
  /** Бонус «Земледелец» (+10% к цене подходящего урожая). */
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
  /** Средняя выручка за сбор с одной клетки, включая остатки партий переработки. */
  revenuePerHarvest: number;
  /** Совокупная выручка за сезон при заданном числе клеток. */
  revenueTotal: number;
  /** Совокупные затраты на все семена, включая повторные посадки. */
  seedCostTotal: number;
  fertilizerCostTotal: number;
  /** Общая стоимость семян и удобрения. */
  costTotal: number;
  growthDaysAdjusted: number;
  /** Доли качества во всём урожае, включая обычные дополнительные плоды. */
  qualityDistribution: QualityDistribution;
  receipts: IncomeReceipt[];
  processingBatches: ProcessingBatch[];
  machineUsage: Record<"preservesJar" | "keg", MachineUsage>;
  /** Чистая прибыль. */
  netProfit: number;
  /** Прибыль на единицу площади (1 клетка). */
  profitPerPlant: number;
  /** Прибыль за игровой день от посадки до последнего дохода, включая переработку. */
  profitPerDay: number;
  /** Маржа в процентах (если выручка нулевая, возвращаем 0). */
  marginPercent: number;
  /** ROI в процентах (если затраты нулевые, возвращаем Infinity для UI-обработки). */
  roiPercent: number;
  /** День покрытия всех затрат на семена; полный запас оплачивается заранее. */
  breakEvenDay: number | null;
  /** День первого дохода. null, если культура не успевает вырасти. */
  firstIncomeDay: number | null;
  /** Ночей роста до последнего сбора, включая повторные посадки или регенерацию. */
  totalGrowthDays: number;
  /** Доступные ночи роста до конца подходящих сезонов или выбранного горизонта. */
  remainingDays: number;
  /** Дни сборов от начала выбранного сезона; >28 обозначает следующий сезон. */
  harvestDays: number[];
  /** Количество покупок семян на клетку, включая повторные посадки. */
  seedPurchases: number;
  /** Ожидаемое количество урожая с учётом дополнительных плодов. */
  totalHarvestedUnits: number;
  /** Количество готовых продуктов; кофе считается партиями по 5 зёрен. */
  processedUnits: number;
  /** Непереработанный урожай, проданный напрямую, включая остатки партий. */
  rawUnitsSold: number;
  /** Фактически выбранный канал; неподдерживаемый канал заменяется прямой продажей. */
  effectiveProcessing: ProcessingType;
  /** День последнего дохода; переработка может закончиться после сезона. */
  lastIncomeDay: number | null;
  /** Время от посадки до последнего дохода, включая переработку. */
  cashFlowDays: number;
  /** Прибыль за день и клетку. */
  profitPerDayPerPlot: number;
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
  /** id лучшего по выручке с единицы сырья (без учёта времени). */
  bestByAbsolute: ProcessingType;
}

export interface ProcessingOption {
  type: ProcessingType;
  productName: string;
  pricePerUnit: number;
  /** Время переработки в игровых днях. raw = 0. */
  processingDays: number;
  /** Дополнительная прибыль за готовый продукт относительно продажи его сырья. */
  profitPerUnit: number;
  /** Количество единиц сырья на готовый продукт. */
  inputQuantity: number;
  /** Стоимость сырья на партию с учётом Земледельца. */
  rawInputValue: number;
  /** Прибыль на одну машину за день (учитывает время переработки). */
  profitPerDayPerMachine: number;
}

export interface SeedBudgetInputs extends FarmFactors {
  budget: number;
  season: Season;
  plantDay: number;
  seasonLength: number;
  greenhouse?: boolean;
  horizonDays?: number;
  /** Максимальный доступный год; по умолчанию учитываются оба года. */
  year?: number;
  oasisUnlocked?: boolean;
  jojaUnlocked?: boolean;
  pierreAlwaysOpen?: boolean;
  calendarSeason?: Exclude<Season, "any">;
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
  /** Все семена, включая повторные посадки, заранее оплаченные из бюджета. */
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
