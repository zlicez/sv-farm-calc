import { createContext, useContext, useRef, type ReactNode } from "react";
import { usePersistentState } from "@/lib/utils/storage";
import { createId } from "@/lib/utils/createId";
import { findCrop } from "@/data/crops";
import type { ProcessingType, Season } from "@/types/crop";
import type { FertilizerId, QualityMode, HarvestLot } from "@/types/farm";
import type { FarmPlanting, FarmPlan } from "@/types/planner";
import {
  addPlantingToState,
  applyPlanToState,
  collectPlantingToState,
  mergeHarvestStock,
  sellStockToState,
  removePlantingToState,
} from "@/lib/formulas/farmState";

export interface FarmSettings {
  season: Season;
  calendarSeason: Exclude<Season, "any">;
  plantDay: number;
  plots: number;
  calculatorPlots: number;
  budget: number;
  tillerBonus: boolean;
  artisanBonus: boolean;
  agriculturistBonus: boolean;
  cropId: string;
  processing: ProcessingType;
  spanSeasons: boolean;
  year: number;
  farmingLevel: number;
  fertilizer: FertilizerId;
  fertilizerCost: number;
  qualityMode: QualityMode;
  jars: number;
  kegs: number;
  busyJars: number;
  busyKegs: number;
  jarReadyInDays: number;
  kegReadyInDays: number;
  oasisUnlocked: boolean;
  jojaUnlocked: boolean;
  pierreAlwaysOpen: boolean;
  goal: "profit" | "lowMaintenance" | "fastCash";
  seedInventory: Record<string, number>;
}
export interface SavedPlan {
  id: string;
  name: string;
  createdAt: string;
  settings: FarmSettings;
}
export interface FarmState {
  farm: FarmSettings;
  plans: SavedPlan[];
  plantings: FarmPlanting[];
  harvestedLots: HarvestLot[];
}
export const DEFAULT_FARM: FarmSettings = {
  season: "spring",
  calendarSeason: "spring",
  plantDay: 1,
  plots: 24,
  calculatorPlots: 24,
  budget: 1000,
  tillerBonus: false,
  artisanBonus: false,
  agriculturistBonus: false,
  cropId: "parsnip",
  processing: "raw",
  spanSeasons: false,
  year: 1,
  farmingLevel: 0,
  fertilizer: "none",
  fertilizerCost: 0,
  qualityMode: "expected",
  jars: 0,
  kegs: 0,
  busyJars: 0,
  busyKegs: 0,
  jarReadyInDays: 0,
  kegReadyInDays: 0,
  oasisUnlocked: false,
  jojaUnlocked: false,
  pierreAlwaysOpen: false,
  goal: "profit",
  seedInventory: {},
};
const FERTILIZER_IDS = [
  "none",
  "basic",
  "quality",
  "deluxe",
  "speedGro",
  "deluxeSpeedGro",
  "hyperSpeedGro",
];
const isInteger = (value: number, minimum: number, maximum: number) =>
  Number.isInteger(value) && value >= minimum && value <= maximum;
export function isFarmSettings(value: unknown): value is FarmSettings {
  if (!value || typeof value !== "object") return false;
  const v = value as FarmSettings;
  return (
    ["spring", "summer", "fall", "winter", "any"].includes(v.season) &&
    ["spring", "summer", "fall", "winter"].includes(v.calendarSeason) &&
    isInteger(v.plantDay, 1, 28) &&
    isInteger(v.plots, 0, 10000) &&
    isInteger(v.calculatorPlots, 0, 10000) &&
    Number.isFinite(v.budget) &&
    v.budget >= 0 &&
    v.budget <= 100000000 &&
    typeof v.tillerBonus === "boolean" &&
    typeof v.artisanBonus === "boolean" &&
    typeof v.agriculturistBonus === "boolean" &&
    !!findCrop(v.cropId) &&
    ["raw", "preservesJar", "keg"].includes(v.processing) &&
    typeof v.spanSeasons === "boolean" &&
    isInteger(v.year, 1, 99) &&
    isInteger(v.farmingLevel, 0, 14) &&
    FERTILIZER_IDS.includes(v.fertilizer) &&
    Number.isFinite(v.fertilizerCost) &&
    v.fertilizerCost >= 0 &&
    v.fertilizerCost <= 1000000 &&
    ["expected", "normal", "silver", "gold", "iridium"].includes(
      v.qualityMode,
    ) &&
    isInteger(v.jars, 0, 1000) &&
    isInteger(v.kegs, 0, 1000) &&
    isInteger(v.busyJars, 0, v.jars) &&
    isInteger(v.busyKegs, 0, v.kegs) &&
    Number.isFinite(v.jarReadyInDays) &&
    v.jarReadyInDays >= 0 &&
    v.jarReadyInDays <= 112 &&
    Number.isFinite(v.kegReadyInDays) &&
    v.kegReadyInDays >= 0 &&
    v.kegReadyInDays <= 112 &&
    typeof v.oasisUnlocked === "boolean" &&
    typeof v.jojaUnlocked === "boolean" &&
    typeof v.pierreAlwaysOpen === "boolean" &&
    ["profit", "lowMaintenance", "fastCash"].includes(v.goal) &&
    !!v.seedInventory &&
    typeof v.seedInventory === "object" &&
    !Array.isArray(v.seedInventory) &&
    Object.entries(v.seedInventory).every(
      ([id, count]) => !!findCrop(id) && isInteger(count, 0, 1000000),
    )
  );
}
export function normalizeFarmSettings(value: unknown): FarmSettings {
  if (!value || typeof value !== "object")
    return { ...DEFAULT_FARM, seedInventory: {} };
  const next = { ...DEFAULT_FARM, ...value };
  if (!("calculatorPlots" in value)) next.calculatorPlots = next.plots;
  if (!("farmingLevel" in value))
    next.farmingLevel =
      next.artisanBonus || next.agriculturistBonus
        ? 10
        : next.tillerBonus
          ? 5
          : 0;
  if (next.season !== "any") next.calendarSeason = next.season;
  return isFarmSettings(next) ? next : { ...DEFAULT_FARM, seedInventory: {} };
}
export function changeFarmSettings(
  farm: FarmSettings,
  changes: Partial<FarmSettings>,
): FarmSettings {
  const next = { ...farm, ...changes };
  if (changes.artisanBonus || changes.agriculturistBonus) {
    next.tillerBonus = true;
    next.farmingLevel = Math.max(10, next.farmingLevel);
    if (changes.artisanBonus) next.agriculturistBonus = false;
    else next.artisanBonus = false;
  }
  if (changes.tillerBonus) next.farmingLevel = Math.max(5, next.farmingLevel);
  if (changes.tillerBonus === false) {
    next.artisanBonus = false;
    next.agriculturistBonus = false;
  }
  if (changes.farmingLevel !== undefined && next.farmingLevel < 10) {
    next.artisanBonus = false;
    next.agriculturistBonus = false;
  }
  if (changes.farmingLevel !== undefined && next.farmingLevel < 5)
    next.tillerBonus = false;
  if (changes.season && changes.season !== "any")
    next.calendarSeason = changes.season;
  const seasons = ["spring", "summer", "fall", "winter"];
  const date = (settings: FarmSettings) =>
    (settings.year - 1) * 112 +
    seasons.indexOf(settings.calendarSeason) * 28 +
    settings.plantDay;
  const elapsed = Math.max(0, date(next) - date(farm));
  if (elapsed > 0) {
    if (changes.jarReadyInDays === undefined)
      next.jarReadyInDays = Math.max(0, farm.jarReadyInDays - elapsed);
    if (changes.kegReadyInDays === undefined)
      next.kegReadyInDays = Math.max(0, farm.kegReadyInDays - elapsed);
    if (changes.busyJars === undefined && next.jarReadyInDays === 0)
      next.busyJars = 0;
    if (changes.busyKegs === undefined && next.kegReadyInDays === 0)
      next.busyKegs = 0;
  }
  next.busyJars = Math.min(next.busyJars, next.jars);
  next.busyKegs = Math.min(next.busyKegs, next.kegs);
  return isFarmSettings(next) ? next : farm;
}
function isHarvestLot(value: unknown): value is HarvestLot {
  if (!value || typeof value !== "object") return false;
  const v = value as HarvestLot;
  return (
    !!findCrop(v.cropId) &&
    ["normal", "silver", "gold", "iridium"].includes(v.quality) &&
    isInteger(v.units, 1, 1000000) &&
    isInteger(v.day, 1, 12000) &&
    (v.sourceId === undefined || typeof v.sourceId === "string")
  );
}
function isPlanting(value: unknown): value is FarmPlanting {
  if (!value || typeof value !== "object") return false;
  const v = value as FarmPlanting;
  return (
    typeof v.id === "string" &&
    !!findCrop(v.cropId) &&
    isInteger(v.plots, 1, 10000) &&
    isInteger(v.plantedDay, 1, 12000) &&
    ["spring", "summer", "fall", "winter", "any"].includes(v.season) &&
    [undefined, "growing", "harvested", "cleared"].includes(v.status) &&
    (v.lastHarvestDay === undefined || isInteger(v.lastHarvestDay, 1, 12000)) &&
    (v.prepaidSeeds === undefined || isInteger(v.prepaidSeeds, 0, 1000000)) &&
    (v.harvestDays === undefined ||
      (Array.isArray(v.harvestDays) &&
        v.harvestDays.length <= 500 &&
        v.harvestDays.every((day) => isInteger(day, 1, 12000)))) &&
    (v.fertilizer === undefined || FERTILIZER_IDS.includes(v.fertilizer)) &&
    (v.year === undefined || isInteger(v.year, 1, 99)) &&
    (v.calendarSeason === undefined ||
      ["spring", "summer", "fall", "winter"].includes(v.calendarSeason)) &&
    (v.harvestIndex === undefined || isInteger(v.harvestIndex, 0, 12000)) &&
    (v.pendingSow === undefined || typeof v.pendingSow === "boolean") &&
    (v.purchaseDay === undefined || isInteger(v.purchaseDay, 1, 12000)) &&
    (v.farmingLevel === undefined || isInteger(v.farmingLevel, 0, 14)) &&
    (v.agriculturistBonus === undefined ||
      typeof v.agriculturistBonus === "boolean") &&
    (v.qualityMode === undefined ||
      ["expected", "normal", "silver", "gold", "iridium"].includes(
        v.qualityMode,
      )) &&
    (v.seedsToBuy === undefined || isInteger(v.seedsToBuy, 0, 1000000)) &&
    (v.reservationCost === undefined ||
      (Number.isFinite(v.reservationCost) &&
        v.reservationCost >= 0 &&
        v.reservationCost <= 100000000)) &&
    (v.ownedSeedsUsed === undefined ||
      isInteger(v.ownedSeedsUsed, 0, 1000000)) &&
    (v.purchasedSeeds === undefined || isInteger(v.purchasedSeeds, 0, 1000000))
  );
}
function isFarmState(value: unknown): value is FarmState {
  if (!value || typeof value !== "object") return false;
  const v = value as FarmState;
  return (
    isFarmSettings(v.farm) &&
    Array.isArray(v.plans) &&
    v.plans.length <= 50 &&
    v.plans.every(
      (p) =>
        p &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        typeof p.createdAt === "string" &&
        isFarmSettings(p.settings),
    ) &&
    Array.isArray(v.plantings) &&
    v.plantings.length <= 200 &&
    v.plantings.every(isPlanting) &&
    Array.isArray(v.harvestedLots) &&
    v.harvestedLots.length <= 2000 &&
    v.harvestedLots.every(isHarvestLot)
  );
}
function migrateState(value: unknown): unknown {
  const readLegacy = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    } catch {
      return null;
    }
  };
  const previous: Record<string, unknown> =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {
          farm: readLegacy("stardew-farm:settings:v1"),
          plans: readLegacy("stardew-farm:plans:v1"),
        };
  return {
    farm: normalizeFarmSettings(previous.farm),
    plantings: Array.isArray(previous.plantings)
      ? previous.plantings.filter(isPlanting).slice(0, 200)
      : [],
    harvestedLots: Array.isArray(previous.harvestedLots)
      ? previous.harvestedLots.filter(isHarvestLot).slice(0, 2000)
      : [],
    plans: Array.isArray(previous.plans)
      ? previous.plans
          .filter(
            (p) => p && typeof p.id === "string" && typeof p.name === "string",
          )
          .slice(0, 50)
          .map((p) => ({
            ...p,
            createdAt: p.createdAt ?? new Date().toISOString(),
            settings: normalizeFarmSettings(p.settings),
          }))
      : [],
  };
}
interface FarmContextValue {
  farm: FarmSettings;
  updateFarm: (changes: Partial<FarmSettings>) => void;
  plans: SavedPlan[];
  savePlan: (name: string) => void;
  removePlan: (id: string) => void;
  plantings: FarmPlanting[];
  addPlanting: (planting: Omit<FarmPlanting, "id">) => boolean;
  removePlanting: (id: string) => void;
  collectPlanting: (
    id: string,
    originDay: number,
    harvestIndex?: number,
    lots?: HarvestLot[],
  ) => void;
  completeSow: (id: string, originDay: number) => void;
  harvestedLots: HarvestLot[];
  addStockLot: (lot: HarvestLot) => void;
  sellStock: (cropId: string) => void;
  applyPlan: (plan: FarmPlan) => boolean;
}
const FarmContext = createContext<FarmContextValue | null>(null);
export function FarmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = usePersistentState<FarmState>(
    "stardew-farm:manager:v2",
    { farm: DEFAULT_FARM, plans: [], plantings: [], harvestedLots: [] },
    isFarmState,
    migrateState,
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const commit = (update: (current: FarmState) => FarmState): boolean => {
    const current = stateRef.current;
    const next = update(current);
    if (next === current || !isFarmState(next)) return false;
    stateRef.current = next;
    setState(next);
    return true;
  };
  const { farm, plans, plantings, harvestedLots } = state;
  const updateFarm = (changes: Partial<FarmSettings>) =>
    commit((current) => {
      const next = changeFarmSettings(current.farm, changes);
      return next === current.farm ? current : { ...current, farm: next };
    });
  const savePlan = (name: string) =>
    commit((current) => ({
      ...current,
      plans: [
        {
          id: createId(),
          name: name.trim().slice(0, 80) || "План фермы",
          createdAt: new Date().toISOString(),
          settings: {
            ...current.farm,
            seedInventory: { ...current.farm.seedInventory },
          },
        },
        ...current.plans,
      ].slice(0, 50),
    }));
  const addPlanting = (input: Omit<FarmPlanting, "id">) =>
    commit((current) => addPlantingToState(current, input));
  const collectPlanting = (
    id: string,
    originDay: number,
    harvestIndex?: number,
    lots: HarvestLot[] = [],
  ) =>
    commit((current) =>
      collectPlantingToState(current, id, originDay, harvestIndex, lots),
    );
  const completeSow = (id: string, originDay: number) =>
    commit((current) => ({
      ...current,
      plantings: current.plantings.map((p) => {
        if (p.id !== id || !p.pendingSow) return p;
        const shift = Math.max(0, originDay - p.plantedDay);
        return {
          ...p,
          pendingSow: false,
          plantedDay: originDay,
          harvestDays: p.harvestDays?.map((day) => day + shift),
        };
      }),
    }));
  const applyPlan = (plan: FarmPlan) =>
    commit((current) => applyPlanToState(current, plan));
  return (
    <FarmContext.Provider
      value={{
        farm,
        updateFarm,
        plans,
        savePlan,
        removePlan: (id) =>
          commit((current) => ({
            ...current,
            plans: current.plans.filter((p) => p.id !== id),
          })),
        plantings,
        addPlanting,
        removePlanting: (id) =>
          commit((current) => removePlantingToState(current, id)),
        collectPlanting,
        completeSow,
        applyPlan,
        harvestedLots,
        addStockLot: (lot) => {
          if (isHarvestLot(lot))
            commit((current) => ({
              ...current,
              harvestedLots: mergeHarvestStock(current.harvestedLots, [lot]),
            }));
        },
        sellStock: (cropId) =>
          commit((current) => sellStockToState(current, cropId)),
      }}
    >
      {children}
    </FarmContext.Provider>
  );
}
export function useFarm() {
  const context = useContext(FarmContext);
  if (!context) throw new Error("useFarm requires FarmProvider");
  return context;
}
export const SEASON_LABELS: Record<Season, string> = {
  spring: "Весна",
  summer: "Лето",
  fall: "Осень",
  winter: "Зима",
  any: "Теплица",
};
export function nextFarmDay(farm: FarmSettings): Partial<FarmSettings> {
  const machines = {
    jarReadyInDays: Math.max(0, farm.jarReadyInDays - 1),
    kegReadyInDays: Math.max(0, farm.kegReadyInDays - 1),
    busyJars: farm.jarReadyInDays <= 1 ? 0 : farm.busyJars,
    busyKegs: farm.kegReadyInDays <= 1 ? 0 : farm.busyKegs,
  };
  if (farm.plantDay < 28) return { plantDay: farm.plantDay + 1, ...machines };
  const seasons: Exclude<Season, "any">[] = [
    "spring",
    "summer",
    "fall",
    "winter",
  ];
  const current = farm.season === "any" ? farm.calendarSeason : farm.season;
  const next = seasons[(seasons.indexOf(current) + 1) % 4];
  return {
    plantDay: 1,
    season: farm.season === "any" ? "any" : next,
    calendarSeason: next,
    year: current === "winter" ? Math.min(99, farm.year + 1) : farm.year,
    ...machines,
  };
}
export function numericInput(value: string, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.floor(Number(value) || 0)));
}
