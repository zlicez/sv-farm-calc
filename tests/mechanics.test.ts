import { describe, expect, it } from "vitest";
import { CROPS, findCrop } from "../src/data/crops";
import { calcProfit } from "../src/lib/formulas/cropProfit";
import { adjustedGrowthDays } from "../src/lib/formulas/growth";
import {
  cropQualityProbabilities,
  harvestQualityLots,
} from "../src/lib/formulas/quality";
import { rawUnitPrice } from "../src/lib/formulas/pricing";
import { simulateProcessing } from "../src/lib/formulas/machineSchedule";
import { calcSeedBudget } from "../src/lib/formulas/seedBudget";
import type { ProfitInputs } from "../src/types/calculator";
import type { HarvestLot } from "../src/types/farm";

const profit = (overrides: Partial<ProfitInputs> = {}) =>
  calcProfit({
    cropId: "parsnip",
    plantDay: 1,
    seasonLength: 28,
    season: "spring",
    plants: 1,
    tillerBonus: false,
    artisanBonus: false,
    processing: "raw",
    ...overrides,
  });
const process = (
  lots: HarvestLot[],
  overrides: Partial<Parameters<typeof simulateProcessing>[1]> = {},
) =>
  simulateProcessing(lots, {
    jars: 1,
    kegs: 0,
    tillerBonus: false,
    artisanBonus: false,
    deadlineDay: 28,
    strategy: "auto",
    ...overrides,
  });

describe("growth modifiers and fertilizer cost", () => {
  it("stores every crop growth phase and preserves the catalog total", () => {
    for (const crop of CROPS) {
      expect(
        crop.growthPhases?.reduce((sum, phase) => sum + phase, 0),
        crop.id,
      ).toBe(crop.growthDays);
    }
  });
  it("rounds days removed and stacks Agriculturist with Speed-Gro", () => {
    const starfruit = findCrop("starfruit")!;
    expect(adjustedGrowthDays(starfruit, "speedGro")).toBe(11);
    expect(adjustedGrowthDays(starfruit, "deluxeSpeedGro")).toBe(9);
    expect(adjustedGrowthDays(starfruit, "hyperSpeedGro")).toBe(8);
    expect(adjustedGrowthDays(starfruit, "hyperSpeedGro", true)).toBe(7);
    expect(adjustedGrowthDays(findCrop("parsnip")!, "hyperSpeedGro")).toBe(2);
  });
  it("preserves the first phase and accounts for skipped, negative-length later phases", () => {
    // With three passes, repeatedly removing days from a zero-length phase wastes reductions.
    const synthetic = {
      ...findCrop("parsnip")!,
      growthDays: 20,
      growthPhases: [1, 1, 1, 17],
    };
    expect(adjustedGrowthDays(synthetic, "hyperSpeedGro", true)).toBe(15);
    expect(adjustedGrowthDays(findCrop("carrot")!, "hyperSpeedGro", true)).toBe(
      1,
    );
  });
  it("accelerates initial maturity but preserves regrowth spacing", () => {
    const result = profit({
      cropId: "blueberry",
      season: "summer",
      fertilizer: "deluxeSpeedGro",
      fertilizerCost: 0,
    });
    expect(result.harvestDays).toEqual([10, 14, 18, 22, 26]);
    expect(result.growthDaysAdjusted).toBe(9);
  });
  it("reuses fertilizer across sowing cycles and surviving season changes", () => {
    const parsnip = profit({
      plants: 10,
      fertilizer: "basic",
      fertilizerCost: 4,
    });
    expect(parsnip.seedPurchases).toBe(6);
    expect(parsnip.fertilizerCostTotal).toBe(40);
    expect(parsnip.costTotal).toBe(parsnip.seedCostTotal + 40);
    expect(parsnip.netProfit).toBeCloseTo(
      parsnip.revenueTotal - parsnip.costTotal,
    );
    const corn = profit({
      cropId: "corn",
      season: "summer",
      fertilizer: "basic",
      fertilizerCost: 4,
    });
    expect(corn.harvestDays.at(-1)).toBeGreaterThan(28);
    expect(corn.fertilizerCostTotal).toBe(4);
  });
  it("includes fertilizer in affordability and payback", () => {
    const result = calcSeedBudget({
      budget: 250,
      season: "spring",
      plantDay: 1,
      seasonLength: 28,
      availablePlots: 10,
      cropId: "parsnip",
      tillerBonus: false,
      artisanBonus: false,
      processing: "raw",
      considerRegrowth: true,
      fertilizer: "basic",
      fertilizerCost: 10,
    })!;
    expect(result.plotsUsed).toBe(1);
    expect(result.budgetSpent).toBe(130);
    expect(result.profit.costTotal).toBe(result.budgetSpent);
  });
});

describe("harvest quality", () => {
  it("uses sequential quality rolls rather than independent percentages", () => {
    const result = cropQualityProbabilities(10);
    expect(result.gold).toBeCloseTo(0.21);
    expect(result.silver).toBeCloseTo(0.79 * 0.42);
    expect(result.normal).toBeCloseTo(0.79 * 0.58);
    expect(result.iridium).toBe(0);
  });
  it("makes deluxe silver the minimum and allows iridium", () => {
    const result = cropQualityProbabilities(10, "deluxe");
    expect(result.normal).toBe(0);
    expect(result.iridium).toBeCloseTo(0.405);
    expect(result.gold).toBeCloseTo(0.595 * 0.81);
    expect(
      Object.values(result).reduce((sum, chance) => sum + chance, 0),
    ).toBeCloseTo(1);
  });
  it("keeps the full iridium roll when food buffs make the gold score exceed one", () => {
    const result = cropQualityProbabilities(14, "deluxe");
    expect(result.iridium).toBeCloseTo(0.545);
    expect(result.gold).toBeCloseTo(0.455);
    expect(result.silver).toBeCloseTo(0);
    expect(result.normal).toBeCloseTo(0);
  });
  it("only rolls quality for one fruit and keeps extra yields normal", () => {
    const lots = harvestQualityLots(findCrop("blueberry")!, 14, 1, {
      farmingLevel: 10,
      fertilizer: "deluxe",
      qualityMode: "expected",
    });
    const normal = lots.find((lot) => lot.quality === "normal")!;
    expect(normal.units).toBeCloseTo(2 + 0.02 / 0.98);
    expect(
      lots
        .filter((lot) => lot.quality !== "normal")
        .reduce((sum, lot) => sum + lot.units, 0),
    ).toBeCloseTo(1);
  });
  it("treats fixed quality as an explicit scenario for the entire stock", () => {
    const lots = harvestQualityLots(findCrop("blueberry")!, 14, 1, {
      qualityMode: "gold",
    });
    expect(lots).toHaveLength(1);
    expect(lots[0].quality).toBe("gold");
    expect(lots[0].units).toBeCloseTo(3 + 0.02 / 0.98);
  });
  it("floors quality prices before applying Tiller", () => {
    expect(rawUnitPrice(findCrop("parsnip")!, true, "silver")).toBe(47);
    expect(rawUnitPrice(findCrop("parsnip")!, true, "gold")).toBe(57);
    expect(profit({ qualityMode: "silver" }).revenueTotal).toBe(6 * 43);
  });
  it("increases rice base quantity at farming level ten", () => {
    const crop = findCrop("unmilled_rice")!;
    expect(
      harvestQualityLots(crop, 9, 1, {
        farmingLevel: 10,
        qualityMode: "normal",
      })[0].units,
    ).toBeCloseTo(2 + 0.1 / 0.9);
  });
});

describe("shared finite machine pool", () => {
  it("sells all produce raw when the machine count is zero", () => {
    const result = profit({
      plants: 4,
      processing: "preservesJar",
      jars: 0,
      kegs: 0,
      qualityMode: "gold",
    });
    expect(result.processedUnits).toBe(0);
    expect(result.rawUnitsSold).toBe(24);
    expect(result.revenueTotal).toBe(24 * 52);
    expect(result.effectiveProcessing).toBe("raw");
  });
  it("dates the sale of stored harvests from the current planning day", () => {
    const result = process(
      [
        {
          cropId: "parsnip",
          sourceId: "actual-stock",
          day: 5,
          units: 4,
          quality: "silver",
        },
      ],
      { startDay: 10, jars: 0, kegs: 0, tillerBonus: true },
    );
    expect(result.receipts[0].day).toBe(10);
    expect(result.rawUnitsSold).toBe(4);
    expect(result.revenueTotal).toBe(4 * 47);
  });
  it("limits capacity by date and sells overflow raw", () => {
    const result = profit({
      plants: 4,
      processing: "preservesJar",
      jars: 1,
      horizonDays: 5,
      processingDeadline: 7,
    });
    expect(result.processedUnits).toBe(1);
    expect(result.rawUnitsSold).toBe(3);
    expect(result.revenueTotal).toBe(120 + 3 * 35);
    expect(result.processingBatches[0].readyDay).toBe(7);
    expect(result.machineUsage.preservesJar.used).toBe(1);
    expect(
      result.receipts.reduce((sum, receipt) => sum + receipt.revenue, 0),
    ).toBeCloseTo(result.revenueTotal);
  });
  it("does not count products finishing after the planning deadline", () => {
    expect(
      profit({ processing: "preservesJar", jars: 20, horizonDays: 5 })
        .processedUnits,
    ).toBe(0);
  });
  it("moves inaccessible overnight completions to the next morning", () => {
    const result = process(
      [{ cropId: "parsnip", day: 1, units: 1, quality: "normal" }],
      { jars: 0, kegs: 1, strategy: "keg", deadlineDay: 4 },
    );
    expect(result.processedUnits).toBe(0);
    const later = process(
      [{ cropId: "parsnip", day: 1, units: 1, quality: "normal" }],
      { jars: 0, kegs: 1, strategy: "keg", deadlineDay: 5 },
    );
    expect(later.batches[0].readyDay).toBe(5);
    expect(later.batches[0].readyMinute).toBe(0);
  });
  it("processes low-quality produce before high-quality produce", () => {
    const result = process(
      [
        { cropId: "blueberry", day: 1, units: 1, quality: "gold" },
        { cropId: "blueberry", day: 1, units: 1, quality: "normal" },
      ],
      { strategy: "preservesJar", deadlineDay: 3 },
    );
    expect(result.batches[0].quality).toBe("normal");
    expect(result.revenueTotal).toBe(150 + 75);
  });
  it("combines fractional expected grades without allocating one machine to every grade", () => {
    const lots = harvestQualityLots(findCrop("parsnip")!, 1, 1, {
      qualityMode: "expected",
      farmingLevel: 10,
    });
    const result = process(lots, { strategy: "preservesJar", deadlineDay: 3 });
    expect(result.processedUnits).toBeCloseTo(1);
    expect(result.rawUnitsSold).toBeCloseTo(0);
    expect(result.batches[0].machineCount).toBe(1);
    expect(result.batches[0].quality).toBe("mixed");
  });
  it("keeps coffee stacks separate by quality and merges the same quality across plots", () => {
    const mixed = process(
      [
        { cropId: "coffee_bean", day: 1, units: 3, quality: "normal" },
        { cropId: "coffee_bean", day: 1, units: 2, quality: "silver" },
      ],
      { jars: 0, kegs: 1 },
    );
    expect(mixed.processedUnits).toBe(0);
    const same = process(
      [
        {
          cropId: "coffee_bean",
          sourceId: "a",
          day: 1,
          units: 3,
          quality: "normal",
        },
        {
          cropId: "coffee_bean",
          sourceId: "b",
          day: 1,
          units: 2,
          quality: "normal",
        },
      ],
      { jars: 0, kegs: 1 },
    );
    expect(same.processedUnits).toBe(1);
    expect(same.processedInputUnits).toBe(5);
    expect(
      same.receipts.find((receipt) => receipt.sourceId === "a")?.revenue,
    ).toBe(90);
    expect(
      same.receipts.find((receipt) => receipt.sourceId === "b")?.revenue,
    ).toBe(60);
  });
  it("uses an idle higher-value channel when all stock fits it", () => {
    const lots: HarvestLot[] = [
      { cropId: "starfruit", day: 1, units: 1, quality: "normal" },
    ];
    expect(
      process(lots, { jars: 1, kegs: 1, deadlineDay: 7 }).batches[0].type,
    ).toBe("keg");
    expect(
      process(lots, { jars: 1, kegs: 1, deadlineDay: 5 }).batches[0].type,
    ).toBe("preservesJar");
  });
  it("waits for higher-value machines when they can finish all current stock before the deadline", () => {
    const lots: HarvestLot[] = [
      { cropId: "cauliflower", day: 10, units: 8, quality: "normal" },
      { cropId: "cauliflower", day: 10, units: 2, quality: "silver" },
      { cropId: "cauliflower", day: 10, units: 2, quality: "gold" },
    ];
    const result = process(lots, {
      startDay: 10,
      jars: 2,
      kegs: 1,
      deadlineDay: 37,
    });
    expect(result.revenueTotal).toBe(4800);
    expect(result.processedUnits).toBe(12);
    expect(result.batches.every((batch) => batch.type === "preservesJar")).toBe(
      true,
    );
    expect(result.batches.at(-1)?.readyDay).toBe(25);
  });
  it("uses both channels when future harvests compete for the preferred pool", () => {
    const sameCrop: HarvestLot[] = [
      { cropId: "cauliflower", day: 10, units: 12, quality: "normal" },
      { cropId: "cauliflower", day: 20, units: 12, quality: "normal" },
    ];
    const same = process(sameCrop, {
      startDay: 10,
      jars: 2,
      kegs: 1,
      deadlineDay: 37,
    });
    expect(same.batches.some((batch) => batch.type === "keg")).toBe(true);
    const competing: HarvestLot[] = [
      { cropId: "cauliflower", day: 10, units: 12, quality: "normal" },
      { cropId: "radish", day: 12, units: 40, quality: "normal" },
    ];
    const other = process(competing, {
      startDay: 10,
      jars: 2,
      kegs: 1,
      deadlineDay: 37,
    });
    expect(
      other.batches.some(
        (batch) => batch.cropId === "cauliflower" && batch.type === "keg",
      ),
    ).toBe(true);
    expect(other.processedInputUnits + other.rawUnitsSold).toBeCloseTo(52);
  });
  it("shares machines across crops and conserves all input quantities and revenue", () => {
    const lots: HarvestLot[] = [
      { cropId: "parsnip", day: 1, units: 20, quality: "normal" },
      { cropId: "blueberry", day: 1, units: 20, quality: "normal" },
    ];
    const result = process(lots, { jars: 1, deadlineDay: 3 });
    expect(result.batches[0].cropId).toBe("blueberry");
    expect(result.processedInputUnits + result.rawUnitsSold).toBeCloseTo(40);
    expect(
      Object.values(result.byCrop).reduce(
        (sum, crop) => sum + crop.revenueTotal,
        0,
      ),
    ).toBeCloseTo(result.revenueTotal);
  });
  it("aggregates parallel loads rather than generating a row for every machine", () => {
    const result = process(
      [{ cropId: "parsnip", day: 1, units: 10000, quality: "normal" }],
      { jars: 10000, deadlineDay: 3 },
    );
    expect(result.batches).toHaveLength(1);
    expect(result.batches[0].machineCount).toBe(10000);
    expect(result.processedUnits).toBe(10000);
    expect(result.machineUsage.preservesJar.used).toBe(10000);
  });
  it("reserves occupied machines until their existing batch is collected", () => {
    const lots: HarvestLot[] = [
      { cropId: "starfruit", day: 10, units: 2, quality: "normal" },
    ];
    const result = process(lots, {
      jars: 0,
      kegs: 2,
      busyKegs: 1,
      kegReadyInDays: 3,
      startDay: 10,
      deadlineDay: 19,
    });
    expect(result.batches.map((batch) => batch.startDay)).toEqual([10, 13]);
    expect(result.batches.map((batch) => batch.readyDay)).toEqual([16, 19]);
    expect(result.processedUnits).toBe(2);
    const blocked = process(lots, {
      jars: 0,
      kegs: 2,
      busyKegs: 2,
      kegReadyInDays: 20,
      startDay: 10,
      deadlineDay: 19,
    });
    expect(blocked.processedUnits).toBe(0);
    expect(blocked.rawUnitsSold).toBe(2);
  });
  it("preserves raw harvests that occur after a separately specified processing deadline", () => {
    const result = profit({
      processing: "preservesJar",
      jars: 1,
      processingDeadline: 7,
    });
    expect(result.processedUnits + result.rawUnitsSold).toBeCloseTo(
      result.totalHarvestedUnits,
    );
    expect(result.lastIncomeDay).toBe(25);
  });
  it("conserves a mixed farm forecast and never loads a busy machine twice", () => {
    const lots = CROPS.flatMap((crop) =>
      profit({
        cropId: crop.id,
        greenhouse: true,
        season: "any",
        plants: 12,
        horizonDays: 28,
        farmingLevel: 10,
        fertilizer: "deluxe",
        fertilizerCost: 0,
        qualityMode: "expected",
      }).harvestDays.flatMap((day) =>
        harvestQualityLots(
          crop,
          day,
          12,
          { farmingLevel: 10, fertilizer: "deluxe", qualityMode: "expected" },
          crop.id,
        ),
      ),
    );
    const result = process(lots, {
      jars: 5,
      kegs: 4,
      busyJars: 2,
      jarReadyInDays: 6,
      startDay: 1,
      deadlineDay: 28,
    });
    const total = lots.reduce((sum, lot) => sum + lot.units, 0);
    expect(result.processedInputUnits + result.rawUnitsSold).toBeCloseTo(
      total,
      6,
    );
    expect(
      result.receipts.reduce((sum, receipt) => sum + receipt.revenue, 0),
    ).toBeCloseTo(result.revenueTotal, 6);
    for (const type of ["preservesJar", "keg"] as const) {
      for (
        let index = 0;
        index < result.machineUsage[type].available;
        index += 1
      ) {
        const batches = result.batches.filter(
          (batch) =>
            batch.type === type &&
            batch.machineIndex <= index &&
            batch.machineIndex + batch.machineCount > index,
        );
        let previousReady = type === "preservesJar" && index < 2 ? 6 * 1600 : 0;
        for (const batch of batches) {
          const start = (batch.startDay - 1) * 1600 + batch.startMinute;
          expect(start).toBeGreaterThanOrEqual(previousReady);
          previousReady = (batch.readyDay - 1) * 1600 + batch.readyMinute;
          expect(batch.readyDay).toBeLessThanOrEqual(28);
        }
      }
    }
  });
});
