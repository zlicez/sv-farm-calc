import { findCrop } from "@/data/crops";
import { MINUTES_PER_DAY } from "@/data/processing";
import type { Crop, ProcessingType } from "@/types/crop";
import type {
  CropProcessingTotals,
  HarvestLot,
  MachineUsage,
  ProcessingSimulation,
  ProcessingStrategy,
} from "@/types/farm";
import { rawUnitPrice } from "./pricing";
import { QUALITY_ORDER } from "./quality";
import {
  processingDays,
  processingInputQuantity,
  saleUnitPrice,
} from "./processingProfit";

type MachineType = Exclude<ProcessingType, "raw">;
interface MachineGroup {
  type: MachineType;
  time: number;
  index: number;
  count: number;
}
interface Inventory {
  crop: Crop;
  sourceId?: string;
  quality: HarvestLot["quality"];
  units: number;
  lots: { day: number; units: number }[];
}
export interface ProcessingScheduleOptions {
  jars: number;
  kegs: number;
  tillerBonus: boolean;
  artisanBonus: boolean;
  strategy?: ProcessingStrategy;
  deadlineDay: number;
  includeBatches?: boolean;
  startDay?: number;
  busyJars?: number;
  busyKegs?: number;
  jarReadyInDays?: number;
  kegReadyInDays?: number;
}

const EPSILON = 1e-8;
const sanitizeCount = (count: number) =>
  Number.isFinite(count) ? Math.max(0, Math.min(10000, Math.floor(count))) : 0;
export const emptyMachineUsage = (available = 0): MachineUsage => ({
  available,
  used: 0,
  batches: 0,
  occupiedMinutes: 0,
  utilization: 0,
});

/** Products completing between 02:00 and 06:00 can only be collected at 06:00. */
function collectableTick(tick: number): number {
  const day = Math.floor(tick / MINUTES_PER_DAY);
  return tick - day * MINUTES_PER_DAY >= 1200 - EPSILON
    ? (day + 1) * MINUTES_PER_DAY
    : tick;
}

function remainingBatchCapacity(
  groups: MachineGroup[],
  type: MachineType,
  minutes: number,
  time: number,
  deadline: number,
): number {
  let capacity = 0;
  for (const group of groups) {
    if (group.type !== type) continue;
    let ready = Math.max(time, group.time);
    let cycles = 0;
    while ((ready = collectableTick(ready + minutes)) <= deadline) cycles += 1;
    capacity += cycles * group.count;
  }
  return capacity;
}

/** Shared machine pool; harvests arrive at 06:00 and machines reload when products can be collected.
 * Greedy scheduling prioritizes added gold per machine minute. It is a forecast, not a global optimum.
 * Expected quality quantities can be fractional; a cycle still occupies a whole machine.
 */
export function simulateProcessing(
  lots: HarvestLot[],
  options: ProcessingScheduleOptions,
): ProcessingSimulation {
  const result: ProcessingSimulation = {
    revenueTotal: 0,
    processedUnits: 0,
    rawUnitsSold: 0,
    processedInputUnits: 0,
    rawRevenue: 0,
    processedRevenue: 0,
    receipts: [],
    batches: [],
    machineUsage: {
      preservesJar: emptyMachineUsage(sanitizeCount(options.jars)),
      keg: emptyMachineUsage(sanitizeCount(options.kegs)),
    },
    byCrop: {},
  };
  const deadline = Number.isFinite(options.deadlineDay)
    ? Math.max(1, Math.floor(options.deadlineDay))
    : 28;
  const lastTick = (deadline - 1) * MINUTES_PER_DAY + 1200 - EPSILON;
  const harvests = lots
    .filter(
      (lot) =>
        findCrop(lot.cropId) &&
        Number.isFinite(lot.day) &&
        lot.day >= 1 &&
        Number.isFinite(lot.units) &&
        lot.units > EPSILON &&
        QUALITY_ORDER.includes(lot.quality),
    )
    .map((lot) => ({ ...lot, day: Math.floor(lot.day) }))
    .sort((a, b) => a.day - b.day);
  const startDay = Number.isFinite(options.startDay)
    ? Math.max(1, Math.floor(options.startDay!))
    : (harvests[0]?.day ?? 1);
  const startTick = (startDay - 1) * MINUTES_PER_DAY;
  const inventory: Inventory[] = [];
  const buckets = new Map<string, Inventory>();
  const groups: MachineGroup[] = [];
  const strategy = options.strategy ?? "auto";
  const used = { preservesJar: new Set<number>(), keg: new Set<number>() };
  for (const type of ["preservesJar", "keg"] as const) {
    const count = result.machineUsage[type].available;
    if (
      count > 0 &&
      strategy !== "raw" &&
      (strategy === "auto" || strategy === type)
    ) {
      const busy = Math.min(
        count,
        sanitizeCount(
          (type === "preservesJar" ? options.busyJars : options.busyKegs) ?? 0,
        ),
      );
      const wait =
        (type === "preservesJar"
          ? options.jarReadyInDays
          : options.kegReadyInDays) ?? 0;
      const readyTick = collectableTick(
        startTick +
          (Number.isFinite(wait) ? Math.max(0, wait) : 0) * MINUTES_PER_DAY,
      );
      if (busy > 0)
        groups.push({ type, time: readyTick, index: 0, count: busy });
      if (count > busy)
        groups.push({
          type,
          time: startTick,
          index: busy,
          count: count - busy,
        });
    }
  }
  const cropTotals = (cropId: string): CropProcessingTotals =>
    (result.byCrop[cropId] ??= {
      revenueTotal: 0,
      rawUnitsSold: 0,
      processedUnits: 0,
      processedInputUnits: 0,
    });
  let cursor = 0;
  let time = Math.max(
    startTick,
    harvests.length ? (harvests[0].day - 1) * MINUTES_PER_DAY : startTick,
  );
  const firstTick = startTick;

  while (groups.length && time <= lastTick) {
    while (
      cursor < harvests.length &&
      (harvests[cursor].day - 1) * MINUTES_PER_DAY <= time + EPSILON
    ) {
      const lot = harvests[cursor++];
      const key = JSON.stringify([lot.cropId, lot.sourceId, lot.quality]);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          crop: findCrop(lot.cropId)!,
          sourceId: lot.sourceId,
          quality: lot.quality,
          units: 0,
          lots: [],
        };
        buckets.set(key, bucket);
        inventory.push(bucket);
      }
      bucket.units += lot.units;
      bucket.lots.push({ day: lot.day, units: lot.units });
    }

    const preferredRoutes = new Map<string, boolean>();
    const higherValueChannelFits = (
      crop: Crop,
      otherType: MachineType,
      otherPrice: number,
      otherMinutes: number,
    ): boolean => {
      const key = `${crop.id}:${otherType}`;
      const cached = preferredRoutes.get(key);
      if (cached !== undefined) return cached;
      const capacity = remainingBatchCapacity(
        groups,
        otherType,
        otherMinutes,
        time,
        lastTick,
      );
      if (capacity === 0) {
        preferredRoutes.set(key, false);
        return false;
      }
      // Reserve the preferred pool for stock already waiting and foreseeable competing harvests.
      const demand = new Map<
        string,
        { crop: Crop; quality: HarvestLot["quality"]; units: number }
      >();
      const addDemand = (
        otherCrop: Crop,
        quality: HarvestLot["quality"],
        units: number,
        day?: number,
      ) => {
        if (units <= EPSILON) return;
        const price =
          otherCrop.id === crop.id
            ? otherPrice
            : saleUnitPrice(
                otherCrop,
                otherType,
                options.tillerBonus,
                options.artisanBonus,
              );
        const inputQuantity = processingInputQuantity(otherCrop, otherType);
        const minutes =
          otherCrop.id === crop.id
            ? otherMinutes
            : processingDays(otherType, otherCrop) * MINUTES_PER_DAY;
        if (
          price === null ||
          minutes <= 0 ||
          price <=
            rawUnitPrice(otherCrop, options.tillerBonus, quality) *
              inputQuantity
        )
          return;
        if (
          day !== undefined &&
          collectableTick(
            Math.max(time, (day - 1) * MINUTES_PER_DAY) + minutes,
          ) > lastTick
        )
          return;
        const demandKey = `${otherCrop.id}:${quality}`;
        const row = demand.get(demandKey);
        if (row) row.units += units;
        else demand.set(demandKey, { crop: otherCrop, quality, units });
      };
      for (const row of inventory) addDemand(row.crop, row.quality, row.units);
      for (let index = cursor; index < harvests.length; index += 1) {
        const lot = harvests[index];
        addDemand(findCrop(lot.cropId)!, lot.quality, lot.units, lot.day);
      }
      let targetUnits = 0;
      let competingCapacity = 0;
      for (const row of demand.values()) {
        if (row.crop.id === crop.id) {
          targetUnits += row.units;
          continue;
        }
        const quantity = processingInputQuantity(row.crop, otherType);
        const batches =
          quantity === 1
            ? row.units
            : Math.floor((row.units + EPSILON) / quantity);
        const minutes = processingDays(otherType, row.crop) * MINUTES_PER_DAY;
        // A competing cycle may also wait up to 400 machine minutes for the accessible morning.
        competingCapacity += (batches * (minutes + 400)) / otherMinutes;
      }
      const quantity = processingInputQuantity(crop, otherType);
      const targetBatches =
        quantity === 1
          ? Math.ceil(targetUnits - EPSILON)
          : Math.floor((targetUnits + EPSILON) / quantity);
      const fits = capacity + EPSILON >= targetBatches + competingCapacity;
      preferredRoutes.set(key, fits);
      return fits;
    };
    let selected:
      | {
          group: MachineGroup;
          bucket: Inventory;
          inputQuantity: number;
          price: number;
          minutes: number;
          score: number;
        }
      | undefined;
    for (const group of groups) {
      if (group.time > time + EPSILON) continue;
      for (const bucket of inventory) {
        if (bucket.units <= EPSILON) continue;
        const inputQuantity = processingInputQuantity(bucket.crop, group.type);
        // Coffee requires five beans of one quality; different quality stacks cannot be combined.
        if (
          inputQuantity > 1 &&
          inventory
            .filter(
              (item) =>
                item.crop.id === bucket.crop.id &&
                item.quality === bucket.quality,
            )
            .reduce((sum, item) => sum + item.units, 0) +
            EPSILON <
            inputQuantity
        )
          continue;
        const price = saleUnitPrice(
          bucket.crop,
          group.type,
          options.tillerBonus,
          options.artisanBonus,
        );
        const minutes =
          processingDays(group.type, bucket.crop) * MINUTES_PER_DAY;
        if (
          price === null ||
          minutes <= 0 ||
          collectableTick(time + minutes) > lastTick
        )
          continue;
        if (strategy === "auto") {
          // Wait for the more valuable channel when its remaining pool can cover foreseeable demand.
          const otherType = group.type === "keg" ? "preservesJar" : "keg";
          const otherPrice = saleUnitPrice(
            bucket.crop,
            otherType,
            options.tillerBonus,
            options.artisanBonus,
          );
          const otherMinutes =
            processingDays(otherType, bucket.crop) * MINUTES_PER_DAY;
          if (
            otherPrice !== null &&
            otherMinutes > 0 &&
            otherPrice / processingInputQuantity(bucket.crop, otherType) >
              price / inputQuantity &&
            higherValueChannelFits(
              bucket.crop,
              otherType,
              otherPrice,
              otherMinutes,
            )
          )
            continue;
        }
        const gain =
          price -
          rawUnitPrice(bucket.crop, options.tillerBonus, bucket.quality) *
            inputQuantity;
        if (gain <= EPSILON) continue;
        const score = gain / minutes;
        if (
          !selected ||
          score > selected.score + EPSILON ||
          (Math.abs(score - selected.score) < EPSILON &&
            inputQuantity === 1 &&
            price > selected.price)
        )
          selected = { group, bucket, inputQuantity, price, minutes, score };
      }
    }

    if (!selected) {
      const nextHarvest = harvests[cursor]
        ? (harvests[cursor].day - 1) * MINUTES_PER_DAY
        : Infinity;
      const nextMachine = groups.reduce(
        (next, group) =>
          group.time > time + EPSILON ? Math.min(next, group.time) : next,
        Infinity,
      );
      const next = Math.min(nextHarvest, nextMachine);
      if (!Number.isFinite(next) || next > lastTick) break;
      time = next;
      continue;
    }

    const { group, bucket, inputQuantity, price, minutes } = selected;
    const compatible = inventory
      .filter(
        (item) =>
          item.crop.id === bucket.crop.id &&
          item.units > EPSILON &&
          (inputQuantity === 1 || item.quality === bucket.quality) &&
          price >
            rawUnitPrice(item.crop, options.tillerBonus, item.quality) *
              inputQuantity,
      )
      .sort(
        (a, b) =>
          QUALITY_ORDER.indexOf(a.quality) - QUALITY_ORDER.indexOf(b.quality),
      );
    const available = compatible.reduce((sum, item) => sum + item.units, 0);
    const products =
      inputQuantity === 1
        ? Math.min(group.count, available)
        : Math.min(
            group.count,
            Math.floor((available + EPSILON) / inputQuantity),
          );
    if (products <= EPSILON) break;
    const machineCount = Math.ceil(products - EPSILON);
    const inputUnits = products * inputQuantity;
    let remaining = inputUnits;
    const consumedQualities = new Set<HarvestLot["quality"]>();
    const consumedSources = new Map<string | undefined, number>();
    for (const item of compatible) {
      const consumed = Math.min(remaining, item.units);
      if (consumed <= EPSILON) continue;
      consumedQualities.add(item.quality);
      consumedSources.set(
        item.sourceId,
        (consumedSources.get(item.sourceId) ?? 0) + consumed,
      );
      item.units -= consumed;
      remaining -= consumed;
      let lotRemaining = consumed;
      for (const lot of item.lots) {
        const amount = Math.min(lot.units, lotRemaining);
        lot.units -= amount;
        lotRemaining -= amount;
        if (lotRemaining <= EPSILON) break;
      }
      if (remaining <= EPSILON) break;
    }
    const readyTick = collectableTick(time + minutes);
    const readyDay = Math.floor(readyTick / MINUTES_PER_DAY) + 1;
    const revenue = products * price;
    result.processedUnits += products;
    result.processedInputUnits += inputUnits;
    result.processedRevenue += revenue;
    const totals = cropTotals(bucket.crop.id);
    totals.revenueTotal += revenue;
    totals.processedUnits += products;
    totals.processedInputUnits += inputUnits;
    for (const [sourceId, consumed] of consumedSources)
      result.receipts.push({
        cropId: bucket.crop.id,
        sourceId,
        day: readyDay,
        revenue: (revenue * consumed) / inputUnits,
        units: (products * consumed) / inputUnits,
        channel: group.type,
      });
    const sourceId =
      consumedSources.size === 1
        ? consumedSources.keys().next().value
        : undefined;
    if (options.includeBatches !== false)
      result.batches.push({
        cropId: bucket.crop.id,
        sourceId,
        type: group.type,
        quality:
          consumedQualities.size === 1
            ? consumedQualities.values().next().value!
            : "mixed",
        units: products,
        inputUnits,
        startDay: Math.floor(time / MINUTES_PER_DAY) + 1,
        readyDay,
        revenue,
        machineIndex: group.index,
        machineCount,
        startMinute: time % MINUTES_PER_DAY,
        readyMinute: readyTick % MINUTES_PER_DAY,
      });
    result.machineUsage[group.type].batches += products;
    result.machineUsage[group.type].occupiedMinutes += machineCount * minutes;
    for (
      let index = group.index;
      index < group.index + machineCount;
      index += 1
    )
      used[group.type].add(index);
    if (machineCount < group.count)
      groups.push({
        ...group,
        index: group.index + machineCount,
        count: group.count - machineCount,
      });
    group.count = machineCount;
    group.time = readyTick;
  }

  // Add harvests that arrived after processing stopped; their sale still falls within the horizon.
  while (cursor < harvests.length) {
    const lot = harvests[cursor++];
    inventory.push({
      crop: findCrop(lot.cropId)!,
      sourceId: lot.sourceId,
      quality: lot.quality,
      units: lot.units,
      lots: [{ day: lot.day, units: lot.units }],
    });
  }
  for (const bucket of inventory) {
    const price = rawUnitPrice(
      bucket.crop,
      options.tillerBonus,
      bucket.quality,
    );
    for (const lot of bucket.lots) {
      if (lot.units <= EPSILON) continue;
      const revenue = lot.units * price;
      result.rawUnitsSold += lot.units;
      result.rawRevenue += revenue;
      const totals = cropTotals(bucket.crop.id);
      totals.revenueTotal += revenue;
      totals.rawUnitsSold += lot.units;
      result.receipts.push({
        cropId: bucket.crop.id,
        sourceId: bucket.sourceId,
        day: Math.max(startDay, lot.day),
        units: lot.units,
        revenue,
        channel: "raw",
      });
    }
  }
  result.revenueTotal = result.rawRevenue + result.processedRevenue;
  result.receipts.sort(
    (a, b) => a.day - b.day || a.cropId.localeCompare(b.cropId),
  );
  for (const type of ["preservesJar", "keg"] as const) {
    const usage = result.machineUsage[type];
    usage.used = used[type].size;
    const possibleMinutes = usage.available * Math.max(0, lastTick - firstTick);
    usage.utilization =
      possibleMinutes > 0
        ? Math.min(1, usage.occupiedMinutes / possibleMinutes)
        : 0;
  }
  return result;
}
