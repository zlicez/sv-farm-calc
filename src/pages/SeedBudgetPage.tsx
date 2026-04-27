import { useMemo, useState } from "react";
import { CROPS, findCrop } from "@/data/crops";
import { calcSeedBudget } from "@/lib/formulas/seedBudget";
import type { ProcessingType, Season } from "@/types/crop";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { Stat } from "@/components/ui/Stat";
import { Select, Toggle } from "@/components/ui/Select";
import { NumberField } from "@/components/ui/Input";
import { Pill, SeasonBadge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { dayLabel, gold, goldPerDay, pct } from "@/lib/utils/format";
import { Wallet, Calculator, Sliders, ChevronDown } from "lucide-react";

export function SeedBudgetPage() {
  const [budget, setBudget] = useState(1000);
  const [season, setSeason] = useState<Season>("spring");
  const [plantDay, setPlantDay] = useState(1);
  const [seasonLength, setSeasonLength] = useState(28);
  const [plots, setPlots] = useState(50);
  const [cropId, setCropId] = useState<string | "auto">("auto");
  const [tiller, setTiller] = useState(true);
  const [artisan, setArtisan] = useState(false);
  const [processing, setProcessing] = useState<ProcessingType>("raw");
  const [considerRegrowth, setConsiderRegrowth] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const result = useMemo(
    () =>
      calcSeedBudget({
        budget,
        season,
        plantDay,
        seasonLength,
        availablePlots: plots,
        cropId,
        tillerBonus: tiller,
        artisanBonus: artisan,
        processing,
        considerRegrowth,
      }),
    [budget, season, plantDay, seasonLength, plots, cropId, tiller, artisan, processing, considerRegrowth],
  );

  const crop = result ? findCrop(result.cropId) : null;

  const alternatives = useMemo(() => {
    return CROPS.filter((c) => c.seasons.includes(season) || c.seasons.includes("any"))
      .filter((c) => (considerRegrowth ? true : c.regrowthDays === null))
      .map((c) => {
        const r = calcSeedBudget({
          budget,
          season,
          plantDay,
          seasonLength,
          availablePlots: plots,
          cropId: c.id,
          tillerBonus: tiller,
          artisanBonus: artisan,
          processing,
          considerRegrowth,
        });
        return r ? { id: c.id, r } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b!.r.profit.netProfit - a!.r.profit.netProfit)
      .slice(0, 5)
      .map((x) => x!);
  }, [budget, season, plantDay, seasonLength, plots, tiller, artisan, processing, considerRegrowth]);

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="t-display flex items-center gap-2">
          <Wallet /> Закупка семян под бюджет
        </h1>
        <p className="t-body mt-1 max-w-prose">
          Введите бюджет — приложение само подберёт самую прибыльную культуру для сезона
          и покажет, сколько семян купить и сколько вы заработаете.
        </p>
      </header>

      <div className="grid lg:grid-cols-[420px_1fr] gap-4 items-start">
        {/* ─── Inputs ─── */}
        <Card title="Параметры" icon={<Calculator size={18} />}>
          <div className="grid gap-3">
            {/* Главное — бюджет и сезон */}
            <NumberField
              label="Бюджет"
              unit="g"
              min={0}
              value={budget}
              onChange={(e) => setBudget(Math.max(0, +e.target.value || 0))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Сезон"
                value={season}
                onChange={(e) => setSeason(e.target.value as Season)}
              >
                <option value="spring">🌱 Весна</option>
                <option value="summer">☀️ Лето</option>
                <option value="fall">🍂 Осень</option>
                <option value="any">🏝️ Многосезонные</option>
              </Select>
              <NumberField
                label="Площадь"
                min={1}
                value={plots}
                onChange={(e) => setPlots(Math.max(1, +e.target.value || 1))}
                unit="клеток"
              />
            </div>

            <Select
              label="Культура"
              value={cropId}
              onChange={(e) => setCropId(e.target.value)}
              hint="«Авто» — выбрать самую выгодную."
            >
              <option value="auto">🤖 Авто (лучший вариант)</option>
              {CROPS.filter((c) => c.seasons.includes(season) || c.seasons.includes("any")).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.nameRu}
                </option>
              ))}
            </Select>

            {/* Advanced — раскрывающийся блок */}
            <details
              className="rounded-md border-2 border-dashed border-soil-200 px-3 py-2"
              open={advancedOpen}
              onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)}
            >
              <summary className="flex items-center gap-2 cursor-pointer select-none font-semibold text-soil-700">
                <Sliders size={14} />
                Продвинутые параметры
                <ChevronDown
                  size={14}
                  className="ml-auto transition-transform"
                  style={{ transform: advancedOpen ? "rotate(180deg)" : undefined }}
                />
              </summary>
              <div className="grid gap-3 mt-3">
                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    label="День сезона"
                    min={1}
                    max={28 * 4}
                    value={plantDay}
                    onChange={(e) => setPlantDay(Math.max(1, +e.target.value || 1))}
                  />
                  <NumberField
                    label="Длина сезона"
                    min={1}
                    value={seasonLength}
                    onChange={(e) => setSeasonLength(Math.max(1, +e.target.value || 28))}
                    unit="дн."
                  />
                </div>
                <Select
                  label="Канал продажи"
                  value={processing}
                  onChange={(e) => setProcessing(e.target.value as ProcessingType)}
                >
                  <option value="raw">Обычная продажа</option>
                  <option value="preservesJar">Банка</option>
                  <option value="keg">Бочка</option>
                </Select>
                <Toggle
                  label="Учитывать повторные урожаи"
                  checked={considerRegrowth}
                  onChange={setConsiderRegrowth}
                  hint="Выкл. — только однолетние культуры."
                />
                <Toggle label="Земледелец (+10%)" checked={tiller} onChange={setTiller} />
                <Toggle label="Ремесленник (+40%)" checked={artisan} onChange={setArtisan} />
              </div>
            </details>
          </div>
        </Card>

        {/* ─── Result ─── */}
        <div className="grid gap-4">
          {result && crop ? (
            <>
              <Card variant="accent">
                <div className="flex flex-wrap items-start gap-4">
                  <span className="text-5xl select-none" aria-hidden="true">{crop.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="t-label" style={{ color: "var(--color-leaf-600)" }}>
                      Лучший выбор
                    </div>
                    <h2 className="t-h1 mt-1">{crop.nameRu}</h2>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      {crop.seasons.map((s) => (
                        <SeasonBadge key={s} season={s} />
                      ))}
                      <Pill tone="leaf">Семя {gold(crop.seedPrice)}</Pill>
                      {result.limitedBy === "budget" && (
                        <Pill tone="warning">⚠️ Упёрлось в бюджет</Pill>
                      )}
                      {result.limitedBy === "plots" && (
                        <Pill tone="info">📐 Упёрлось в площадь</Pill>
                      )}
                    </div>
                    <p className="t-caption mt-2">{result.reason}</p>
                  </div>
                  <div className="text-right shrink-0 ml-auto">
                    <div className="t-label">Прибыль</div>
                    <div
                      className="text-4xl font-extrabold tabnum leading-none mt-1"
                      style={{ color: "var(--color-success)" }}
                    >
                      {gold(result.profit.netProfit)}
                    </div>
                    <div className="t-caption mt-1">{goldPerDay(result.profit.profitPerDay)}</div>
                  </div>
                </div>
              </Card>

              {result.profit.warnings.length > 0 && (
                <Alert tone="warning">
                  <ul className="list-disc pl-4 space-y-0.5">
                    {result.profit.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              <Section title="План закупки">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Stat label="Купить семян" value={result.seedsToBuy} tone="good" emphasized />
                  <Stat label="Занять клеток" value={result.plotsUsed} />
                  <Stat label="Потратить" value={gold(result.budgetSpent)} />
                  <Stat label="Останется" value={gold(result.budgetLeft)} />
                </div>
              </Section>

              <Section title="Прогноз прибыли">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Stat label="Сборов" value={result.profit.harvests} />
                  <Stat label="Дней роста" value={result.profit.totalGrowthDays || "—"} />
                  <Stat label="Выручка" value={gold(result.profit.revenueTotal)} />
                  <Stat label="ROI" value={pct(result.profit.roiPercent, 0)} hint={result.profit.seedCostTotal === 0 ? "семена бесплатные" : undefined} />
                  <Stat label="Первый доход" value={dayLabel(result.profit.firstIncomeDay, seasonLength)} />
                  <Stat label="Окупаемость" value={dayLabel(result.profit.breakEvenDay, seasonLength)} tone="info" />
                </div>
              </Section>

              {alternatives.length > 1 && (
                <Section title="Альтернативы того же бюджета" description="Топ-5 по чистой прибыли.">
                  <Card flush>
                    <ol className="divide-y divide-soil-200">
                      {alternatives.map(({ id, r }, i) => {
                        const c = findCrop(id)!;
                        const isBest = id === result.cropId;
                        return (
                          <li
                            key={id}
                            className="px-4 py-3 flex items-center gap-3"
                            style={isBest ? { background: "var(--color-leaf-50)" } : undefined}
                          >
                            <span className="w-6 t-label">{i + 1}.</span>
                            <span className="text-xl select-none" aria-hidden="true">{c.icon}</span>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-soil-700 truncate flex items-center gap-2">
                                {c.nameRu}
                                {isBest && <Pill tone="success">★ выбран</Pill>}
                              </div>
                              <div className="t-caption">
                                {r.seedsToBuy} семян · {gold(r.budgetSpent)}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-bold tabnum" style={{ color: "var(--color-leaf-600)" }}>
                                {gold(r.profit.netProfit)}
                              </div>
                              <div className="t-caption">{goldPerDay(r.profit.profitPerDay)}</div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </Card>
                </Section>
              )}
            </>
          ) : (
            <Alert tone="warning" title="Ничего не подобралось">
              На бюджет {gold(budget)} в сезоне «{season}» нет подходящих культур. Увеличьте
              бюджет или попробуйте другой сезон.
            </Alert>
          )}
        </div>
      </div>
    </div>
  );
}
