import { describe, expect, it } from "vitest";
import { DEFAULT_FARM } from "../src/app/FarmContext";
import type { FarmSettings, FarmState } from "../src/app/FarmContext";
import type { HarvestLot } from "../src/types/farm";
import { planFarm } from "../src/lib/formulas/farmPlanner";
import {
  addPlantingToState,
  applyPlanToState,
  collectPlantingToState,
  mergeHarvestStock,
  removePlantingToState,
  sellStockToState,
} from "../src/lib/formulas/farmState";

const state = (changes: Partial<FarmSettings> = {}): FarmState => ({
  farm: {
    ...DEFAULT_FARM,
    qualityMode: "normal",
    seedInventory: {},
    ...changes,
  },
  plans: [],
  plantings: [],
  harvestedLots: [],
});
const lot = (
  units = 5,
  quality: HarvestLot["quality"] = "normal",
  cropId = "parsnip",
): HarvestLot => ({ cropId, units, quality, day: 5 });

describe("farm plan transactions", () => {
  it("applies costs and reserved rotation seeds once and rejects a second dispatch", () => {
    const initial = state({ plots: 1, budget: 1000 });
    const plan = planFarm({ ...initial.farm, processing: "auto" });
    const applied = applyPlanToState(initial, plan, () => "applied");
    expect(applied).not.toBe(initial);
    expect(applied.farm.budget).toBeCloseTo(
      initial.farm.budget - plan.totals.cost,
    );
    expect(applied.plantings.reduce((sum, row) => sum + row.plots, 0)).toBe(
      plan.totals.plotsUsed,
    );
    for (const [index, row] of applied.plantings.entries())
      expect(row.prepaidSeeds).toBe(
        (plan.allocations[index].seedPurchases - 1) * row.plots,
      );
    expect(applyPlanToState(applied, plan, () => "second")).toBe(applied);
  });

  it("accepts a free owned-seed plan and checks the current seed inventory", () => {
    const initial = state({
      budget: 0,
      plots: 2,
      seedInventory: { carrot: 2 },
    });
    const plan = planFarm(initial.farm);
    expect(plan.totals.cost).toBe(0);
    const stale = {
      ...initial,
      farm: { ...initial.farm, seedInventory: { carrot: 1 } },
    };
    expect(applyPlanToState(stale, plan, () => "stale")).toBe(stale);
    const applied = applyPlanToState(initial, plan, () => "carrots");
    expect(applied.plantings).toHaveLength(1);
    expect(applied.farm.seedInventory.carrot).toBe(0);
    expect(applyPlanToState(applied, plan, () => "duplicate")).toBe(applied);
  });

  it("checks current money and occupied capacity when a recommendation becomes stale", () => {
    const initial = state({ plots: 5, budget: 1000 });
    const plan = planFarm(initial.farm);
    const broke = { ...initial, farm: { ...initial.farm, budget: 0 } };
    expect(applyPlanToState(broke, plan)).toBe(broke);
    const occupied: FarmState = {
      ...initial,
      plantings: [
        {
          id: "occupied",
          cropId: "parsnip",
          plots: 5,
          plantedDay: 1,
          season: "spring",
        },
      ],
    };
    expect(applyPlanToState(occupied, plan)).toBe(occupied);
    expect(
      addPlantingToState(occupied, {
        cropId: "parsnip",
        plots: 1,
        plantedDay: 1,
        season: "spring",
      }),
    ).toBe(occupied);
  });

  it("refunds a deferred reservation without creating purchased seeds", () => {
    const initial = state({
      plantDay: 12,
      plots: 5,
      budget: 500,
      seedInventory: { strawberry: 1 },
    });
    const generated = planFarm(initial.farm);
    const strawberry = [
      ...generated.allocations,
      ...generated.alternatives.flatMap((row) => row.allocations),
    ].find((row) => row.cropId === "strawberry")!;
    expect(strawberry).toBeDefined();
    const plan = {
      ...generated,
      allocations: [strawberry],
      totals: { ...generated.totals, cost: strawberry.cost },
    };
    const applied = applyPlanToState(initial, plan, () => "festival");
    expect(applied.plantings[0].pendingSow).toBe(true);
    const removed = removePlantingToState(applied, "festival");
    expect(removed.farm.budget).toBe(initial.farm.budget);
    expect(removed.farm.seedInventory.strawberry).toBe(1);
    expect(removed.plantings).toHaveLength(0);
  });

  it("returns unused prepaid seeds when an active rotation is removed", () => {
    const initial: FarmState = {
      ...state({ budget: 200 }),
      plantings: [
        {
          id: "active",
          cropId: "parsnip",
          plots: 2,
          plantedDay: 1,
          season: "spring",
          prepaidSeeds: 4,
          reservationCost: 120,
          ownedSeedsUsed: 2,
          pendingSow: false,
        },
      ],
    };
    const removed = removePlantingToState(initial, "active");
    expect(removed.farm.budget).toBe(200);
    expect(removed.farm.seedInventory.parsnip).toBe(4);
    expect(removePlantingToState(removed, "active")).toBe(removed);
  });
});

describe("harvest and inventory transactions", () => {
  it("does not duplicate inventory from an already completed or invalid harvest", () => {
    const initial: FarmState = {
      ...state({ plantDay: 5 }),
      plantings: [
        {
          id: "ready",
          cropId: "parsnip",
          plots: 5,
          plantedDay: 1,
          season: "spring",
        },
      ],
    };
    const collected = collectPlantingToState(initial, "ready", 5, 0, [lot()]);
    expect(
      collected.harvestedLots.reduce((sum, row) => sum + row.units, 0),
    ).toBe(5);
    expect(collected.plantings[0].status).toBe("harvested");
    expect(collectPlantingToState(collected, "ready", 5, 0, [lot()])).toBe(
      collected,
    );
    expect(collectPlantingToState(initial, "missing", 5, 0, [lot()])).toBe(
      initial,
    );
    expect(collectPlantingToState(initial, "ready", 3, 0, [lot()])).toBe(
      initial,
    );
    expect(collectPlantingToState(initial, "ready", 5, 0, [lot(0.5)])).toBe(
      initial,
    );
  });

  it("consumes reserved replant seeds and advances the harvest cursor atomically", () => {
    const initial: FarmState = {
      ...state({ plantDay: 5 }),
      plantings: [
        {
          id: "rotation",
          cropId: "parsnip",
          plots: 2,
          plantedDay: 1,
          season: "spring",
          harvestDays: [5, 9, 13],
          harvestIndex: 0,
          prepaidSeeds: 4,
        },
      ],
    };
    const first = collectPlantingToState(initial, "rotation", 5, 0, [lot(2)]);
    expect(first.plantings[0]).toEqual(
      expect.objectContaining({
        status: "growing",
        plantedDay: 5,
        harvestIndex: 1,
        prepaidSeeds: 2,
      }),
    );
    expect(collectPlantingToState(first, "rotation", 9, 0, [lot(2)])).toBe(
      first,
    );
    const second = collectPlantingToState(first, "rotation", 9, 1, [lot(2)]);
    expect(second.plantings[0]).toEqual(
      expect.objectContaining({
        status: "growing",
        plantedDay: 9,
        harvestIndex: 2,
        prepaidSeeds: 0,
      }),
    );
    const third = collectPlantingToState(second, "rotation", 13, 2, [lot(2)]);
    expect(third.plantings[0].status).toBe("harvested");
    expect(third.harvestedLots).toHaveLength(1);
    expect(third.harvestedLots[0].units).toBe(6);
  });

  it("keeps repeat crops growing and accepts the second regrowth harvest", () => {
    const initial: FarmState = {
      ...state({ plantDay: 11, plots: 2 }),
      plantings: [
        {
          id: "beans",
          cropId: "green_bean",
          plots: 2,
          plantedDay: 1,
          season: "spring",
        },
      ],
    };
    const first = collectPlantingToState(initial, "beans", 11, 0, [
      lot(2, "normal", "green_bean"),
    ]);
    expect(first.plantings[0].status).toBe("growing");
    const current = { ...first, farm: { ...first.farm, plantDay: 14 } };
    const next = planFarm(current.farm, current.plantings).actions.find(
      (action) => action.type === "harvest" && action.day === 14,
    )!;
    expect(next.harvestIndex).toBe(1);
    const second = collectPlantingToState(
      current,
      "beans",
      next.originDay!,
      next.harvestIndex,
      [lot(2, "normal", "green_bean")],
    );
    expect(second.harvestedLots[0].units).toBe(4);
    expect(second.plantings[0].harvestIndex).toBe(2);
  });

  it("merges actual grades without discarding stock at the per-record quantity limit", () => {
    const empty: HarvestLot[] = [];
    expect(mergeHarvestStock(empty, [lot(0.5)])).toBe(empty);
    const merged = mergeHarvestStock(
      [lot(900000)],
      [lot(200000), lot(3, "gold")],
    );
    expect(merged.reduce((sum, row) => sum + row.units, 0)).toBe(1100003);
    expect(merged.every((row) => row.units <= 1000000)).toBe(true);
    expect(
      merged
        .filter((row) => row.quality === "normal")
        .every((row) => row.sourceId === "stock:parsnip:normal"),
    ).toBe(true);
  });

  it("collects a greenhouse crop after twenty years and more than five hundred harvests", () => {
    const initial: FarmState = {
      ...state({
        season: "winter",
        calendarSeason: "winter",
        plantDay: 5,
        year: 20,
        budget: 0,
        plots: 2,
      }),
      plantings: [
        {
          id: "perennial",
          cropId: "green_bean",
          plots: 2,
          plantedDay: 1,
          season: "any",
          calendarSeason: "spring",
          year: 1,
          lastHarvestDay: 2213,
          harvestIndex: 735,
        },
      ],
    };
    const action = planFarm(initial.farm, initial.plantings).actions.find(
      (row) => row.type === "harvest" && row.day === 5,
    )!;
    expect(action.originDay).toBe(2217);
    const collected = collectPlantingToState(
      initial,
      "perennial",
      action.originDay!,
      action.harvestIndex,
      [lot(2, "normal", "green_bean")],
    );
    expect(collected).not.toBe(initial);
    expect(collected.plantings[0].harvestIndex).toBe(736);
    expect(collected.harvestedLots[0].units).toBe(2);
  });

  it("credits actual quality prices and sells only the selected crop", () => {
    const initial: FarmState = {
      ...state({ budget: 100 }),
      harvestedLots: [
        lot(1),
        lot(2, "silver"),
        lot(3, "gold"),
        lot(4, "iridium"),
        lot(2, "normal", "potato"),
      ],
    };
    const sold = sellStockToState(initial, "parsnip");
    expect(sold.farm.budget).toBe(100 + 35 + 2 * 43 + 3 * 52 + 4 * 70);
    expect(sold.harvestedLots).toEqual([lot(2, "normal", "potato")]);
    expect(sellStockToState(sold, "parsnip")).toBe(sold);
    const rich = { ...initial, farm: { ...initial.farm, budget: 99999999 } };
    expect(sellStockToState(rich, "parsnip").farm.budget).toBe(100000000);
  });
});
