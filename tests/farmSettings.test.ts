import { describe, expect, it } from "vitest";
import {
  DEFAULT_FARM,
  changeFarmSettings,
  nextFarmDay,
} from "@/app/FarmContext";

describe("farm calendar and machine availability", () => {
  const occupied = {
    ...DEFAULT_FARM,
    plantDay: 25,
    jars: 3,
    busyJars: 2,
    jarReadyInDays: 5,
    kegs: 2,
    busyKegs: 1,
    kegReadyInDays: 10,
  };
  it("advances machine availability across an edited season date", () => {
    const next = changeFarmSettings(occupied, {
      season: "summer",
      plantDay: 1,
    });
    expect(next.jarReadyInDays).toBe(1);
    expect(next.kegReadyInDays).toBe(6);
    expect(changeFarmSettings(next, { plantDay: 2 }).busyJars).toBe(0);
  });
  it("does not subtract a day twice when using the next-day action", () => {
    const next = changeFarmSettings(occupied, nextFarmDay(occupied));
    expect(next.jarReadyInDays).toBe(4);
    expect(next.kegReadyInDays).toBe(9);
  });
  it("keeps supplied machine availability when loading another farm profile", () => {
    const next = changeFarmSettings(occupied, {
      season: "fall",
      plantDay: 10,
      busyJars: 1,
      jarReadyInDays: 3,
    });
    expect(next.busyJars).toBe(1);
    expect(next.jarReadyInDays).toBe(3);
    expect(next.busyKegs).toBe(0);
  });
  it("enforces the profession branch and skill requirements", () => {
    const artisan = changeFarmSettings(DEFAULT_FARM, { artisanBonus: true });
    expect(artisan).toMatchObject({
      farmingLevel: 10,
      tillerBonus: true,
      artisanBonus: true,
      agriculturistBonus: false,
    });
    expect(
      changeFarmSettings(artisan, { agriculturistBonus: true }),
    ).toMatchObject({ artisanBonus: false, agriculturistBonus: true });
    expect(changeFarmSettings(artisan, { tillerBonus: false })).toMatchObject({
      tillerBonus: false,
      artisanBonus: false,
      agriculturistBonus: false,
    });
    expect(changeFarmSettings(artisan, { farmingLevel: 4 })).toMatchObject({
      tillerBonus: false,
      artisanBonus: false,
      agriculturistBonus: false,
    });
  });
});
