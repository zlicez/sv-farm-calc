import { useMemo, useState } from "react";
import { CROPS } from "@/data/crops";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { compareProcessing } from "@/lib/formulas/processingProfit";
import { calcSeedBudget } from "@/lib/formulas/seedBudget";
import type { Season } from "@/types/crop";
import { Stat } from "@/components/ui/Stat";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { Pill, SeasonBadge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { gold, goldPerDay } from "@/lib/utils/format";
import { Select } from "@/components/ui/Select";
import { NumberField } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { PageId } from "@/app/App";
import {
  Trophy,
  Coins,
  FlaskConical,
  Wallet,
  Sparkles,
  ArrowRight,
} from "lucide-react";

type SortMode = "perDay" | "perSeason" | "margin";

const SORT_LABELS: Record<SortMode, { label: string; description: string }> = {
  perDay:    { label: "Прибыль / день",    description: "Лучше для коротких посадок и быстрой окупаемости." },
  perSeason: { label: "Прибыль за сезон",  description: "Лучше при большой площади и неограниченном бюджете." },
  margin:    { label: "Маржа",             description: "Высокая маржа = культура почти бесплатная или очень дорогая." },
};

export function Dashboard({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  const [season, setSeason] = useState<Season | "all">("all");
  const [budget, setBudget] = useState(500);
  const [sortMode, setSortMode] = useState<SortMode>("perDay");

  const baseInputs = {
    plantDay: 1,
    seasonLength: 28,
    plants: 1,
    tillerBonus: false,
    artisanBonus: false,
    processing: "raw" as const,
  };

  const filtered = useMemo(
    () =>
      CROPS.filter((c) =>
        season === "all" ? true : c.seasons.includes(season as Season) || c.seasons.includes("any"),
      ),
    [season],
  );

  const computed = useMemo(
    () =>
      filtered.map((c) => ({
        crop: c,
        profit: calcProfit({ ...baseInputs, cropId: c.id }),
        proc: compareProcessing(c.id, false, false),
      })),
    [filtered],
  );

  const sorted = useMemo(() => {
    const copy = [...computed];
    if (sortMode === "perDay") return copy.sort((a, b) => b.profit.profitPerDay - a.profit.profitPerDay);
    if (sortMode === "perSeason") return copy.sort((a, b) => b.profit.netProfit - a.profit.netProfit);
    return copy.filter((c) => c.profit.netProfit > 0).sort((a, b) => b.profit.marginPercent - a.profit.marginPercent);
  }, [computed, sortMode]);

  const champion = sorted[0];

  // Победители переработки.
  const procWinners = useMemo(
    () =>
      computed
        .filter((c) => {
          const p = c.proc;
          if (!p) return false;
          const max = Math.max(
            p.preservesJar?.profitPerDayPerMachine ?? 0,
            p.keg?.profitPerDayPerMachine ?? 0,
          );
          return max > p.raw.profitPerDayPerMachine;
        })
        .sort((a, b) => {
          const ra = Math.max(a.proc?.preservesJar?.profitPerDayPerMachine ?? 0, a.proc?.keg?.profitPerDayPerMachine ?? 0);
          const rb = Math.max(b.proc?.preservesJar?.profitPerDayPerMachine ?? 0, b.proc?.keg?.profitPerDayPerMachine ?? 0);
          return rb - ra;
        })
        .slice(0, 5),
    [computed],
  );

  // Подбор под бюджет.
  const budgetSeason: Season = season === "all" ? "spring" : (season as Season);
  const budgetPick = calcSeedBudget({
    budget,
    season: budgetSeason,
    plantDay: 1,
    seasonLength: 28,
    availablePlots: 999,
    cropId: "auto",
    tillerBonus: false,
    artisanBonus: false,
    processing: "raw",
    considerRegrowth: true,
  });

  const avgPerDay =
    computed.length > 0
      ? computed.reduce((sum, c) => sum + c.profit.profitPerDay, 0) / computed.length
      : 0;

  const seasonLabel = season === "all" ? "по всему справочнику" : seasonRu(season);

  return (
    <div className="grid gap-6">
      {/* ───── Hero ───── */}
      <header className="grid md:grid-cols-[1fr_auto] gap-4 items-end">
        <div>
          <h1 className="t-display flex items-center gap-2">
            🌾 Лучшие тактики фермы
          </h1>
          <p className="t-body mt-1 max-w-prose">
            Что сажать, продавать или варить — за пару кликов. Данные — Stardew Valley 1.6.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <Select
            label="Сезон"
            value={season}
            onChange={(e) => setSeason(e.target.value as Season | "all")}
            className="min-w-40"
          >
            <option value="all">Все</option>
            <option value="spring">🌱 Весна</option>
            <option value="summer">☀️ Лето</option>
            <option value="fall">🍂 Осень</option>
            <option value="any">🏝️ Многосезонные</option>
          </Select>
          <NumberField
            label="Бюджет"
            unit="g"
            value={budget}
            min={0}
            onChange={(e) => setBudget(Math.max(0, +e.target.value || 0))}
            className="w-32"
          />
        </div>
      </header>

      {/* ───── Recommendation hero ───── */}
      {champion && (
        <Card variant="accent" density="spacious">
          <div className="flex flex-wrap items-start gap-4">
            <div className="text-5xl select-none" aria-hidden="true">
              {champion.crop.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="t-label" style={{ color: "var(--color-leaf-600)" }}>
                  Лучший выбор · {SORT_LABELS[sortMode].label.toLowerCase()}
                </span>
              </div>
              <h2 className="t-h1 mt-1">{champion.crop.nameRu}</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                {champion.crop.seasons.map((s) => (
                  <SeasonBadge key={s} season={s} />
                ))}
                <Pill tone="success" size="md">
                  {goldPerDay(champion.profit.profitPerDay)}
                </Pill>
                <Pill tone="info" size="md">
                  за сезон {gold(champion.profit.netProfit)}
                </Pill>
                {champion.profit.harvests > 1 && (
                  <Pill tone="neutral" size="md">{champion.profit.harvests} сборов</Pill>
                )}
              </div>
              <p className="t-body mt-3 max-w-prose">
                {SORT_LABELS[sortMode].description}{" "}
                {champion.crop.notes && <span className="italic">{champion.crop.notes}</span>}
              </p>
            </div>
            <Button
              tone="primary"
              size="md"
              iconRight={<ArrowRight size={16} />}
              onClick={() => onNavigate("calculator")}
            >
              Открыть в калькуляторе
            </Button>
          </div>
        </Card>
      )}

      {/* ───── KPI row ───── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat
          icon={<Trophy size={14} />}
          label="Чемпион"
          value={champion ? truncate(champion.crop.nameRu, 16) : "—"}
          hint={champion ? goldPerDay(champion.profit.profitPerDay) : undefined}
          tone="good"
        />
        <Stat
          icon={<Coins size={14} />}
          label="Среднее /день"
          value={`${avgPerDay.toFixed(1)}g`}
          hint={seasonLabel}
        />
        <Stat
          icon={<Sparkles size={14} />}
          label="Культур"
          value={filtered.length}
          hint={`всего ${CROPS.length}`}
        />
        <Stat
          icon={<Wallet size={14} />}
          label="Бюджет"
          value={gold(budget)}
          hint={budgetPick ? `→ ${budgetPick.cropName}` : "слишком мал"}
          tone="warn"
        />
      </div>

      {/* ───── Top by sortable mode ───── */}
      <Section
        title="Топ культур"
        description="Один список — переключайте угол анализа в табе ниже."
        icon={<Trophy size={18} />}
        action={
          <Button tone="ghost" size="sm" onClick={() => onNavigate("encyclopedia")} iconRight={<ArrowRight size={14} />}>
            В справочник
          </Button>
        }
      >
        <Tabs
          tabs={[
            { id: "perDay",    label: "В сутки" },
            { id: "perSeason", label: "За сезон" },
            { id: "margin",    label: "Маржа" },
          ]}
          active={sortMode}
          onChange={(id) => setSortMode(id as SortMode)}
        />

        <Card flush>
          <ol className="divide-y divide-soil-200">
            {sorted.slice(0, 5).map((c, i) => (
              <li key={c.crop.id} className="px-4 py-3">
                <Row
                  rank={i + 1}
                  emoji={c.crop.icon}
                  name={c.crop.nameRu}
                  seasons={c.crop.seasons}
                  primary={
                    sortMode === "margin"
                      ? `${c.profit.marginPercent.toFixed(0)}%`
                      : sortMode === "perDay"
                        ? goldPerDay(c.profit.profitPerDay)
                        : gold(c.profit.netProfit)
                  }
                  secondary={
                    sortMode === "perDay"
                      ? `за сезон ${gold(c.profit.netProfit)}`
                      : sortMode === "perSeason"
                        ? goldPerDay(c.profit.profitPerDay)
                        : `${gold(c.profit.netProfit)} · ${goldPerDay(c.profit.profitPerDay)}`
                  }
                />
              </li>
            ))}
            {sorted.length === 0 && (
              <li className="px-4 py-6 text-center t-caption">
                В этом сезоне нет культур, удовлетворяющих условиям.
              </li>
            )}
          </ol>
        </Card>
      </Section>

      {/* ───── Two cards: Processing winners + Budget pick ───── */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Section
          title="Лучшие для переработки"
          description="Где банка/бочка перебивают сырьё с учётом времени."
          icon={<FlaskConical size={18} />}
          action={
            <Button tone="ghost" size="sm" onClick={() => onNavigate("processing")} iconRight={<ArrowRight size={14} />}>
              Сравнить
            </Button>
          }
        >
          <Card flush>
            <ol className="divide-y divide-soil-200">
              {procWinners.length === 0 ? (
                <li className="px-4 py-6 text-center t-caption">
                  Сейчас сырьё везде эффективнее переработки.
                </li>
              ) : (
                procWinners.map((c, i) => {
                  const p = c.proc!;
                  const wine = p.keg?.profitPerDayPerMachine ?? 0;
                  const jar = p.preservesJar?.profitPerDayPerMachine ?? 0;
                  const better =
                    wine >= jar
                      ? { name: p.keg?.productName ?? "—", val: wine }
                      : { name: p.preservesJar?.productName ?? "—", val: jar };
                  return (
                    <li key={c.crop.id} className="px-4 py-3">
                      <Row
                        rank={i + 1}
                        emoji={c.crop.icon}
                        name={c.crop.nameRu}
                        seasons={c.crop.seasons}
                        primary={`${better.val.toFixed(0)}g/день`}
                        secondary={`→ ${better.name}`}
                      />
                    </li>
                  );
                })
              )}
            </ol>
          </Card>
        </Section>

        <Section
          title="На мой бюджет"
          description={`Авто-подбор для сезона «${seasonRu(budgetSeason)}» при бюджете ${gold(budget)}.`}
          icon={<Wallet size={18} />}
          action={
            <Button tone="ghost" size="sm" onClick={() => onNavigate("budget")} iconRight={<ArrowRight size={14} />}>
              Открыть
            </Button>
          }
        >
          {budgetPick && budgetPick.profit.harvests > 0 ? (
            <Card>
              <div className="flex items-start gap-3">
                <div className="text-4xl select-none" aria-hidden="true">
                  {CROPS.find((c) => c.id === budgetPick.cropId)?.icon ?? "🌱"}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="t-h2">{budgetPick.cropName}</h3>
                  <div className="flex flex-wrap gap-2 mt-1">
                    <Pill tone="success" size="md">
                      {budgetPick.seedsToBuy} семян · {gold(budgetPick.budgetSpent)}
                    </Pill>
                    <Pill tone="info" size="md">
                      прибыль {gold(budgetPick.profit.netProfit)}
                    </Pill>
                  </div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <MiniStat label="Сборов" value={budgetPick.profit.harvests} />
                <MiniStat label="/день" value={goldPerDay(budgetPick.profit.profitPerDay)} />
                <MiniStat label="Останется" value={gold(budgetPick.budgetLeft)} />
              </div>
            </Card>
          ) : (
            <Alert tone="warning" title="Не хватает бюджета">
              На {gold(budget)} в сезоне «{seasonRu(budgetSeason)}» не хватает ни на одно семя.
              Увеличьте бюджет или попробуйте другой сезон.
            </Alert>
          )}
        </Section>
      </div>

      {/* ───── Strategies ───── */}
      <Section title="Готовые стратегии" description="Рабочие сборки на год 1 и год 2+.">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
          {STRATEGIES.map((s) => (
            <Card key={s.title} density="compact">
              <div className="text-2xl mb-1">{s.icon}</div>
              <h4 className="t-h3 mb-1">{s.title}</h4>
              <p className="t-caption">{s.body}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {s.tags.map((t) => (
                  <Pill key={t} tone="leaf">
                    {t}
                  </Pill>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

const STRATEGIES = [
  { icon: "⚡", title: "Быстрый старт",   body: "Картофель → Клубника на Фестивале яиц → Черника → Клюква + Тыква.", tags: ["новичок", "год 1"] },
  { icon: "🌟", title: "Максимум денег",  body: "Древний плод в теплице, Звёздный фрукт летом, Сладкие самоцветы осенью.", tags: ["максимум", "год 2+"] },
  { icon: "🍺", title: "Артизан-путь",    body: "Хмель → Светлый эль (300g за ~1.2 дня в бочке).", tags: ["переработка"] },
  { icon: "🌾", title: "Минимум усилий",  body: "Клубника → Черника → Клюква. Каждый сезон одна посадка.", tags: ["пассив"] },
];

function Row({
  rank,
  emoji,
  name,
  seasons,
  primary,
  secondary,
}: {
  rank: number;
  emoji: string;
  name: string;
  seasons: Season[];
  primary: string;
  secondary: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-7 h-7 grid place-items-center rounded-full font-bold tabnum text-xs shrink-0"
        style={{
          background: rank === 1 ? "var(--color-sun-300)" : rank === 2 ? "var(--color-cream-400)" : "var(--color-cream-300)",
          color: "var(--color-soil-700)",
        }}
      >
        {rank}
      </div>
      <div className="text-2xl select-none shrink-0" aria-hidden="true">{emoji}</div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-soil-700 truncate">{name}</div>
        <div className="flex flex-wrap gap-1 mt-0.5">
          {seasons.map((s) => (
            <SeasonBadge key={s} season={s} />
          ))}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="font-bold tabnum" style={{ color: "var(--color-leaf-600)" }}>{primary}</div>
        <div className="t-caption">{secondary}</div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-center rounded-md py-1.5 px-2" style={{ background: "var(--color-cream-200)" }}>
      <div className="t-label">{label}</div>
      <div className="font-bold tabnum text-soil-700">{value}</div>
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

function seasonRu(s: Season | "all"): string {
  return (
    {
      all: "все",
      spring: "Весна",
      summer: "Лето",
      fall: "Осень",
      winter: "Зима",
      any: "Многосезонные",
    } as const
  )[s];
}
