import type { ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Tone = "default" | "good" | "warn" | "bad" | "info";
type Size = "sm" | "md" | "lg";

interface StatProps {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Семантическая окраска значения. */
  tone?: Tone;
  /** Размер блока — sm для плотных сеток, lg для главного KPI. */
  size?: Size;
  /** Дельта/тренд. Положительная — зелёный, отрицательная — красный. */
  delta?: number;
  deltaLabel?: string;
  /** Добавить акцентную рамку (для главного KPI). */
  emphasized?: boolean;
}

const TONE_COLOR: Record<Tone, string> = {
  default: "var(--color-soil-700)",
  good: "var(--color-success)",
  warn: "var(--color-warning)",
  bad: "var(--color-danger)",
  info: "var(--color-info)",
};

export function Stat({
  label,
  value,
  hint,
  icon,
  tone = "default",
  size = "md",
  delta,
  deltaLabel,
  emphasized,
}: StatProps) {
  const valueSize =
    size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-2xl";

  return (
    <div
      className="farm-card"
      data-density={size === "sm" ? "compact" : "default"}
      data-variant={emphasized ? "accent" : "default"}
    >
      <div className="flex items-center gap-2">
        {icon && <span className="text-soil-600">{icon}</span>}
        <div className="t-label flex-1 min-w-0 truncate">{label}</div>
      </div>
      <div
        className={`mt-1 ${valueSize} font-extrabold tabnum leading-tight`}
        style={{ color: TONE_COLOR[tone] }}
      >
        {value}
      </div>
      {(hint || delta !== undefined) && (
        <div className="mt-1 flex items-center gap-2 t-caption">
          {delta !== undefined && (
            <span
              className="inline-flex items-center gap-0.5 font-bold"
              style={{
                color:
                  delta > 0
                    ? "var(--color-success)"
                    : delta < 0
                      ? "var(--color-danger)"
                      : "var(--color-text-mute)",
              }}
            >
              {delta > 0 ? (
                <TrendingUp size={12} />
              ) : delta < 0 ? (
                <TrendingDown size={12} />
              ) : (
                <Minus size={12} />
              )}
              {Math.abs(delta).toFixed(1)}
              {deltaLabel ? ` ${deltaLabel}` : ""}
            </span>
          )}
          {hint && <span className="truncate">{hint}</span>}
        </div>
      )}
    </div>
  );
}
