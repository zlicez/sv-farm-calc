import { Pill, SeasonBadge } from "@/components/ui/Badge";
import { GameIcon } from "@/components/ui/GameIcon";
import type { Crop } from "@/types/crop";
import { gold, goldPerDay, pct } from "@/lib/utils/format";
import type { ProfitBreakdown } from "@/types/calculator";

/** Карточка культуры. Главное число — прибыль/день (крупно, цветом),
 *  чтобы за 1–2 секунды решить «брать или нет». Остальное — поддержка. */
export function CropCard({
  crop,
  profit,
  onClick,
  highlight,
  recommendation,
}: {
  crop: Crop;
  profit: ProfitBreakdown;
  onClick?: () => void;
  highlight?: boolean;
  /** Короткая текстовая рекомендация под карточкой (например, «лучший выбор сезона»). */
  recommendation?: string;
}) {
  const tone =
    profit.profitPerDay >= 30
      ? "good"
      : profit.profitPerDay >= 15
        ? "default"
        : profit.profitPerDay > 0
          ? "warn"
          : "bad";

  const valueColor = {
    good: "var(--color-success)",
    default: "var(--color-soil-700)",
    warn: "var(--color-warning)",
    bad: "var(--color-danger)",
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      data-interactive={onClick ? "true" : undefined}
      data-variant={highlight ? "accent" : "default"}
      className="farm-card text-left w-full"
      aria-label={`${crop.nameRu}, прибыль ${profit.profitPerDay.toFixed(1)} золота в день`}
    >
      {/* Header: иконка + имя + сезон */}
      <div className="flex items-start gap-3">
        <div
          className="text-3xl select-none leading-none mt-0.5"
          aria-hidden="true"
        >
          <GameIcon id={crop.id} size={40} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="t-h3 truncate">{crop.nameRu}</h4>
            {crop.seasons.map((s) => (
              <SeasonBadge key={s} season={s} />
            ))}
          </div>
          <div className="t-caption">{crop.nameEn}</div>
        </div>
      </div>

      {/* Hero metric — самое важное число */}
      <div className="mt-3 flex items-baseline gap-2">
        <span
          className="text-3xl font-extrabold tabnum leading-none"
          style={{ color: valueColor }}
        >
          {goldPerDay(profit.profitPerDay)}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap gap-2">
        <Pill tone="info">за сезон {gold(profit.netProfit)}</Pill>
        {profit.harvests > 0 && (
          <Pill tone="neutral">сборов {profit.harvests}</Pill>
        )}
        {profit.roiPercent !== Infinity && profit.roiPercent !== 0 && (
          <Pill tone="sun">ROI {pct(profit.roiPercent, 0)}</Pill>
        )}
      </div>

      {/* Параметры — спокойнее, мельче */}
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
        <Field label="Семена">{gold(crop.seedPrice)}</Field>
        <Field label="Цена">{gold(crop.sellPriceBase)}</Field>
        <Field label="Рост">{crop.growthDays} д.</Field>
        <Field label="Регенерация">
          {crop.regrowthDays === null ? "—" : `${crop.regrowthDays} д.`}
        </Field>
      </dl>

      {recommendation && (
        <p
          className="mt-3 text-sm font-medium leading-snug"
          style={{ color: "var(--color-leaf-700)" }}
        >
          ★ {recommendation}
        </p>
      )}

      {crop.notes && !recommendation && (
        <p className="mt-2 t-caption italic">{crop.notes}</p>
      )}
    </button>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="t-label">{label}</dt>
      <dd className="font-semibold tabnum text-soil-700">{children}</dd>
    </div>
  );
}
