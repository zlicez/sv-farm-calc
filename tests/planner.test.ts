import { describe, expect, it } from "vitest";
import { availableSeedOffer, planFarm } from "../src/lib/formulas/farmPlanner";
import type { FarmPlannerSettings, FarmPlanting } from "../src/types/planner";
import { findCrop } from "../src/data/crops";

const settings = (
  changes: Partial<FarmPlannerSettings> = {},
): FarmPlannerSettings => ({
  season: "spring",
  plantDay: 1,
  plots: 24,
  budget: 1000,
  year: 1,
  farmingLevel: 0,
  fertilizer: "none",
  fertilizerCost: 0,
  qualityMode: "normal",
  tillerBonus: false,
  artisanBonus: false,
  agriculturistBonus: false,
  jars: 0,
  kegs: 0,
  processing: "auto",
  goal: "profit",
  oasisUnlocked: false,
  jojaUnlocked: false,
  pierreAlwaysOpen: false,
  seedInventory: {},
  ...changes,
});

describe("farm seed access", () => {
  it("uses actual merchant prices and stock", () => {
    expect(
      availableSeedOffer("sunflower", settings({ season: "summer" }))?.price,
    ).toBe(200);
    expect(
      availableSeedOffer(
        "sunflower",
        settings({ season: "summer", jojaUnlocked: true }),
      )?.price,
    ).toBe(125);
    expect(availableSeedOffer("rhubarb", settings())).toBeNull();
    expect(
      availableSeedOffer("rhubarb", settings({ oasisUnlocked: true }))
        ?.merchant,
    ).toBe("Оазис");
    expect(availableSeedOffer("carrot", settings())).toBeNull();
    expect(
      availableSeedOffer("sweet_gem_berry", settings({ season: "fall" })),
    ).toBeNull();
    expect(availableSeedOffer("garlic", settings())).toBeNull();
    expect(availableSeedOffer("garlic", settings({ year: 2 }))?.price).toBe(40);
  });

  it("honors closures, Joja alternatives and the Egg Festival every year", () => {
    expect(availableSeedOffer("parsnip", settings({ plantDay: 3 }))).toBeNull();
    expect(
      availableSeedOffer(
        "parsnip",
        settings({ plantDay: 3, jojaUnlocked: true }),
      )?.price,
    ).toBe(25);
    expect(
      availableSeedOffer(
        "parsnip",
        settings({ plantDay: 3, pierreAlwaysOpen: true }),
      )?.price,
    ).toBe(20);
    expect(
      availableSeedOffer(
        "parsnip",
        settings({ plantDay: 13, jojaUnlocked: true }),
      ),
    ).toBeNull();
    expect(
      availableSeedOffer("strawberry", settings({ plantDay: 1, year: 2 })),
    ).toBeNull();
    expect(
      availableSeedOffer("strawberry", settings({ plantDay: 13 }))?.merchant,
    ).toBe("Фестиваль яиц");
    expect(
      availableSeedOffer("strawberry", settings({ plantDay: 14 })),
    ).toBeNull();
    expect(
      availableSeedOffer(
        "rhubarb",
        settings({ plantDay: 15, oasisUnlocked: true }),
      ),
    ).toBeNull();
    expect(
      availableSeedOffer("wheat", settings({ season: "summer", plantDay: 28 }))
        ?.merchant,
    ).toBe("Пьер");
    expect(
      availableSeedOffer(
        "corn",
        settings({ season: "summer", plantDay: 3, jojaUnlocked: true }),
      ),
    ).toBeNull();
    expect(
      availableSeedOffer(
        "corn",
        settings({ season: "fall", plantDay: 3, jojaUnlocked: true }),
      )?.merchant,
    ).toBe("Джоджа");
  });

  it("uses the real calendar to buy greenhouse seeds", () => {
    expect(
      availableSeedOffer(
        "melon",
        settings({ season: "any", calendarSeason: "spring" }),
      ),
    ).toBeNull();
    expect(
      availableSeedOffer(
        "melon",
        settings({ season: "any", calendarSeason: "summer" }),
      )?.price,
    ).toBe(80);
    expect(
      availableSeedOffer(
        "starfruit",
        settings({
          season: "any",
          calendarSeason: "winter",
          oasisUnlocked: true,
        }),
      )?.price,
    ).toBe(400);
    const winter = planFarm(
      settings({
        season: "any",
        calendarSeason: "winter",
        oasisUnlocked: true,
        plots: 10,
        budget: 32000,
        kegs: 10,
      }),
    );
    expect(winter.allocations.some((row) => row.cropId === "starfruit")).toBe(
      true,
    );
  });
});

describe("farm allocation", () => {
  it("can plant a finite owned seed stock without requiring unlimited repeat seeds", () => {
    const plan = planFarm(
      settings({ budget: 0, plots: 10, seedInventory: { carrot: 2 } }),
    );
    expect(plan.allocations).toHaveLength(1);
    const row = plan.allocations[0];
    expect(row.cropId).toBe("carrot");
    expect(row.plots).toBe(2);
    expect(row.ownedSeedsUsed).toBe(2);
    expect(row.seedPurchases).toBe(1);
    expect(row.harvestDays).toHaveLength(1);
    expect(row.seedsToBuy).toBe(0);
    expect(plan.totals.cost).toBe(0);
    expect(plan.totals.netProfit).toBeGreaterThan(0);
  });

  it("reserves fertilizer and all recommended sowing cycles within available money", () => {
    const farm = settings({
      budget: 1000,
      fertilizer: "basic",
      fertilizerCost: 20,
    });
    const plan = planFarm(farm);
    expect(plan.totals.cost).toBeLessThanOrEqual(farm.budget);
    expect(plan.totals.plotsUsed).toBeLessThanOrEqual(farm.plots);
    for (const row of plan.allocations) {
      expect(row.ownedSeedsUsed + row.seedsToBuy).toBe(
        row.seedPurchases * row.plots,
      );
      expect(row.cost).toBeCloseTo(row.seedCost + row.fertilizerCost);
      expect(row.fertilizerCost).toBeGreaterThanOrEqual(20 * row.plots);
      if (findCrop(row.cropId)?.regrowthDays === null)
        expect(row.harvestDays).toHaveLength(row.seedPurchases);
    }
    expect(plan.totals.cost).toBeCloseTo(
      plan.allocations.reduce((sum, row) => sum + row.cost, 0),
    );
    expect(plan.totals.budgetLeft + plan.totals.cost).toBeCloseTo(farm.budget);
    const purchased = plan.actions.filter(
      (action) => action.type === "purchase",
    );
    expect(
      purchased.reduce((sum, action) => sum + (action.cost ?? 0), 0),
    ).toBeCloseTo(plan.allocations.reduce((sum, row) => sum + row.seedCost, 0));
  });

  it("does not invent seeds or recommend crops without a harvest", () => {
    const plan = planFarm(
      settings({
        season: "winter",
        plantDay: 26,
        budget: 100000,
        seedInventory: { powdermelon: 3 },
      }),
    );
    expect(plan.allocations).toHaveLength(0);
    expect(plan.totals.cost).toBe(0);
    expect(plan.totals.sparePlots).toBe(24);
    expect(plan.warnings).toHaveLength(1);
    expect(planFarm(settings({ budget: 0 })).allocations).toHaveLength(0);
  });

  it("never buys locked desert seeds or inaccessible festival seeds", () => {
    for (const farm of [
      settings({ season: "summer", budget: 100000 }),
      settings({ year: 2, plantDay: 14, budget: 100000 }),
    ]) {
      const plan = planFarm(farm);
      for (const row of [
        ...plan.allocations,
        ...plan.alternatives.flatMap((alternative) => alternative.allocations),
      ]) {
        expect([
          "rhubarb",
          "starfruit",
          "beet",
          "sweet_gem_berry",
          "ancient_fruit",
          "coffee_bean",
        ]).not.toContain(row.cropId);
        if (row.cropId === "strawberry") expect(row.purchaseDay).toBe(13);
      }
    }
  });

  it("keeps recommendations and financial totals consistent with the shared machine queue", () => {
    const plan = planFarm(
      settings({
        season: "summer",
        budget: 10000,
        plots: 40,
        jars: 2,
        kegs: 1,
        artisanBonus: true,
      }),
    );
    expect(plan.processing.machineUsage.preservesJar.used).toBeLessThanOrEqual(
      2,
    );
    expect(plan.processing.machineUsage.keg.used).toBeLessThanOrEqual(1);
    expect(plan.totals.processedUnits).toBe(plan.processing.processedUnits);
    expect(
      plan.allocations.reduce((sum, row) => sum + row.revenue, 0),
    ).toBeCloseTo(plan.totals.revenue);
    expect(
      plan.allocations.reduce((sum, row) => sum + row.netProfit, 0),
    ).toBeCloseTo(plan.totals.netProfit);
    expect(plan.totals.netProfit).toBeCloseTo(
      plan.totals.revenue - plan.totals.cost,
    );
    expect(
      plan.actions.every(
        (action) => action.day >= 1 && action.day <= plan.endDay,
      ),
    ).toBe(true);
    expect(
      plan.processing.batches.every((batch) => batch.readyDay <= plan.endDay),
    ).toBe(true);
  });

  it("handles the maximum farm area and greenhouse horizon with finite shared machines", () => {
    const plan = planFarm(
      settings({
        season: "any",
        calendarSeason: "summer",
        horizonDays: 112,
        plots: 10000,
        budget: 1000000,
        jars: 1000,
        kegs: 1000,
        seedInventory: { ancient_fruit: 100, coffee_bean: 100 },
        farmingLevel: 10,
        qualityMode: "expected",
      }),
    );
    expect(plan.totals.plotsUsed).toBeLessThanOrEqual(10000);
    expect(plan.totals.cost).toBeLessThanOrEqual(1000000);
    expect(Number.isFinite(plan.totals.netProfit)).toBe(true);
    expect(plan.processing.machineUsage.preservesJar.used).toBeLessThanOrEqual(
      1000,
    );
    expect(plan.processing.machineUsage.keg.used).toBeLessThanOrEqual(1000);
    expect(plan.timeline.every((action) => action.day <= plan.endDay)).toBe(
      true,
    );
  });
});

describe("existing farm beds", () => {
  it("keeps occupied beds out of new allocations and offers today's harvest", () => {
    const planting: FarmPlanting = {
      id: "bed",
      cropId: "parsnip",
      plots: 5,
      plantedDay: 1,
      season: "spring",
    };
    const plan = planFarm(settings({ plantDay: 5, plots: 8, budget: 1000 }), [
      planting,
    ]);
    expect(plan.totals.occupiedPlots).toBe(5);
    expect(plan.totals.freePlots).toBe(3);
    expect(plan.totals.plotsUsed).toBeLessThanOrEqual(3);
    expect(plan.actions).toContainEqual(
      expect.objectContaining({
        type: "harvest",
        plantingId: "bed",
        day: 5,
        quantity: 5,
      }),
    );
    const cleared = planFarm(settings({ plots: 8 }), [
      { ...planting, status: "harvested" },
    ]);
    expect(cleared.totals.freePlots).toBe(8);
  });

  it("does not replay a completed regrowth harvest", () => {
    const plan = planFarm(settings({ plantDay: 12, plots: 5, budget: 0 }), [
      {
        id: "beans",
        cropId: "green_bean",
        plots: 5,
        plantedDay: 1,
        season: "spring",
        lastHarvestDay: 11,
      },
    ]);
    const harvests = plan.actions.filter((action) => action.type === "harvest");
    expect(harvests[0].day).toBe(14);
    expect(harvests.every((action) => action.day > 11)).toBe(true);
  });

  it("preserves the sowing cursor when a planned harvest is collected late", () => {
    const row: FarmPlanting = {
      id: "rotation",
      cropId: "parsnip",
      plots: 2,
      plantedDay: 1,
      season: "spring",
      harvestDays: [5, 9, 13],
      prepaidSeeds: 4,
      harvestIndex: 0,
    };
    const late = planFarm(settings({ plantDay: 10, plots: 2, budget: 0 }), [
      row,
    ]);
    expect(
      late.actions
        .filter((action) => action.type === "harvest")
        .map((action) => action.day),
    ).toEqual([10, 14, 18]);
    const afterCollection = planFarm(
      settings({ plantDay: 10, plots: 2, budget: 0 }),
      [
        {
          ...row,
          plantedDay: 10,
          lastHarvestDay: 10,
          harvestIndex: 1,
          prepaidSeeds: 2,
        },
      ],
    );
    const harvests = afterCollection.actions.filter(
      (action) => action.type === "harvest",
    );
    expect(harvests.map((action) => action.day)).toEqual([14, 18]);
    expect(harvests[0].harvestIndex).toBe(1);
  });

  it("converts dates across seasons and leaves dead crops occupied until cleared", () => {
    const corn = planFarm(
      settings({ season: "fall", plantDay: 1, plots: 1, budget: 0 }),
      [
        {
          id: "corn",
          cropId: "corn",
          plots: 1,
          plantedDay: 1,
          season: "summer",
          lastHarvestDay: 27,
        },
      ],
    );
    expect(
      corn.actions.filter((action) => action.type === "harvest")[0],
    ).toEqual(expect.objectContaining({ day: 3, originDay: 31 }));
    const dead = planFarm(settings({ season: "summer", plots: 1 }), [
      {
        id: "dead",
        cropId: "parsnip",
        plots: 1,
        plantedDay: 1,
        season: "spring",
      },
    ]);
    expect(dead.totals.freePlots).toBe(0);
    expect(dead.allocations).toHaveLength(0);
    expect(dead.actions).toContainEqual(
      expect.objectContaining({ type: "clear", plantingId: "dead" }),
    );
  });

  it("shares machines between standing crops and recommendations", () => {
    const planted: FarmPlanting[] = [
      {
        id: "standing",
        cropId: "blueberry",
        plots: 10,
        plantedDay: 1,
        season: "summer",
      },
    ];
    const plan = planFarm(
      settings({ season: "summer", plots: 20, jars: 1, kegs: 1, budget: 5000 }),
      planted,
    );
    expect(plan.totals.occupiedPlots).toBe(10);
    expect(plan.processing.machineUsage.preservesJar.used).toBeLessThanOrEqual(
      1,
    );
    expect(plan.processing.machineUsage.keg.used).toBeLessThanOrEqual(1);
    expect(
      plan.processing.receipts.some(
        (receipt) => receipt.sourceId === "standing",
      ),
    ).toBe(true);
    expect(plan.totals.revenue).toBeGreaterThan(
      plan.allocations.reduce((sum, row) => sum + row.revenue, 0),
    );
    expect(plan.totals.netProfit).toBeCloseTo(
      plan.totals.revenue - plan.totals.cost,
    );
  });

  it("preserves harvested inventory when collection removes a standing harvest", () => {
    const farm = settings({ plantDay: 5, budget: 0, plots: 5, jars: 1 });
    const planting: FarmPlanting = {
      id: "ready",
      cropId: "parsnip",
      plots: 5,
      plantedDay: 1,
      season: "spring",
    };
    const before = planFarm(farm, [planting]);
    const after = planFarm(
      farm,
      [{ ...planting, status: "harvested", lastHarvestDay: 5 }],
      [
        {
          cropId: "parsnip",
          quality: "normal",
          day: 5,
          units: 5,
          sourceId: "ready",
        },
      ],
    );
    expect(after.totals.revenue).toBeCloseTo(before.totals.revenue);
    expect(after.processing.processedUnits).toBe(
      before.processing.processedUnits,
    );
    expect(after.actions.some((action) => action.type === "harvest")).toBe(
      false,
    );
    expect(after.actions).toContainEqual(
      expect.objectContaining({ type: "load", day: 5, cropId: "parsnip" }),
    );
    const nextSeason = planFarm(
      settings({ season: "summer", plantDay: 1, budget: 0, plots: 0, jars: 1 }),
      [],
      [
        {
          cropId: "parsnip",
          quality: "normal",
          day: 28,
          units: 5,
          sourceId: "ready",
        },
      ],
    );
    expect(
      nextSeason.actions.some(
        (action) => action.type === "load" && action.day === 1,
      ),
    ).toBe(true);
  });

  it("uses current farming skill at harvest while preserving applied fertilizer", () => {
    const row: FarmPlanting = {
      id: "skill",
      cropId: "parsnip",
      plots: 5,
      plantedDay: 1,
      season: "spring",
      farmingLevel: 0,
      qualityMode: "normal",
      fertilizer: "basic",
    };
    const low = planFarm(
      settings({
        plantDay: 5,
        plots: 5,
        budget: 0,
        farmingLevel: 0,
        qualityMode: "expected",
      }),
      [row],
    );
    const high = planFarm(
      settings({
        plantDay: 5,
        plots: 5,
        budget: 0,
        farmingLevel: 10,
        qualityMode: "expected",
      }),
      [row],
    );
    expect(high.totals.revenue).toBeGreaterThan(low.totals.revenue);
  });

  it("preserves deferred purchase and sowing actions after applying a plan", () => {
    const row: FarmPlanting = {
      id: "festival",
      cropId: "strawberry",
      plots: 5,
      plantedDay: 13,
      season: "spring",
      pendingSow: true,
      purchaseDay: 13,
      seedsToBuy: 5,
      merchant: "Фестиваль яиц",
      harvestDays: [21, 25],
      harvestIndex: 0,
    };
    const initial = planFarm(settings({ plantDay: 1, plots: 5, budget: 0 }), [
      row,
    ]);
    expect(initial.actions).toContainEqual(
      expect.objectContaining({ type: "purchase", day: 13, quantity: 5 }),
    );
    expect(initial.actions).toContainEqual(
      expect.objectContaining({ type: "sow", day: 13, plantingId: "festival" }),
    );
    const delayed = planFarm(settings({ plantDay: 15, plots: 5, budget: 0 }), [
      row,
    ]);
    expect(
      delayed.actions
        .filter((action) => action.type === "harvest")
        .map((action) => action.day),
    ).toEqual([23, 27]);
    expect(delayed.actions).toContainEqual(
      expect.objectContaining({
        type: "sow",
        day: 15,
        originDay: 15,
        plantingId: "festival",
      }),
    );
  });

  it("waits for currently occupied machines before loading stored crops", () => {
    const farm = settings({
      plantDay: 10,
      plots: 0,
      budget: 0,
      jars: 1,
      busyJars: 1,
      jarReadyInDays: 4,
    });
    const plan = planFarm(
      farm,
      [],
      [
        {
          cropId: "parsnip",
          quality: "normal",
          units: 5,
          day: 9,
          sourceId: "stock",
        },
      ],
    );
    const loading = plan.actions.filter((action) => action.type === "load");
    expect(loading.length).toBeGreaterThan(0);
    expect(loading.every((action) => action.day >= 14)).toBe(true);
    expect(plan.processing.machineUsage.preservesJar.used).toBe(1);
  });

  it("keeps each existing bed's outdoor or greenhouse location when the dashboard mode changes", () => {
    const greenhouse: FarmPlanting = {
      id: "greenhouse",
      cropId: "parsnip",
      plots: 2,
      plantedDay: 1,
      season: "any",
      calendarSeason: "winter",
    };
    const outdoor: FarmPlanting = {
      id: "outdoor",
      cropId: "parsnip",
      plots: 2,
      plantedDay: 1,
      season: "fall",
    };
    const outsideView = planFarm(
      settings({ season: "winter", plantDay: 5, plots: 4, budget: 0 }),
      [greenhouse, outdoor],
    );
    expect(outsideView.actions).toContainEqual(
      expect.objectContaining({
        type: "harvest",
        plantingId: "greenhouse",
        day: 5,
      }),
    );
    expect(outsideView.actions).toContainEqual(
      expect.objectContaining({ type: "clear", plantingId: "outdoor" }),
    );
    const greenhouseView = planFarm(
      settings({
        season: "any",
        calendarSeason: "winter",
        plantDay: 5,
        plots: 4,
        budget: 0,
      }),
      [greenhouse, outdoor],
    );
    expect(greenhouseView.actions).toContainEqual(
      expect.objectContaining({ type: "clear", plantingId: "outdoor" }),
    );
    expect(
      greenhouseView.actions.some(
        (action) =>
          action.type === "harvest" && action.plantingId === "outdoor",
      ),
    ).toBe(false);
  });

  it("uses actual years for greenhouse crops surviving the winter calendar rollover", () => {
    const row: FarmPlanting = {
      id: "winter",
      cropId: "parsnip",
      plots: 2,
      plantedDay: 27,
      season: "any",
      calendarSeason: "winter",
      year: 2,
    };
    const plan = planFarm(
      settings({ season: "spring", plantDay: 1, year: 3, plots: 2, budget: 0 }),
      [row],
    );
    expect(plan.actions).toContainEqual(
      expect.objectContaining({
        type: "harvest",
        plantingId: "winter",
        day: 3,
        originDay: 31,
      }),
    );
  });

  it("does not apply a newly selected growth profession to an existing planting snapshot", () => {
    const row: FarmPlanting = {
      id: "legacy",
      cropId: "parsnip",
      plots: 2,
      plantedDay: 1,
      season: "spring",
    };
    const plan = planFarm(
      settings({ plantDay: 4, plots: 2, budget: 0, agriculturistBonus: true }),
      [row],
    );
    expect(plan.actions.find((action) => action.type === "harvest")?.day).toBe(
      5,
    );
  });

  it("does not revive outdoor crops when a later year returns to a growing season", () => {
    const beans: FarmPlanting = {
      id: "old-beans",
      cropId: "green_bean",
      plots: 2,
      plantedDay: 1,
      season: "spring",
      year: 1,
    };
    const spring = planFarm(
      settings({ plantDay: 1, year: 2, plots: 2, budget: 0 }),
      [beans],
    );
    expect(spring.actions).toContainEqual(
      expect.objectContaining({ type: "clear", plantingId: "old-beans" }),
    );
    expect(spring.actions.some((action) => action.type === "harvest")).toBe(
      false,
    );
    const corn: FarmPlanting = {
      id: "old-corn",
      cropId: "corn",
      plots: 2,
      plantedDay: 1,
      season: "fall",
      year: 1,
    };
    const summer = planFarm(
      settings({ season: "summer", plantDay: 1, year: 2, plots: 2, budget: 0 }),
      [corn],
    );
    expect(summer.actions).toContainEqual(
      expect.objectContaining({ type: "clear", plantingId: "old-corn" }),
    );
    expect(summer.actions.some((action) => action.type === "harvest")).toBe(
      false,
    );
    const greenhouse = planFarm(
      settings({ plantDay: 1, year: 2, plots: 2, budget: 0 }),
      [{ ...beans, season: "any", calendarSeason: "spring" }],
    );
    expect(greenhouse.actions.some((action) => action.type === "clear")).toBe(
      false,
    );
    expect(greenhouse.actions.some((action) => action.type === "harvest")).toBe(
      true,
    );
  });
});
