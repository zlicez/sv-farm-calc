import type { Season } from "@/types/crop";

export interface SeasonMeta {
  id: Season;
  ru: string;
  en: string;
  emoji: string;
  /** CSS-переменная палитры для UI. */
  colorVar: string;
  hint: string;
}

export const SEASONS: SeasonMeta[] = [
  {
    id: "spring",
    ru: "Весна",
    en: "Spring",
    emoji: "🌱",
    colorVar: "var(--color-spring)",
    hint: "Старт фермы. Главный хит — клубника на Фестивале яиц (день 13).",
  },
  {
    id: "summer",
    ru: "Лето",
    en: "Summer",
    emoji: "☀️",
    colorVar: "var(--color-summer)",
    hint: "Самые дорогие культуры за раз (Звёздный фрукт). Артизан — на бочках.",
  },
  {
    id: "fall",
    ru: "Осень",
    en: "Fall",
    emoji: "🍂",
    colorVar: "var(--color-fall)",
    hint: "Сладкие самоцветы (если успеть с 1-го дня) и Клюква.",
  },
  {
    id: "winter",
    ru: "Зима",
    en: "Winter",
    emoji: "❄️",
    colorVar: "var(--color-winter)",
    hint: "Только теплица или Зимние семена. Обычные культуры не растут.",
  },
  {
    id: "any",
    ru: "Все",
    en: "Any",
    emoji: "🏝️",
    colorVar: "var(--color-all)",
    hint: "Многосезонные / теплица — Древний плод, Кофе.",
  },
];

export const DEFAULT_SEASON_LENGTH = 28;

export function seasonMeta(id: Season): SeasonMeta {
  return SEASONS.find((s) => s.id === id) ?? SEASONS[0];
}
