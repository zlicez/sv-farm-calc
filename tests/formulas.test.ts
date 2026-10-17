import { describe, expect, it } from "vitest";
import { CROPS, findCrop } from "@/data/crops";
import type { ProfitInputs, SeedBudgetInputs } from "@/types/calculator";
import { calcProfit, effectiveUnitPrice } from "@/lib/formulas/cropProfit";
import { activeDaysAvailable, computeHarvests } from "@/lib/formulas/harvests";
import { expectedYieldPerHarvest } from "@/lib/formulas/pricing";
import {
  compareProcessing,
  processingCollectionOffsetDays,
  processingDays,
  processingInputQuantity,
} from "@/lib/formulas/processingProfit";
import { calcSeedBudget } from "@/lib/formulas/seedBudget";

function profit(overrides: Partial<ProfitInputs> = {}) {
  return calcProfit({
    cropId: "parsnip",
    season: "spring",
    plantDay: 1,
    seasonLength: 28,
    plants: 1,
    tillerBonus: false,
    artisanBonus: false,
    processing: "raw",
    ...overrides,
  });
}
function budget(overrides: Partial<SeedBudgetInputs> = {}) {
  return calcSeedBudget({
    cropId: "parsnip",
    season: "spring",
    plantDay: 1,
    seasonLength: 28,
    budget: 250,
    availablePlots: 10,
    tillerBonus: false,
    artisanBonus: false,
    processing: "raw",
    considerRegrowth: true,
    ...overrides,
  });
}

// Harvest dates and purchase counts catch boundary bugs that alter whole season plans.
describe("calendar and repeat planting", () => {
  it("counts growth nights rather than the planting day", () => {
    expect(profit({ plantDay: 24 }).harvestDays).toEqual([28]);
    expect(profit({ plantDay: 25 }).harvests).toBe(0);
    expect(profit({ plantDay: 25 }).netProfit).toBe(-20);
    expect(profit({ plantDay: 28 }).harvests).toBe(0);
  });

  it("replants one-time crops and charges seeds for every planting", () => {
    const result = profit();
    expect(result.harvestDays).toEqual([5, 9, 13, 17, 21, 25]);
    expect(result.seedPurchases).toBe(6);
    expect(result.seedCostTotal).toBe(120);
    expect(result.revenueTotal).toBe(210);
    expect(result.netProfit).toBe(90);
    expect(result.breakEvenDay).toBe(17);
    expect(result.profitPerDay).toBe(90 / 24);
  });

  it("charges regrowing crops once", () => {
    const result = profit({ cropId: "green_bean" });
    expect(result.harvestDays).toEqual([11, 14, 17, 20, 23, 26]);
    expect(result.seedPurchases).toBe(1);
    expect(result.seedCostTotal).toBe(60);
  });

  it("uses only the remaining contiguous growing seasons", () => {
    const corn = findCrop("corn")!;
    expect(computeHarvests(corn, 1, 28, { season: "summer" }).harvests).toBe(
      11,
    );
    expect(computeHarvests(corn, 1, 28, { season: "fall" }).harvests).toBe(4);
    expect(activeDaysAvailable(corn, 1, 28, { season: "spring" })).toBe(0);
    expect(profit({ cropId: "ancient_fruit", season: "fall" }).harvests).toBe(
      0,
    );
  });

  it("limits mid-season corn to the current season when its remaining window is explicit", () => {
    const currentSeason = profit({
      cropId: "corn",
      season: "summer",
      plantDay: 14,
      horizonDays: 15,
    });
    const continuingSeasons = profit({
      cropId: "corn",
      season: "summer",
      plantDay: 14,
    });
    expect(currentSeason.harvestDays).toEqual([28]);
    expect(currentSeason.remainingDays).toBe(14);
    expect(continuingSeasons.harvestDays).toEqual([
      28, 32, 36, 40, 44, 48, 52, 56,
    ]);
  });

  it("keeps greenhouse crops out of outdoor calculations", () => {
    expect(
      profit({ cropId: "ancient_fruit_gh", season: "summer" }).harvests,
    ).toBe(0);
    expect(
      profit({ cropId: "ancient_fruit", season: "any", greenhouse: true })
        .harvests,
    ).toBe(12);
    expect(
      profit({
        cropId: "parsnip",
        season: "any",
        greenhouse: true,
        horizonDays: 112,
      }).harvests,
    ).toBe(27);
  });

  it("accepts a shorter window and rejects invalid numeric inputs", () => {
    expect(profit({ horizonDays: 5 }).harvestDays).toEqual([5]);
    expect(profit({ horizonDays: 4 }).harvests).toBe(0);
    for (const overrides of [
      { plants: 0 },
      { plants: 1.5 },
      { plants: NaN },
      { plantDay: 0 },
      { plantDay: 29 },
    ]) {
      expect(profit(overrides).netProfit).toBe(0);
      expect(profit(overrides).warnings.length).toBeGreaterThan(0);
    }
  });
});

describe("prices, random yield and processing", () => {
  it("rounds each sale price down before multiplying by crop count", () => {
    expect(profit({ tillerBonus: true }).unitSellPrice).toBe(38);
    expect(effectiveUnitPrice(35, "vegetable", true, "raw", false)).toBe(38);
    expect(
      compareProcessing("unmilled_rice", false, true)?.keg?.pricePerUnit,
    ).toBe(93);
    expect(compareProcessing("parsnip", false, true)?.keg?.pricePerUnit).toBe(
      109,
    );
  });

  it("applies repeating extra-yield probabilities to every sales channel", () => {
    expect(expectedYieldPerHarvest(findCrop("potato")!)).toBe(1.25);
    expect(expectedYieldPerHarvest(findCrop("blueberry")!)).toBeCloseTo(
      3 + 0.02 / 0.98,
    );
    expect(expectedYieldPerHarvest(findCrop("cranberries")!)).toBeCloseTo(
      2 + 0.1 / 0.9,
    );
    expect(
      profit({ cropId: "potato", processing: "preservesJar", horizonDays: 7 })
        .revenueTotal,
    ).toBe(262.5);
  });

  it("keeps coffee and sweet gem berry profession exceptions", () => {
    expect(
      profit({ cropId: "coffee_bean", tillerBonus: true }).unitSellPrice,
    ).toBe(15);
    expect(
      profit({ cropId: "sweet_gem_berry", season: "fall", tillerBonus: true })
        .unitSellPrice,
    ).toBe(3000);
    expect(
      compareProcessing("coffee_bean", true, true)?.keg?.pricePerUnit,
    ).toBe(150);
  });

  it("processes complete coffee batches and sells leftover beans", () => {
    const singleHarvest = profit({
      cropId: "coffee_bean",
      processing: "keg",
      horizonDays: 11,
    });
    expect(singleHarvest.processedUnits).toBe(0);
    expect(singleHarvest.rawUnitsSold).toBeCloseTo(4 + 0.02 / 0.98);
    expect(singleHarvest.revenueTotal).toBeCloseTo(
      singleHarvest.rawUnitsSold * 15,
    );
    expect(singleHarvest.firstIncomeDay).toBe(11);
    expect(singleHarvest.cashFlowDays).toBe(10);
    const result = profit({
      cropId: "coffee_bean",
      processing: "keg",
      season: "summer",
    });
    expect(result.processedUnits).toBe(7);
    expect(result.rawUnitsSold).toBeCloseTo((4 + 0.02 / 0.98) * 9 - 35);
    expect(result.revenueTotal).toBeCloseTo(7 * 150 + result.rawUnitsSold * 15);
    expect(result.firstIncomeDay).toBe(13);
    expect(result.lastIncomeDay).toBe(27);
  });

  it("falls back to raw sale with a warning for unsupported channels", () => {
    const result = profit({ cropId: "tulip", processing: "keg" });
    expect(result.effectiveProcessing).toBe("raw");
    expect(result.revenueTotal).toBe(profit({ cropId: "tulip" }).revenueTotal);
    expect(
      result.warnings.some((warning) => warning.includes("недоступна")),
    ).toBe(true);
  });

  it("measures added value per machine rather than gross revenue", () => {
    const coffee = compareProcessing("coffee_bean", true, true)!;
    expect(coffee.keg?.inputQuantity).toBe(5);
    expect(coffee.keg?.rawInputValue).toBe(75);
    expect(coffee.keg?.profitPerUnit).toBe(75);
    expect(coffee.keg?.profitPerDayPerMachine).toBe(1000);
    expect(coffee.raw.profitPerDayPerMachine).toBe(0);
    expect(
      compareProcessing("parsnip", true, false)?.preservesJar
        ?.profitPerDayPerMachine,
    ).toBe((120 - 38) / 2.5);
    expect(compareProcessing("tulip", false, false)?.bestByProfitPerDay).toBe(
      "raw",
    );
  });

  it("uses 1600 machine minutes per day and morning collection dates", () => {
    const parsnip = findCrop("parsnip")!;
    expect(processingDays("preservesJar", parsnip)).toBe(2.5);
    expect(processingCollectionOffsetDays("preservesJar", parsnip)).toBe(2);
    expect(processingCollectionOffsetDays("keg", parsnip)).toBe(4);
    expect(
      processingCollectionOffsetDays("keg", findCrop("coffee_bean")!),
    ).toBe(0);
    const result = profit({ processing: "preservesJar", horizonDays: 5 });
    expect(result.firstIncomeDay).toBe(7);
    expect(result.cashFlowDays).toBe(6.5);
    expect(result.profitPerDay).toBe(100 / 6.5);
    expect(profit({ plants: 4 }).profitPerDayPerPlot).toBe(
      profit().profitPerDay,
    );
  });
});

describe("seed budget", () => {
  it("reserves the full repeat-planting inventory within the budget", () => {
    const result = budget()!;
    expect(result.plotsUsed).toBe(2);
    expect(result.seedsToBuy).toBe(12);
    expect(result.budgetSpent).toBe(240);
    expect(result.budgetLeft).toBe(10);
    expect(result.profit.seedCostTotal).toBe(result.budgetSpent);
    expect(result.limitedBy).toBe("budget");
  });

  it("does not create unlimited free or found seeds", () => {
    expect(budget({ cropId: "carrot" })).toBeNull();
    expect(budget({ cropId: "ancient_fruit" })).toBeNull();
    const result = budget({ cropId: "auto", budget: 1000 })!;
    expect(findCrop(result.cropId)?.seedPrice).toBeGreaterThan(0);
    expect(findCrop(result.cropId)?.seedAvailability).not.toBe("found");
  });

  it("honors season, year, processing and regrowth restrictions", () => {
    expect(budget({ cropId: "corn", season: "spring" })).toBeNull();
    expect(budget({ cropId: "garlic", year: 1 })).toBeNull();
    expect(budget({ cropId: "tulip", processing: "keg" })).toBeNull();
    expect(
      budget({ cropId: "green_bean", considerRegrowth: false }),
    ).toBeNull();
    expect(budget({ cropId: "parsnip", plantDay: 25 })).toBeNull();
  });

  it("does not buy strawberry seeds before the first Egg Festival", () => {
    expect(budget({ cropId: "strawberry", year: 1, plantDay: 12 })).toBeNull();
    expect(
      budget({ cropId: "strawberry", year: 1, plantDay: 13 })?.profit
        .harvestDays,
    ).toEqual([21, 25]);
    expect(
      budget({ cropId: "strawberry", year: 2, plantDay: 1 }),
    ).not.toBeNull();
  });

  it("allows greenhouse plans for any outdoor crop", () => {
    const result = budget({
      cropId: "parsnip",
      season: "any",
      greenhouse: true,
      horizonDays: 112,
      budget: 1080,
    })!;
    expect(result.profit.harvests).toBe(27);
    expect(result.plotsUsed).toBe(2);
    expect(result.seedsToBuy).toBe(54);
  });

  it("does not recommend buying a loss-making auto plan", () => {
    expect(budget({ cropId: "auto", season: "winter", budget: 1 })).toBeNull();
    expect(budget({ budget: -1 })).toBeNull();
    expect(budget({ availablePlots: 0.5 })).toBeNull();
  });
});

// Every catalog record participates, catching inconsistent metadata introduced later.
describe("catalog calculation invariants", () => {
  it("keeps finances and yields finite for all supported sales channels", () => {
    for (const crop of CROPS) {
      for (const processing of ["raw", "preservesJar", "keg"] as const) {
        const result = profit({
          cropId: crop.id,
          season: "any",
          greenhouse: true,
          processing,
          plants: 12,
        });
        expect(
          Number.isFinite(result.netProfit),
          `${crop.id}/${processing}`,
        ).toBe(true);
        expect(result.revenueTotal - result.seedCostTotal).toBeCloseTo(
          result.netProfit,
        );
        expect(result.rawUnitsSold).toBeGreaterThanOrEqual(0);
        expect(result.harvestDays.at(-1)).toBeLessThanOrEqual(112);
        expect(
          result.processedUnits + result.rawUnitsSold,
        ).toBeGreaterThanOrEqual(0);
        const batchSize = processingInputQuantity(
          crop,
          result.effectiveProcessing,
        );
        expect(
          result.processedUnits * batchSize + result.rawUnitsSold,
        ).toBeCloseTo(result.totalHarvestedUnits);
      }
    }
  });

  it("never moves a single-season plan into a later season", () => {
    for (const crop of CROPS) {
      for (const season of crop.seasons.filter((season) => season !== "any")) {
        for (const plantDay of [1, 14, 28]) {
          const result = profit({
            cropId: crop.id,
            season,
            plantDay,
            horizonDays: 29 - plantDay,
          });
          expect(
            result.harvestDays.every((day) => day <= 28),
            `${crop.id}/${season}/${plantDay}`,
          ).toBe(true);
          expect(result.remainingDays).toBe(28 - plantDay);
        }
      }
    }
  });
});
