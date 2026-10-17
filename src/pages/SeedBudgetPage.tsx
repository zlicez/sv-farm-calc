import { useEffect, useMemo } from "react";
import { CROPS, findCrop } from "@/data/crops";
import { useFarm, numericInput, SEASON_LABELS } from "@/app/FarmContext";
import { FarmFactors } from "@/components/farm/FarmFactors";
import { usePersistentState } from "@/lib/utils/storage";
import { calcSeedBudget } from "@/lib/formulas/seedBudget";
import {
  availableFarmPlots,
  availableSeedOffer,
} from "@/lib/formulas/farmPlanner";
import type { ProcessingType, Season } from "@/types/crop";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { Select, Toggle } from "@/components/ui/Select";
import { CropSelect } from "@/components/ui/CropSelect";
import { GameIcon } from "@/components/ui/GameIcon";
import { NumberField } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { gold, goldPerDay, plotCount } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/csv";
import { ArrowUpRight, Download } from "lucide-react";

const SEASONS = ["spring", "summer", "fall", "winter"];
const SEASON_FORMS = ["весны", "лета", "осени", "зимы"];
function farmDate(day: number | null, calendarSeason: string, year: number) {
  if (day === null) return "—";
  const seasonIndex = Math.max(0, SEASONS.indexOf(calendarSeason));
  const offset = Math.floor((day - 1) / 28);
  const actualYear = year + Math.floor((seasonIndex + offset) / 4);
  return `${((day - 1) % 28) + 1} ${SEASON_FORMS[(seasonIndex + offset) % 4]}${actualYear !== year ? `, год ${actualYear}` : ""}`;
}
export function SeedBudgetPage() {
  const { farm, updateFarm, plantings } = useFarm();
  const date = (day: number | null) =>
    farmDate(day, farm.calendarSeason, farm.year);
  const { budget, season, plantDay, plots, processing, year } = farm;
  const freePlots = availableFarmPlots(farm, plantings);
  const [cropId, setCropId] = usePersistentState<string>(
    "stardew-farm:budget:crop",
    "auto",
    (value): value is string =>
      typeof value === "string" && (value === "auto" || !!findCrop(value)),
  );
  const [considerRegrowth, setConsiderRegrowth] = usePersistentState(
    "stardew-farm:budget:regrowth",
    true,
    (value): value is boolean => typeof value === "boolean",
  );
  const greenhouse = season === "any";
  const horizonDays = greenhouse ? 112 : 29 - plantDay;
  const inputs = useMemo(
    () => ({
      ...farm,
      cropId,
      seasonLength: 28,
      availablePlots: freePlots,
      considerRegrowth,
      greenhouse,
      horizonDays,
    }),
    [farm, cropId, freePlots, considerRegrowth, greenhouse, horizonDays],
  );
  const candidates = useMemo(
    () =>
      CROPS.filter(
        (crop) =>
          (greenhouse || crop.seasons.includes(season)) &&
          (crop.yearAvailable ?? 1) <= year &&
          crop.seedPrice > 0 &&
          crop.seedAvailability !== "found" &&
          (considerRegrowth || crop.regrowthDays === null) &&
          (processing === "raw" || crop.processing[processing].available) &&
          availableSeedOffer(crop.id, farm) !== null,
      ),
    [greenhouse, season, year, considerRegrowth, processing, farm],
  );
  useEffect(() => {
    if (cropId !== "auto" && !candidates.some((crop) => crop.id === cropId))
      setCropId("auto");
  }, [candidates, cropId, setCropId]);
  const alternatives = useMemo(
    () =>
      candidates
        .map((item) => ({
          crop: item,
          result: calcSeedBudget({ ...inputs, cropId: item.id }),
        }))
        .filter(
          (
            item,
          ): item is {
            crop: (typeof CROPS)[number];
            result: NonNullable<ReturnType<typeof calcSeedBudget>>;
          } => item.result !== null,
        )
        .sort((a, b) => b.result.profit.netProfit - a.result.profit.netProfit)
        .slice(0, 5),
    [candidates, inputs],
  );
  const result = useMemo(
    () =>
      cropId === "auto"
        ? (alternatives.find((item) => item.result.profit.netProfit > 0)
            ?.result ?? null)
        : candidates.some((item) => item.id === cropId)
          ? calcSeedBudget(inputs)
          : null,
    [cropId, alternatives, candidates, inputs],
  );
  const crop = result ? findCrop(result.cropId) : null;
  const openCalculator = () => {
    if (!result) return;
    updateFarm({
      cropId: result.cropId,
      calculatorPlots: result.plotsUsed,
      spanSeasons: false,
    });
    window.location.hash = "calculator";
  };
  const exportPlan = () => {
    if (!result || !crop) return;
    downloadCsv(
      "stardew-seed-plan.csv",
      ["Параметр", "Значение"],
      [
        ["Культура", crop.nameRu],
        ["Сезон", SEASON_LABELS[season]],
        ["День посадки", plantDay],
        ["Период (дни)", horizonDays],
        ["Бюджет (g)", budget],
        ["Грядок", result.plotsUsed],
        ["Семена для первой посадки", result.plotsUsed],
        ["Семена для повторных посадок", result.seedsToBuy - result.plotsUsed],
        ["Стоимость семян (g)", result.profit.seedCostTotal],
        ["Удобрение", farm.fertilizer],
        ["Стоимость удобрений (g)", result.profit.fertilizerCostTotal],
        ["Резерв на план (g)", result.budgetSpent],
        ["Свободный остаток (g)", result.budgetLeft],
        ["Качество", farm.qualityMode],
        ["Банок", farm.jars],
        ["Бочек", farm.kegs],
        ["Выручка (g)", result.profit.revenueTotal],
        ["Чистая прибыль (g)", result.profit.netProfit],
        ["Первый доход", result.profit.firstIncomeDay],
        ["Дни сборов", result.profit.harvestDays.join(", ")],
        ["Канал продажи", processing],
      ],
    );
  };

  return (
    <div className="grid gap-5">
      <header className="page-header">
        <h1 className="t-display">План закупки</h1>
      </header>
      <div className="planner-grid grid gap-5 lg:grid-cols-[minmax(280px,350px)_minmax(0,1fr)] items-start">
        <Card>
          <div className="grid gap-4">
            <NumberField
              label="Бюджет"
              unit="g"
              min={0}
              max={100000000}
              step={50}
              value={budget}
              onChange={(e) =>
                updateFarm({
                  budget: numericInput(e.target.value, 0, 100000000),
                })
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Сезон / место"
                value={season}
                onChange={(e) => {
                  updateFarm({ season: e.target.value as Season });
                  setCropId("auto");
                }}
              >
                {Object.entries(SEASON_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
              <NumberField
                label="День посадки"
                min={1}
                max={28}
                value={plantDay}
                onChange={(e) =>
                  updateFarm({ plantDay: numericInput(e.target.value, 1, 28) })
                }
              />
              <NumberField
                label="Всего грядок"
                unit="шт."
                min={0}
                max={10000}
                value={plots}
                onChange={(e) =>
                  updateFarm({ plots: numericInput(e.target.value, 0, 10000) })
                }
              />
              <NumberField
                label="Год"
                min={1}
                max={99}
                value={year}
                onChange={(e) =>
                  updateFarm({ year: numericInput(e.target.value, 1, 99) })
                }
              />
            </div>
            {freePlots !== plots && (
              <p className="t-caption">
                Свободно: {plotCount(freePlots)} из {plots}
              </p>
            )}
            <CropSelect
              label="Культура"
              value={cropId}
              crops={candidates}
              autoLabel="Максимальная прибыль"
              optionLabel={(item) =>
                `${item.nameRu} · ${gold(availableSeedOffer(item.id, farm)?.price ?? item.seedPrice)}`
              }
              onChange={(e) => setCropId(e.target.value)}
            />
            <Select
              label="Способ продажи"
              value={processing}
              onChange={(e) =>
                updateFarm({ processing: e.target.value as ProcessingType })
              }
            >
              <option value="raw">Продать урожай</option>
              <option value="preservesJar">Банки ({farm.jars})</option>
              <option value="keg">Бочки ({farm.kegs})</option>
            </Select>
            <Toggle
              label="Включать повторный урожай"
              checked={considerRegrowth}
              onChange={setConsiderRegrowth}
            />
            <details className="manager-details">
              <summary>Удобрения, качество и машины</summary>
              <div className="mt-4">
                <FarmFactors />
              </div>
            </details>
          </div>
        </Card>
        <div className="grid gap-4 min-w-0" aria-live="polite">
          {result && crop ? (
            <>
              <Card
                variant={result.profit.netProfit < 0 ? "warning" : "accent"}
                className="budget-summary"
              >
                <div className="flex items-start gap-3">
                  <span className="text-4xl" aria-hidden="true">
                    <GameIcon id={crop.id} size={48} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="t-h1">{crop.nameRu}</h2>
                    <p className="t-caption mt-1">
                      {plotCount(result.plotsUsed)} · {result.profit.harvests}{" "}
                      сборов ·{" "}
                      {greenhouse ? `${horizonDays} дней` : "до конца сезона"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="t-caption">Прогноз прибыли</p>
                    <div
                      className={`t-h1 tabnum mt-1 ${result.profit.netProfit < 0 ? "text-berry-600" : "text-leaf-700"}`}
                    >
                      {gold(result.profit.netProfit)}
                    </div>
                  </div>
                  <b className="tabnum">
                    {goldPerDay(result.profit.profitPerDay)}
                  </b>
                </div>
                <p className="t-caption mt-3">
                  <b>Семена:</b>{" "}
                  {availableSeedOffer(crop.id, farm)?.merchant ??
                    crop.seedSource}{" "}
                  · {gold(result.profit.seedCostTotal / result.seedsToBuy)} /
                  шт.
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button
                    onClick={openCalculator}
                    size="sm"
                    iconRight={<ArrowUpRight size={15} />}
                  >
                    Расчёт посадки
                  </Button>
                  <Button
                    onClick={exportPlan}
                    tone="ghost"
                    size="sm"
                    iconLeft={<Download size={15} />}
                    aria-label="Скачать план закупки в CSV"
                  >
                    Скачать CSV
                  </Button>
                </div>
              </Card>
              {result.profit.warnings.some(
                (warning) => !warning.includes("машины или срок"),
              ) && (
                <Alert tone="warning">
                  <ul className="list-disc pl-4 space-y-1">
                    {result.profit.warnings
                      .filter((warning) => !warning.includes("машины или срок"))
                      .map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                  </ul>
                </Alert>
              )}
              <Card title="Семена и удобрения">
                <div className="calc-ledger">
                  <div className="ledger-row">
                    <span>Семена для первой посадки</span>
                    <b>
                      {result.plotsUsed} шт. ·{" "}
                      {gold(
                        result.profit.seedCostTotal /
                          result.profit.seedPurchases,
                      )}
                    </b>
                  </div>
                  {result.seedsToBuy > result.plotsUsed && (
                    <div className="ledger-row">
                      <span>Семена для повторных посадок</span>
                      <b>
                        {result.seedsToBuy - result.plotsUsed} шт. ·{" "}
                        {gold(
                          result.profit.seedCostTotal -
                            result.profit.seedCostTotal /
                              result.profit.seedPurchases,
                        )}
                      </b>
                    </div>
                  )}
                  <div className="ledger-row">
                    <span>Удобрения</span>
                    <b>{gold(result.profit.fertilizerCostTotal)}</b>
                  </div>
                  <div className="ledger-row">
                    <span>Резерв на весь план</span>
                    <b className="tabnum">{gold(result.budgetSpent)}</b>
                  </div>
                  <div className="ledger-row">
                    <span>Свободный остаток</span>
                    <b className="tabnum">{gold(result.budgetLeft)}</b>
                  </div>
                </div>
              </Card>
              <Card title="Прогноз урожая и дохода">
                <div className="calc-ledger">
                  <div className="ledger-row">
                    <span>Дни сборов</span>
                    <b>
                      {result.profit.harvestDays
                        .map((day) => date(day))
                        .join(" · ")}
                    </b>
                  </div>
                  <div className="ledger-row">
                    <span>Первый доход</span>
                    <b>{date(result.profit.firstIncomeDay)}</b>
                  </div>
                  <div className="ledger-row">
                    <span>Окупаемость</span>
                    <b>{date(result.profit.breakEvenDay)}</b>
                  </div>
                  <div className="ledger-row">
                    <span>Продуктов по расчёту</span>
                    <b>
                      {Number(
                        result.profit.processedUnits.toFixed(1),
                      ).toLocaleString("ru-RU")}{" "}
                      шт.
                    </b>
                  </div>
                  <div className="ledger-row">
                    <span>Урожая на продажу</span>
                    <b>
                      {Number(
                        result.profit.rawUnitsSold.toFixed(1),
                      ).toLocaleString("ru-RU")}{" "}
                      шт.
                    </b>
                  </div>
                  <div className="ledger-row">
                    <span>Выручка</span>
                    <b>{gold(result.profit.revenueTotal)}</b>
                  </div>
                </div>
              </Card>
              {alternatives.length > 1 && (
                <Section title="Сравнить культуры">
                  <Card flush>
                    <ol className="recommendation-list divide-y divide-soil-200">
                      {alternatives.map(({ crop: item, result: option }) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setCropId(item.id)}
                            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-leaf-50 transition-colors"
                            style={
                              item.id === result.cropId
                                ? { background: "var(--color-leaf-50)" }
                                : undefined
                            }
                            aria-label={`Выбрать ${item.nameRu}`}
                            aria-pressed={item.id === result.cropId}
                          >
                            <span className="text-2xl" aria-hidden="true">
                              <GameIcon id={item.id} size={32} />
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-soil-800">
                                {item.nameRu}
                              </p>
                              <p className="t-caption mt-0.5">
                                {plotCount(option.plotsUsed)} · резерв{" "}
                                {gold(option.budgetSpent)}
                              </p>
                            </div>
                            <b className="text-leaf-700 tabnum">
                              {gold(option.profit.netProfit)}
                            </b>
                            <ArrowUpRight size={15} />
                          </button>
                        </li>
                      ))}
                    </ol>
                  </Card>
                </Section>
              )}
              <details className="t-caption">
                <summary className="cursor-pointer">Условия закупки</summary>
                <p className="mt-2">
                  Бюджет резервирует все семена и удобрения на период. Машины
                  ограничивают переработку. Их покупка не включена.
                </p>
                {result.profit.warnings
                  .filter((warning) => warning.includes("машины или срок"))
                  .map((warning) => (
                    <p className="mt-2" key={warning}>
                      {warning}
                    </p>
                  ))}
              </details>
            </>
          ) : (
            <EmptyState
              icon={<GameIcon id="seeds" size={48} />}
              title={
                freePlots === 0
                  ? plots === 0
                    ? "Укажите число грядок"
                    : "Все грядки заняты"
                  : budget === 0
                    ? "Укажите бюджет"
                    : "Нет доступной закупки"
              }
              description={
                freePlots === 0
                  ? "Добавьте или освободите грядки на странице фермы."
                  : budget === 0
                    ? "Сумма нужна для покупки семян и удобрений."
                    : "Проверьте день, бюджет, доступ к магазинам и выбранную культуру."
              }
              action={
                <div className="grid justify-items-center gap-2">
                  <Button
                    tone="primary-light"
                    size="sm"
                    aria-describedby={
                      freePlots === 0 ? undefined : "budget-reset-result"
                    }
                    title={
                      freePlots === 0
                        ? undefined
                        : `День 1, бюджет ${gold(Math.max(1000, budget))}, продажа урожая, автоматический выбор культуры`
                    }
                    onClick={() => {
                      if (freePlots === 0) {
                        window.location.hash = "dashboard";
                        return;
                      }
                      updateFarm({
                        plantDay: 1,
                        budget: Math.max(1000, budget),
                        processing: "raw",
                      });
                      setCropId("auto");
                    }}
                  >
                    {freePlots === 0 ? "К ферме" : "Сбросить расчёт"}
                  </Button>
                  {freePlots !== 0 && (
                    <p id="budget-reset-result" className="t-caption max-w-sm">
                      День 1 · бюджет {gold(Math.max(1000, budget))} · продажа
                      урожая · автовыбор культуры
                    </p>
                  )}
                </div>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
