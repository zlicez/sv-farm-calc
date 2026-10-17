import type { Season } from "@/types/crop";
import type { ReactNode } from "react";
import { GameIcon } from "@/components/ui/GameIcon";

const SEASON_THEME: Record<Season, { bg: string; fg: string; label: string }> =
  {
    spring: {
      bg: "var(--color-spring-bg)",
      fg: "var(--color-spring-fg)",
      label: "Весна",
    },
    summer: {
      bg: "var(--color-summer-bg)",
      fg: "var(--color-summer-fg)",
      label: "Лето",
    },
    fall: {
      bg: "var(--color-fall-bg)",
      fg: "var(--color-fall-fg)",
      label: "Осень",
    },
    winter: {
      bg: "var(--color-winter-bg)",
      fg: "var(--color-winter-fg)",
      label: "Зима",
    },
    any: {
      bg: "var(--color-any-bg)",
      fg: "var(--color-any-fg)",
      label: "Все",
    },
  };

export function SeasonBadge({ season }: { season: Season }) {
  const t = SEASON_THEME[season];
  return (
    <span
      className="farm-pill"
      style={{
        color: t.fg,
        background: t.bg,
        borderColor: "transparent",
      }}
      aria-label={`Сезон: ${t.label}`}
    >
      <GameIcon id={season === "any" ? "greenhouse" : season} size={20} />
      <span>{t.label}</span>
    </span>
  );
}

type Tone =
  | "leaf"
  | "sun"
  | "berry"
  | "soil"
  | "sky"
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

const TONE_FG: Record<Tone, string> = {
  leaf: "var(--color-leaf-700)",
  sun: "var(--color-sun-700)",
  berry: "var(--color-berry-600)",
  soil: "var(--color-soil-700)",
  sky: "var(--color-sky-600)",
  neutral: "var(--color-soil-700)",
  success: "var(--color-leaf-700)",
  warning: "var(--color-sun-700)",
  danger: "var(--color-berry-600)",
  info: "var(--color-sky-600)",
};
const TONE_BG: Record<Tone, string> = {
  leaf: "var(--color-leaf-100)",
  sun: "var(--color-sun-100)",
  berry: "var(--color-berry-100)",
  soil: "var(--color-cream-300)",
  sky: "var(--color-sky-100)",
  neutral: "var(--color-cream-300)",
  success: "var(--color-success-bg)",
  warning: "var(--color-warning-bg)",
  danger: "var(--color-danger-bg)",
  info: "var(--color-info-bg)",
};

export function Pill({
  children,
  tone = "leaf",
  size = "sm",
}: {
  children: ReactNode;
  tone?: Tone;
  size?: "sm" | "md";
}) {
  return (
    <span
      className="farm-pill"
      data-size={size}
      style={{
        color: TONE_FG[tone],
        background: TONE_BG[tone],
        borderColor: "transparent",
      }}
    >
      {children}
    </span>
  );
}
