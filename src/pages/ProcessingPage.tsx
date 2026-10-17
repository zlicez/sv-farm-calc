import { useMemo, useState } from "react";
import { CROPS, findCrop } from "@/data/crops";
import { compareProcessing } from "@/lib/formulas/processingProfit";
import { simulateProcessing } from "@/lib/formulas/machineSchedule";
import { useFarm, numericInput } from "@/app/FarmContext";
import { FarmFactors } from "@/components/farm/FarmFactors";
import { usePersistentState } from "@/lib/utils/storage";
import type { ProcessingType, Season } from "@/types/crop";
import type { CropQuality, ProcessingStrategy } from "@/types/farm";
import type {
  ProcessingComparison,
  ProcessingOption,
} from "@/types/calculator";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { CropSelect } from "@/components/ui/CropSelect";
import { GameIcon } from "@/components/ui/GameIcon";
import { NumberField } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { gold } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/csv";
import { gameDateLabel, gameTimeLabel } from "@/lib/utils/gameDate";
import { Search, Download, ArrowUpRight } from "lucide-react";

type Metric = "price" | "machine";
type MachineFilter = "all" | "preservesJar" | "keg";
const QUALITY_LABELS: Record<CropQuality, string> = {
  normal: "Обычное",
  silver: "Серебро",
  gold: "Золото",
  iridium: "Иридий",
};
const quantity = (value: number) =>
  Number(value.toFixed(1)).toLocaleString("ru-RU");
const CHANNEL_LABELS: Record<ProcessingType, string> = {
  raw: "Урожай",
  preservesJar: "Банка",
  keg: "Бочка",
};

function bestChannel(
  cmp: ProcessingComparison,
  metric: Metric,
  machine: MachineFilter,
): ProcessingType {
  if (machine !== "all")
    return cmp[machine]?.profitPerUnit && cmp[machine]!.profitPerUnit > 0
      ? machine
      : "raw";
  return metric === "price" ? cmp.bestByAbsolute : cmp.bestByProfitPerDay;
}

export function ProcessingPage() {
  const { farm, updateFarm, harvestedLots } = useFarm();
  const [stockSource, setStockSource] = useState<"tracked" | "manual">(() =>
    harvestedLots.some((lot) => lot.cropId === farm.cropId)
      ? "tracked"
      : "manual",
  );
  const date = (day: number | null) =>
    day === null ? "—" : gameDateLabel(day, farm.calendarSeason, farm.year);
  const [query, setQuery] = usePersistentState(
    "stardew-farm:processing:query",
    "",
    (value): value is string => typeof value === "string",
  );
  const [metric, setMetric] = usePersistentState<Metric>(
    "stardew-farm:processing:metric",
    "machine",
    (value): value is Metric => value === "price" || value === "machine",
  );
  const [machine, setMachine] = usePersistentState<MachineFilter>(
    "stardew-farm:processing:filter",
    "all",
    (value): value is MachineFilter =>
      value === "all" || value === "preservesJar" || value === "keg",
  );
  const [allSeasons, setAllSeasons] = usePersistentState(
    "stardew-farm:processing:all-seasons",
    false,
    (value): value is boolean => typeof value === "boolean",
  );
  const [stockUnits, setStockUnits] = usePersistentState(
    "stardew-farm:processing:stock",
    100,
    (value): value is number =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 100000,
  );
  const [stockQuality, setStockQuality] = usePersistentState<CropQuality>(
    "stardew-farm:processing:stock-quality",
    "normal",
    (value): value is CropQuality =>
      typeof value === "string" && Object.hasOwn(QUALITY_LABELS, value),
  );
  const [windowDays, setWindowDays] = usePersistentState(
    "stardew-farm:processing:window",
    28,
    (value): value is number =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 112,
  );
  const [strategy, setStrategy] = usePersistentState<ProcessingStrategy>(
    "stardew-farm:processing:strategy",
    "auto",
    (value): value is ProcessingStrategy =>
      value === "auto" ||
      value === "raw" ||
      value === "preservesJar" ||
      value === "keg",
  );
  const season = allSeasons ? "all" : farm.season;
  const selectedCrop = findCrop(farm.cropId)!;
  const deadlineDay = farm.plantDay + windowDays - 1;
  const trackedCounts: Record<CropQuality, number> = {
    normal: 0,
    silver: 0,
    gold: 0,
    iridium: 0,
  };
  for (const lot of harvestedLots)
    if (lot.cropId === farm.cropId) trackedCounts[lot.quality] += lot.units;
  const trackedUnits = Object.values(trackedCounts).reduce(
    (sum, units) => sum + units,
    0,
  );
  const trackedStock = (Object.keys(QUALITY_LABELS) as CropQuality[])
    .filter((quality) => trackedCounts[quality] > 0)
    .map((quality) => ({
      cropId: farm.cropId,
      day: farm.plantDay,
      quality,
      units: trackedCounts[quality],
      sourceId: `stock:${farm.cropId}`,
    }));
  const stock =
    stockSource === "tracked"
      ? trackedStock
      : [
          {
            cropId: farm.cropId,
            day: farm.plantDay,
            quality: stockQuality,
            units: stockUnits,
          },
        ];
  const totalStockUnits = stock.reduce((sum, lot) => sum + lot.units, 0);
  const machineInputs = { ...farm, startDay: farm.plantDay, deadlineDay };
  const plan = simulateProcessing(stock, { ...machineInputs, strategy });
  const rawSale = simulateProcessing(stock, {
    ...machineInputs,
    strategy: "raw",
  });

  const rows = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("ru");
    const optionValue = (option: ProcessingOption | null) =>
      option
        ? metric === "price"
          ? option.pricePerUnit / option.inputQuantity
          : option.profitPerDayPerMachine
        : 0;
    return CROPS.filter(
      (crop) =>
        season === "all" || season === "any" || crop.seasons.includes(season),
    )
      .filter(
        (crop) =>
          !search ||
          `${crop.nameRu} ${crop.nameEn}`
            .toLocaleLowerCase("ru")
            .includes(search),
      )
      .map((crop) => ({
        crop,
        cmp: compareProcessing(
          crop.id,
          farm.tillerBonus,
          farm.artisanBonus,
          farm,
        )!,
      }))
      .filter(({ cmp }) => machine === "all" || cmp[machine] !== null)
      .sort((a, b) => {
        const maxValue = (cmp: ProcessingComparison) =>
          machine === "all"
            ? Math.max(...[cmp.raw, cmp.preservesJar, cmp.keg].map(optionValue))
            : optionValue(cmp[machine]);
        return (
          maxValue(b.cmp) - maxValue(a.cmp) ||
          a.crop.nameRu.localeCompare(b.crop.nameRu, "ru")
        );
      });
  }, [query, season, machine, metric, farm]);
  const exportQueue = () =>
    downloadCsv(
      "stardew-processing-queue.csv",
      [
        "Культура",
        "Машина",
        "Качество сырья",
        "Сырьё (шт.)",
        "Продукты (шт.)",
        "Загрузка",
        "Готово",
        "Машин (шт.)",
        "Выручка (g)",
      ],
      plan.batches.map((batch) => [
        selectedCrop.nameRu,
        CHANNEL_LABELS[batch.type],
        batch.quality === "mixed" ? "Смешанное" : QUALITY_LABELS[batch.quality],
        batch.inputUnits,
        batch.units,
        `${date(batch.startDay)} ${gameTimeLabel(batch.startMinute)}`,
        `${date(batch.readyDay)} ${gameTimeLabel(batch.readyMinute)}`,
        batch.machineCount,
        batch.revenue,
      ]),
    );
  const exportReference = () =>
    downloadCsv(
      "stardew-processing.csv",
      [
        "Культура",
        "Канал",
        "Продукт",
        "Сырья на продукт",
        "Цена (g)",
        "Время (дни)",
        "Доп. прибыль / машина / день (g)",
      ],
      rows.flatMap(({ crop, cmp }) =>
        [cmp.raw, cmp.preservesJar, cmp.keg]
          .filter((option): option is ProcessingOption => option !== null)
          .map((option) => [
            crop.nameRu,
            CHANNEL_LABELS[option.type],
            option.productName,
            option.inputQuantity,
            option.pricePerUnit,
            Number(option.processingDays.toFixed(3)),
            Number(option.profitPerDayPerMachine.toFixed(2)),
          ]),
      ),
    );
  const resetFilters = () => {
    setQuery("");
    setMachine("all");
    setAllSeasons(true);
  };
  const openCalculator = (cropId: string, processing: ProcessingType) => {
    const crop = findCrop(cropId)!;
    updateFarm({
      cropId,
      processing,
      season:
        farm.season === "any" || crop.seasons.includes(farm.season)
          ? farm.season
          : crop.seasons[0],
    });
    window.location.hash = "calculator";
  };

  return (
    <div className="grid gap-5">
      <header className="page-header">
        <h1 className="t-display">План переработки</h1>
        <Button
          tone="primary-light"
          size="sm"
          iconLeft={<Download size={15} />}
          onClick={exportQueue}
          disabled={!plan.batches.length}
          aria-label="Скачать очередь переработки в CSV"
        >
          Очередь CSV
        </Button>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(280px,350px)_minmax(0,1fr)] items-start">
        <Card title="Урожай для расчёта">
          <div className="grid gap-4">
            <CropSelect
              label="Культура"
              value={farm.cropId}
              crops={CROPS}
              onChange={(e) => {
                const cropId = e.target.value;
                updateFarm({ cropId });
                setStockSource(
                  harvestedLots.some((lot) => lot.cropId === cropId)
                    ? "tracked"
                    : "manual",
                );
              }}
            />
            <Select
              label="Источник урожая"
              value={stockSource}
              onChange={(e) =>
                setStockSource(e.target.value as "tracked" | "manual")
              }
            >
              <option value="tracked" disabled={trackedUnits === 0}>
                Запас фермы · {trackedUnits.toLocaleString("ru-RU")} шт.
              </option>
              <option value="manual">Задать для расчёта</option>
            </Select>
            <p className="t-caption">Расчёт не меняет запас фермы.</p>
            {stockSource === "tracked" && (
              <dl className="grid grid-cols-2 gap-3">
                {(Object.keys(QUALITY_LABELS) as CropQuality[]).map(
                  (quality) => (
                    <div key={quality}>
                      <dt className="t-caption">{QUALITY_LABELS[quality]}</dt>
                      <dd className="tabnum font-semibold">
                        {trackedCounts[quality].toLocaleString("ru-RU")} шт.
                      </dd>
                    </div>
                  ),
                )}
              </dl>
            )}
            <div className="grid grid-cols-2 gap-3">
              {stockSource === "manual" && (
                <>
                  <NumberField
                    label="Количество"
                    unit="шт."
                    min={0}
                    max={100000}
                    value={stockUnits}
                    onChange={(e) =>
                      setStockUnits(numericInput(e.target.value, 0, 100000))
                    }
                  />
                  <Select
                    label="Качество урожая"
                    value={stockQuality}
                    onChange={(e) =>
                      setStockQuality(e.target.value as CropQuality)
                    }
                  >
                    {Object.entries(QUALITY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </>
              )}
              <NumberField
                label="День загрузки"
                min={1}
                max={28}
                value={farm.plantDay}
                onChange={(e) =>
                  updateFarm({ plantDay: numericInput(e.target.value, 1, 28) })
                }
              />
              <NumberField
                label="Дней на переработку"
                min={1}
                max={112}
                value={windowDays}
                onChange={(e) =>
                  setWindowDays(numericInput(e.target.value, 1, 112))
                }
              />
            </div>
            <Select
              label="Способ переработки"
              value={strategy}
              onChange={(e) =>
                setStrategy(e.target.value as ProcessingStrategy)
              }
            >
              <option value="auto">Выбрать автоматически</option>
              <option value="raw">Продать урожай</option>
              <option value="preservesJar">Банки</option>
              <option value="keg">Бочки</option>
            </Select>
            <details
              className="manager-details"
              open={!farm.jars && !farm.kegs}
            >
              <summary>
                Банки {farm.jars} · Бочки {farm.kegs}
              </summary>
              <div className="mt-4">
                <FarmFactors variant="compact" />
              </div>
            </details>
          </div>
        </Card>
        <div className="grid gap-4 min-w-0" aria-live="polite">
          <Card
            variant="accent"
            title={selectedCrop.nameRu}
            icon={<GameIcon id={selectedCrop.id} size={32} />}
          >
            <div className="flex flex-wrap justify-between items-end gap-3">
              <div>
                <span className="t-caption block">
                  Прогноз выручки до {date(deadlineDay)}
                </span>
                <strong className="t-h1 tabnum">
                  {gold(plan.revenueTotal)}
                </strong>
              </div>
              <div className="text-right">
                <span className="t-caption block">
                  Дополнительно к продаже урожая
                </span>
                <b className="text-leaf-700 tabnum">
                  +{gold(plan.revenueTotal - rawSale.revenueTotal)}
                </b>
              </div>
            </div>
            <div className="calc-ledger mt-3">
              <div className="ledger-row">
                <span>Переработать</span>
                <b>
                  {quantity(plan.processedInputUnits)} шт. →{" "}
                  {quantity(plan.processedUnits)} продуктов
                </b>
              </div>
              <div className="ledger-row">
                <span>Продать урожай</span>
                <b>
                  {quantity(plan.rawUnitsSold)} шт. · {gold(plan.rawRevenue)}
                </b>
              </div>
              <div className="ledger-row">
                <span>Последний доход</span>
                <b>{date(plan.receipts.at(-1)?.day ?? null)}</b>
              </div>
            </div>
          </Card>
          <Card title="Загрузка машин">
            <div className="calc-ledger">
              {(["preservesJar", "keg"] as const).map((type) => (
                <div className="ledger-row" key={type}>
                  <span className="inline-flex items-center gap-2">
                    <GameIcon id={type} />
                    {type === "keg" ? "Бочки" : "Банки"}
                  </span>
                  <b>
                    {plan.machineUsage[type].used} /{" "}
                    {plan.machineUsage[type].available} · загрузка{" "}
                    {Math.round(plan.machineUsage[type].utilization * 100)}%
                  </b>
                </div>
              ))}
            </div>
          </Card>
          {plan.batches.length > 0 ? (
            <Card flush>
              <div className="overflow-x-auto">
                <table className="farm-table">
                  <caption className="sr-only">
                    Прогноз очереди переработки
                  </caption>
                  <thead>
                    <tr>
                      <th>Машины</th>
                      <th>Загрузка</th>
                      <th>Готово</th>
                      <th data-numeric="true">Продуктов</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.batches.map((batch, index) => (
                      <tr key={index}>
                        <td>
                          {batch.type === "keg" ? "Бочки" : "Банки"} ·{" "}
                          {batch.machineCount}
                        </td>
                        <td>
                          {date(batch.startDay)}
                          <span className="t-caption block">
                            {gameTimeLabel(batch.startMinute)}
                          </span>
                        </td>
                        <td>
                          {date(batch.readyDay)}
                          <span className="t-caption block">
                            {gameTimeLabel(batch.readyMinute)}
                          </span>
                        </td>
                        <td data-numeric="true">{quantity(batch.units)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card>
              <p className="t-caption">
                {totalStockUnits === 0
                  ? stockSource === "tracked"
                    ? "Добавьте урожай в запас на странице фермы."
                    : "Укажите количество урожая для расчёта."
                  : !farm.jars && !farm.kegs
                    ? "Укажите количество банок или бочек в параметрах."
                    : strategy === "raw"
                      ? "По расчёту весь урожай продаётся напрямую."
                      : "Переработка не повышает доход или не укладывается в срок. По расчёту весь урожай продаётся напрямую."}
              </p>
            </Card>
          )}
          <details className="t-caption">
            <summary className="cursor-pointer">Условия очереди</summary>
            <p className="mt-2">
              Первая загрузка — в 06:00. Занятые машины ждут освобождения.
              Готовые машины сразу загружаем заново. Остаток продаётся напрямую.
            </p>
          </details>
        </div>
      </div>
      <section className="grid gap-4">
        <h2 className="t-h2">Доходность сырья</h2>
        <Card className="table-toolbar">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_1fr]">
            <div>
              <label
                htmlFor="proc-search"
                className="block text-sm font-semibold text-soil-700 mb-1"
              >
                Культура
              </label>
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-soil-500"
                  aria-hidden="true"
                />
                <input
                  id="proc-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Название"
                  className="farm-input !pl-10"
                />
              </div>
            </div>
            <Select
              label="Сезон"
              value={season}
              onChange={(e) => {
                const next = e.target.value;
                setAllSeasons(next === "all");
                if (next !== "all") updateFarm({ season: next as Season });
              }}
            >
              <option value="all">Все</option>
              <option value="spring">Весна</option>
              <option value="summer">Лето</option>
              <option value="fall">Осень</option>
              <option value="winter">Зима</option>
              <option value="any">Теплица</option>
            </Select>
            <Select
              label="Машина"
              value={machine}
              onChange={(e) => setMachine(e.target.value as MachineFilter)}
            >
              <option value="all">Все</option>
              <option value="preservesJar">Банка</option>
              <option value="keg">Бочка</option>
            </Select>
            <Select
              label="Сравнивать"
              value={metric}
              onChange={(e) => setMetric(e.target.value as Metric)}
            >
              <option value="machine">Прибыль / машина / день</option>
              <option value="price">Цена / шт. сырья</option>
            </Select>
          </div>
          <div className="flex flex-wrap justify-between items-center gap-3 mt-3">
            <details className="t-caption">
              <summary className="cursor-pointer">Цены и расчёт</summary>
              <p className="mt-2">
                Профессии и качество — из параметров фермы. Дополнительная
                прибыль вычитает стоимость сырья. Таблица сравнивает одну
                машину.
              </p>
            </details>
            <div className="flex gap-2">
              {(query || machine !== "all") && (
                <Button tone="ghost" size="sm" onClick={resetFilters}>
                  Сбросить фильтры
                </Button>
              )}
              <Button
                tone="ghost"
                size="sm"
                onClick={exportReference}
                disabled={!rows.length}
                iconLeft={<Download size={14} />}
                aria-label="Скачать доходность переработки в CSV"
              >
                Скачать CSV
              </Button>
            </div>
          </div>
        </Card>
        {rows.length === 0 ? (
          <EmptyState
            icon={<GameIcon id="preservesJar" size={48} />}
            title="Культуры не найдены"
            description="Измените поиск или фильтры."
            action={
              <Button onClick={resetFilters} size="sm">
                Сбросить фильтры
              </Button>
            }
          />
        ) : (
          <>
            <Card flush className="processing-desktop hidden md:block">
              <div className="overflow-x-auto">
                <table className="farm-table">
                  <caption className="sr-only">
                    Цены и доходность переработки
                  </caption>
                  <thead>
                    <tr>
                      <th>Культура</th>
                      <th>Урожай</th>
                      <th>Банка</th>
                      <th>Бочка</th>
                      <th>
                        <span className="sr-only">Расчёт посадки</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ crop, cmp }) => {
                      const best = bestChannel(cmp, metric, machine);
                      return (
                        <tr key={crop.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <span className="text-2xl" aria-hidden="true">
                                <GameIcon id={crop.id} size={32} />
                              </span>
                              <b>{crop.nameRu}</b>
                            </div>
                          </td>
                          {[cmp.raw, cmp.preservesJar, cmp.keg].map(
                            (option, index) => (
                              <td
                                key={index}
                                style={
                                  option?.type === best
                                    ? { background: "var(--color-leaf-50)" }
                                    : undefined
                                }
                              >
                                <ChannelContent
                                  option={option}
                                  best={option?.type === best}
                                  metric={metric}
                                />
                              </td>
                            ),
                          )}
                          <td>
                            <button
                              type="button"
                              className="farm-button !p-2"
                              data-tone="ghost"
                              aria-label={`Рассчитать посадку: ${crop.nameRu}`}
                              onClick={() => openCalculator(crop.id, best)}
                            >
                              <ArrowUpRight size={17} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            <div className="processing-mobile grid gap-3 md:hidden">
              {rows.map(({ crop, cmp }) => {
                const best = bestChannel(cmp, metric, machine);
                return (
                  <Card key={crop.id} density="compact">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="t-h3">
                        <GameIcon id={crop.id} /> {crop.nameRu}
                      </h3>
                      <Button
                        size="sm"
                        tone="ghost"
                        onClick={() => openCalculator(crop.id, best)}
                        iconRight={<ArrowUpRight size={15} />}
                      >
                        Расчёт посадки
                      </Button>
                    </div>
                    <div className="grid gap-2 mt-3">
                      {[
                        { label: "Урожай", option: cmp.raw },
                        { label: "Банка", option: cmp.preservesJar },
                        { label: "Бочка", option: cmp.keg },
                      ].map(({ label, option }) => (
                        <div
                          key={label}
                          className="rounded-md border border-soil-200 px-3 py-2.5 flex items-center justify-between gap-3"
                        >
                          <span className="font-semibold text-sm">{label}</span>
                          <div className="text-right">
                            <ChannelContent
                              option={option}
                              best={option?.type === best}
                              metric={metric}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function ChannelContent({
  option,
  best,
  metric,
}: {
  option: ProcessingOption | null;
  best: boolean;
  metric: Metric;
}) {
  if (!option) return <span className="t-caption">—</span>;
  const raw = option.type === "raw";
  const value =
    metric === "machine" && !raw
      ? `${option.profitPerDayPerMachine.toFixed(1)}g/день`
      : gold(option.pricePerUnit / option.inputQuantity, 1);
  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`font-semibold tabnum ${best ? "text-leaf-700" : "text-soil-800"}`}
        >
          {value}
        </span>
        {best && (
          <Pill tone="success" size="sm">
            Лучший
          </Pill>
        )}
      </div>
      {!raw && (
        <span className="t-caption">
          {option.productName} · {option.processingDays.toFixed(2)} д.
          {option.inputQuantity > 1
            ? ` · ${option.inputQuantity} шт. сырья`
            : ""}
        </span>
      )}
    </div>
  );
}
