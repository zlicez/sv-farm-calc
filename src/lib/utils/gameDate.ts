import type { Season } from "@/types/crop";

const SEASONS: Exclude<Season, "any">[] = [
  "spring",
  "summer",
  "fall",
  "winter",
];
const NAMES: Record<Exclude<Season, "any">, string> = {
  spring: "весны",
  summer: "лета",
  fall: "осени",
  winter: "зимы",
};
export function gameDateLabel(
  day: number,
  season: Season = "spring",
  year = 1,
): string {
  if (!Number.isFinite(day) || day < 1) return "—";
  const start = SEASONS.indexOf(season === "any" ? "spring" : season);
  const month = start + Math.floor((day - 1) / 28);
  const resultYear = year + Math.floor(month / 4);
  return `${((day - 1) % 28) + 1} ${NAMES[SEASONS[month % 4]]}${resultYear !== year ? ` · год ${resultYear}` : ""}`;
}
export function gameTimeLabel(runningMinute: number): string {
  const minute = Math.round(runningMinute % 1600);
  const clock = 360 + (minute >= 1200 ? 0 : minute);
  return `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`;
}
