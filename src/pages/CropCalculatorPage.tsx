import { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Download,
  Sprout,
  ArrowUpRight,
  Leaf,
} from "lucide-react";
import { CROPS, findCrop } from "@/data/crops";
import { useFarm, numericInput, SEASON_LABELS } from "@/app/FarmContext";
import { FarmFactors } from "@/components/farm/FarmFactors";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { availableSeedOffer } from "@/lib/formulas/farmPlanner";
import { compareProcessing } from "@/lib/formulas/processingProfit";
import type { ProcessingType, Season } from "@/types/crop";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { Select, Toggle } from "@/components/ui/Select";
import { CropSelect } from "@/components/ui/CropSelect";
import { GameIcon } from "@/components/ui/GameIcon";
import { NumberField, TextField } from "@/components/ui/Input";
import { Pill } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { gold, goldPerDay, plotCount } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/csv";
import { gameDateLabel, gameTimeLabel } from "@/lib/utils/gameDate";

const CHANNELS = [
  { type: "raw" as const, label: "Продать урожай" },
  { type: "preservesJar" as const, label: "Банки" },
  { type: "keg" as const, label: "Бочки" },
];
const QUALITY_LABELS = {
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
export function CropCalculatorPage() {
  const { farm, updateFarm, savePlan } = useFarm();
  const [name, setName] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const date = (day: number | null) =>
    day === null ? "—" : gameDateLabel(day, farm.calendarSeason, farm.year);
  const crop = findCrop(farm.cropId)!;
  const seedOffer = availableSeedOffer(crop.id, farm);
  const greenhouse = farm.season === "any";
  const inputs = useMemo(
    () => ({
      ...farm,
      plants: farm.calculatorPlots,
      seedPriceOverride: seedOffer?.price,
      seasonLength: 28,
      greenhouse,
      horizonDays: greenhouse
        ? 112
        : farm.spanSeasons
          ? undefined
          : 29 - farm.plantDay,
    }),
    [farm, greenhouse, seedOffer?.price],
  );
  const profit = useMemo(() => calcProfit(inputs), [inputs]);
  const importantWarnings = profit.warnings.filter(
    (warning) => !warning.includes("машины или срок"),
  );
  if (
    !seedOffer &&
    crop.seedPrice > 0 &&
    crop.seedAvailability !== "found" &&
    (farm.seedInventory[crop.id] ?? 0) < farm.calculatorPlots
  )
    importantWarnings.push(
      "Сегодня семена не продаются. Для посадки нужен собственный запас.",
    );
  const comparison = compareProcessing(
    farm.cropId,
    farm.tillerBonus,
    farm.artisanBonus,
    farm,
  )!;
  const channels = CHANNELS.map((channel) => ({
    ...channel,
    option: comparison[channel.type],
    result: calcProfit({ ...inputs, processing: channel.type }),
  }));
  const periodLabel = greenhouse
    ? "112 дней"
    : farm.spanSeasons
      ? "до конца сезонов культуры"
      : "до конца сезона";
  const peers = CROPS.filter(
    (c) =>
      c.id !== crop.id &&
      c.id !== "ancient_fruit_gh" &&
      (greenhouse || c.seasons.includes(farm.season)) &&
      (farm.processing === "raw" || c.processing[farm.processing].available) &&
      c.seedPrice > 0 &&
      (c.yearAvailable ?? 1) <= farm.year &&
      availableSeedOffer(c.id, farm) !== null,
  )
    .map((c) => ({
      crop: c,
      profit: calcProfit({
        ...inputs,
        cropId: c.id,
        seedPriceOverride: availableSeedOffer(c.id, farm)?.price,
      }),
    }))
    .filter((c) => c.profit.harvests > 0)
    .sort((a, b) => b.profit.netProfit - a.profit.netProfit)
    .slice(0, 3);
  const save = () => {
    const planName =
      name.trim() || `${crop.nameRu} · ${SEASON_LABELS[farm.season]}`;
    savePlan(planName);
    setSavedMessage(`«${planName}» сохранён.`);
  };
  const exportResult = () =>
    downloadCsv(
      "stardew-crop-plan.csv",
      ["Параметр", "Значение"],
      [
        ["Культура", crop.nameRu],
        ["Сезон", SEASON_LABELS[farm.season]],
        ["Год", farm.year],
        ["Период", periodLabel],
        ["Посадка", date(farm.plantDay)],
        ["Грядок", farm.calculatorPlots],
        ["Канал", CHANNEL_LABELS[farm.processing]],
        ["Земледелие", farm.farmingLevel],
        ["Удобрение", farm.fertilizer],
        ["Качество", farm.qualityMode],
        ["Банок", farm.jars],
        ["Бочек", farm.kegs],
        ["Сборов", profit.harvests],
        ["Дни сборов", profit.harvestDays.map((day) => date(day)).join("; ")],
        ["Семян", profit.seedPurchases * farm.calculatorPlots],
        ["Семена (g)", profit.seedCostTotal],
        ["Удобрения (g)", profit.fertilizerCostTotal],
        ["Урожай (шт.)", profit.totalHarvestedUnits],
        ["Переработано (шт.)", profit.processedUnits],
        ["Продано урожая (шт.)", profit.rawUnitsSold],
        ["Выручка (g)", profit.revenueTotal],
        ["Чистая прибыль (g)", profit.netProfit],
        ["Прибыль в день (g)", profit.profitPerDay],
        ["Первый доход", date(profit.firstIncomeDay)],
        ["Последний доход", date(profit.lastIncomeDay)],
        ["Окупаемость", date(profit.breakEvenDay)],
        ["Условия", profit.warnings.join("; ")],
      ],
    );
  const exportQueue = () =>
    downloadCsv(
      "stardew-crop-processing-queue.csv",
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
      profit.processingBatches.map((batch) => [
        crop.nameRu,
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

  return (
    <div className="grid gap-5 calculator-page">
      <header className="page-header">
        <h1 className="t-display">Расчёт посадки</h1>
        <Button
          tone="primary-light"
          iconLeft={<Download size={15} />}
          disabled={!profit.harvests}
          onClick={exportResult}
          aria-label="Скачать расчёт посадки в CSV"
        >
          Скачать CSV
        </Button>
      </header>
      <div className="calculator-grid">
        <Card>
          <div className="calculator-form">
            <CropSelect
              label="Культура"
              value={farm.cropId}
              crops={CROPS.filter(
                (c) => c.id !== "ancient_fruit_gh" || c.id === farm.cropId,
              )}
              onChange={(e) => {
                const next = findCrop(e.target.value)!;
                updateFarm({
                  cropId: next.id,
                  season: greenhouse
                    ? "any"
                    : next.seasons.includes(farm.season)
                      ? farm.season
                      : next.seasons[0],
                  processing: "raw",
                });
                setSavedMessage("");
              }}
            />
            <Select
              label="Сезон / место"
              value={farm.season}
              onChange={(e) => updateFarm({ season: e.target.value as Season })}
            >
              {Object.entries(SEASON_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
            <div className="summary-fields">
              <NumberField
                label="День посадки"
                min={1}
                max={28}
                value={farm.plantDay}
                onChange={(e) =>
                  updateFarm({ plantDay: numericInput(e.target.value, 1, 28) })
                }
              />
              <NumberField
                label="Грядок в расчёте"
                unit="шт."
                min={1}
                max={10000}
                value={farm.calculatorPlots}
                onChange={(e) =>
                  updateFarm({
                    calculatorPlots: numericInput(e.target.value, 1, 10000),
                  })
                }
              />
            </div>
            {!greenhouse && crop.seasons.length > 1 && (
              <Toggle
                label="Продолжить в следующих сезонах"
                checked={farm.spanSeasons}
                onChange={(spanSeasons) => updateFarm({ spanSeasons })}
              />
            )}
            <Select
              label="Способ продажи"
              value={farm.processing}
              onChange={(e) =>
                updateFarm({ processing: e.target.value as ProcessingType })
              }
            >
              <option value="raw">Продать урожай</option>
              <option
                value="preservesJar"
                disabled={!crop.processing.preservesJar.available}
              >
                Банки ({farm.jars})
              </option>
              <option value="keg" disabled={!crop.processing.keg.available}>
                Бочки ({farm.kegs})
              </option>
            </Select>
            <details className="manager-details">
              <summary>Удобрения, качество и машины</summary>
              <div className="mt-4">
                <FarmFactors />
              </div>
            </details>
            <div className="t-caption pt-3 border-t border-soil-200">
              <b>Семена:</b>{" "}
              {seedOffer
                ? `${seedOffer.merchant} · ${gold(seedOffer.price)} / шт.`
                : crop.seedSource}
              {crop.yearAvailable === 2 ? " · год 2+" : ""}
            </div>
          </div>
        </Card>
        <div id="crop-results" className="grid gap-4 min-w-0" tabIndex={-1}>
          <div className="calc-result-header">
            <span className="calc-crop-icon" aria-hidden="true">
              <GameIcon id={crop.id} size={48} />
            </span>
            <div>
              <h2 className="t-h1">{crop.nameRu}</h2>
              <p className="t-caption mt-1">
                {plotCount(farm.calculatorPlots)} · {periodLabel}
              </p>
              <div className="flex flex-wrap gap-1 mt-2">
                <Pill tone="neutral">Рост {profit.growthDaysAdjusted} д.</Pill>
                {crop.regrowthDays && (
                  <Pill tone="neutral">Повтор {crop.regrowthDays} д.</Pill>
                )}
              </div>
            </div>
          </div>
          <section
            className="profit-hero"
            data-loss={profit.netProfit < 0}
            aria-live="polite"
            aria-label="Результат расчёта"
          >
            <span className="t-label">
              {profit.netProfit < 0 ? "ПРОГНОЗ УБЫТКА" : "ПРОГНОЗ ПРИБЫЛИ"}
            </span>
            <div className="profit-amount tabnum">
              {profit.netProfit > 0 ? "+" : ""}
              {gold(profit.netProfit)}
            </div>
            <div className="profit-hero-footer">
              <div>
                <span className="t-caption block">В день</span>
                <strong className="tabnum">
                  {goldPerDay(profit.profitPerDay)}
                </strong>
              </div>
              <div>
                <span className="t-caption block">С грядки</span>
                <strong className="tabnum">
                  {gold(profit.profitPerPlant)}
                </strong>
              </div>
              <div>
                <span className="t-caption block">Сборов</span>
                <strong>{profit.harvests}</strong>
              </div>
            </div>
          </section>
          {importantWarnings.length > 0 && (
            <Alert tone="warning">
              <ul className="list-disc pl-4 space-y-1">
                {importantWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Alert>
          )}
          <Card title="Деньги и сроки">
            <div className="grid sm:grid-cols-2 gap-x-6">
              <div className="calc-ledger">
                <div className="ledger-row">
                  <span>Выручка</span>
                  <b className="tabnum">{gold(profit.revenueTotal)}</b>
                </div>
                <div className="ledger-row">
                  <span>
                    Семена · {profit.seedPurchases * farm.calculatorPlots} шт.
                  </span>
                  <b className="tabnum">−{gold(profit.seedCostTotal)}</b>
                </div>
                <div className="ledger-row">
                  <span>Удобрения</span>
                  <b className="tabnum">−{gold(profit.fertilizerCostTotal)}</b>
                </div>
                <div className="ledger-row">
                  <span>Ожидаемый урожай</span>
                  <b>{quantity(profit.totalHarvestedUnits)} шт.</b>
                </div>
              </div>
              <div className="calc-ledger">
                <div className="ledger-row">
                  <span>Первый доход</span>
                  <b>{date(profit.firstIncomeDay)}</b>
                </div>
                <div className="ledger-row">
                  <span>Окупаемость</span>
                  <b>{date(profit.breakEvenDay)}</b>
                </div>
                <div className="ledger-row">
                  <span>Последний доход</span>
                  <b>{date(profit.lastIncomeDay)}</b>
                </div>
                <div className="ledger-row">
                  <span>Продажа урожая</span>
                  <b>{quantity(profit.rawUnitsSold)} шт.</b>
                </div>
              </div>
            </div>
          </Card>
          {profit.harvests > 0 && (
            <Card title="Прогноз качества">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(QUALITY_LABELS).map(([key, label]) => {
                  const share =
                    profit.qualityDistribution[
                      key as keyof typeof QUALITY_LABELS
                    ];
                  return (
                    <div key={key}>
                      <span className="t-caption block">{label}</span>
                      <b className="tabnum">
                        {quantity(profit.totalHarvestedUnits * share)} шт.
                      </b>
                      <span className="t-caption block">
                        {Number((share * 100).toFixed(1))}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {farm.processing !== "raw" && (
            <Card
              title="Загрузка машин"
              action={
                <Button
                  tone="ghost"
                  size="sm"
                  iconLeft={<Download size={14} />}
                  onClick={exportQueue}
                  disabled={!profit.processingBatches.length}
                  aria-label="Скачать очередь переработки в CSV"
                >
                  Очередь CSV
                </Button>
              }
            >
              <div className="calc-ledger">
                <div className="ledger-row">
                  <span>Банки</span>
                  <b>
                    {profit.machineUsage.preservesJar.used} / {farm.jars} ·{" "}
                    {profit.machineUsage.preservesJar.batches} продуктов
                  </b>
                </div>
                <div className="ledger-row">
                  <span>Бочки</span>
                  <b>
                    {profit.machineUsage.keg.used} / {farm.kegs} ·{" "}
                    {profit.machineUsage.keg.batches} продуктов
                  </b>
                </div>
              </div>
              {profit.processingBatches.length > 0 && (
                <details className="mt-3">
                  <summary className="t-caption cursor-pointer">
                    Очередь переработки · {profit.processingBatches.length}{" "}
                    партий
                  </summary>
                  <div className="overflow-x-auto mt-3">
                    <table className="farm-table">
                      <thead>
                        <tr>
                          <th>Загрузка</th>
                          <th>Готово</th>
                          <th>Машины</th>
                          <th data-numeric="true">Сырьё</th>
                          <th data-numeric="true">Выручка</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profit.processingBatches.map((batch, index) => (
                          <tr key={index}>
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
                            <td>
                              {batch.type === "keg" ? "Бочки" : "Банки"} ·{" "}
                              {batch.machineCount}
                            </td>
                            <td data-numeric="true">
                              {quantity(batch.inputUnits)} шт.
                            </td>
                            <td data-numeric="true">{gold(batch.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </Card>
          )}
          <Section
            title="Календарь посадки"
            icon={<GameIcon id="calendar" size={24} />}
          >
            <Card>
              <div className="harvest-calendar">
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <div
                    key={day}
                    className="calendar-cell"
                    data-plant={day === farm.plantDay}
                    data-harvest={profit.harvestDays.includes(day)}
                    aria-label={`День ${day}${day === farm.plantDay ? ", посадка" : profit.harvestDays.includes(day) ? ", сбор" : ""}`}
                  >
                    <span>{day}</span>
                    {day === farm.plantDay ? (
                      <Sprout />
                    ) : profit.harvestDays.includes(day) ? (
                      <Leaf />
                    ) : (
                      <span className="h-3" />
                    )}
                  </div>
                ))}
              </div>
              <div className="calendar-legend">
                <span>
                  <i className="legend-dot plant" />
                  Посадка
                </span>
                <span>
                  <i className="legend-dot" />
                  Сбор
                </span>
              </div>
              {crop.regrowthDays === null && profit.harvestDays.length > 1 && (
                <p className="t-caption mt-3">
                  Повторный посев:{" "}
                  {profit.harvestDays
                    .slice(0, -1)
                    .map((day) => date(day))
                    .join(" · ")}
                </p>
              )}
              {profit.harvestDays.some((d) => d > 28) && (
                <p className="t-caption mt-3">
                  Дальнейшие сборы:{" "}
                  {profit.harvestDays
                    .filter((d) => d > 28)
                    .map((d) => date(d))
                    .join(" · ")}
                </p>
              )}
            </Card>
          </Section>
          <Section title="Сравнить способы продажи">
            <div className="channel-options">
              {channels.map(({ type, label, option, result }) => (
                <button
                  className="channel-option"
                  key={type}
                  disabled={!option}
                  aria-pressed={farm.processing === type}
                  onClick={() => updateFarm({ processing: type })}
                >
                  <span className="t-h3">{label}</span>
                  <strong className="tabnum">
                    {option ? gold(result.netProfit) : "Недоступно"}
                  </strong>
                  {option && (
                    <span className="t-caption block">
                      {type === "raw"
                        ? `${quantity(result.rawUnitsSold)} шт. урожая`
                        : `${quantity(result.processedUnits)} продуктов · ${quantity(result.rawUnitsSold)} шт. напрямую`}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Section>
          <Card>
            <div className="save-row">
              <TextField
                aria-label="Название плана"
                placeholder={`${crop.nameRu} · ${SEASON_LABELS[farm.season]}`}
                value={name}
                maxLength={80}
                onChange={(e) => {
                  setName(e.target.value);
                  setSavedMessage("");
                }}
              />
              <Button
                iconLeft={<BookmarkPlus size={15} />}
                onClick={save}
                disabled={!profit.harvests}
              >
                Сохранить план
              </Button>
            </div>
            {savedMessage && (
              <p
                className="text-leaf-700 text-xs mt-3 flex gap-1.5 items-center"
                role="status"
              >
                <Check size={14} />
                {savedMessage}
              </p>
            )}
          </Card>
          {peers.length > 0 && (
            <Section title="Другие культуры">
              <div className="grid sm:grid-cols-3 gap-3">
                {peers.map((p) => (
                  <button
                    key={p.crop.id}
                    className="farm-card text-left"
                    data-interactive="true"
                    onClick={() => updateFarm({ cropId: p.crop.id })}
                  >
                    <div className="flex items-center gap-2">
                      <GameIcon id={p.crop.id} size={32} />
                      <span className="t-h3">{p.crop.nameRu}</span>
                      <ArrowUpRight size={13} className="ml-auto" />
                    </div>
                    <p className="text-leaf-700 tabnum font-semibold mt-3">
                      {gold(p.profit.netProfit)}
                    </p>
                    <span className="t-caption">
                      {p.profit.harvests} сборов ·{" "}
                      {quantity(p.profit.totalHarvestedUnits)} шт.
                    </span>
                  </button>
                ))}
              </div>
            </Section>
          )}
          <details className="t-caption">
            <summary className="cursor-pointer">Условия расчёта</summary>
            <p className="mt-2">
              Ежедневный полив. Семена для повторных посадок оплачены заранее.
              Цены машин и выдержка в погребе не включены.
            </p>
            {profit.warnings
              .filter((warning) => warning.includes("машины или срок"))
              .map((warning) => (
                <p className="mt-2" key={warning}>
                  {warning}
                </p>
              ))}
          </details>
        </div>
      </div>
      <button
        className="mobile-result-bar"
        onClick={() => {
          const results = document.getElementById("crop-results");
          results?.focus({ preventScroll: true });
          results?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "auto"
              : "smooth",
            block: "start",
          });
        }}
      >
        <span>
          <span className="t-caption">
            {profit.netProfit < 0 ? "Прогноз убытка" : "Прогноз прибыли"}
          </span>
          <strong className="tabnum">{gold(profit.netProfit)}</strong>
        </span>
        <span>
          Результат <ArrowUpRight size={15} />
        </span>
      </button>
    </div>
  );
}
