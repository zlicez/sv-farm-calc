import { getFertilizer } from "@/data/fertilizers";
import type { Crop } from "@/types/crop";
import type { FertilizerId } from "@/types/farm";

/** HoeDirt.applySpeedIncreases: up to three passes; first phase cannot disappear. */
export function adjustedGrowthDays(
  crop: Crop,
  fertilizer: FertilizerId = "none",
  agriculturist = false,
): number {
  const speed =
    getFertilizer(fertilizer).speedBonus + (agriculturist ? 0.1 : 0);
  if (speed <= 0) return crop.growthDays;
  const phases = [...(crop.growthPhases ?? [crop.growthDays])];
  let remaining = Math.ceil(crop.growthDays * speed - 1e-9);
  for (let pass = 0; pass < 3 && remaining > 0; pass += 1) {
    for (let index = 0; index < phases.length && remaining > 0; index += 1) {
      if (index > 0 || phases[index] > 1) {
        phases[index] -= 1;
        remaining -= 1;
      }
    }
  }
  return Math.max(
    1,
    phases.reduce((sum, phase) => sum + Math.max(0, phase), 0),
  );
}
