import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowUpRight,
  Download,
  FlaskConical,
  Plus,
  Sprout,
  Trash2,
  Check,
  CircleAlert,
} from "lucide-react";
import { CROPS, findCrop } from "@/data/crops";
import { useFarm, numericInput, SEASON_LABELS } from "@/app/FarmContext";
import { planFarm } from "@/lib/formulas/farmPlanner";
import type { FarmAction } from "@/types/planner";
import type { PageId } from "@/app/App";
import type { Season } from "@/types/crop";
import { FarmFactors } from "@/components/farm/FarmFactors";
import { FarmStock } from "@/components/farm/FarmStock";
import { HarvestDialog } from "@/components/farm/HarvestDialog";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NumberField } from "@/components/ui/Input";
import { Select, Toggle } from "@/components/ui/Select";
import { CropSelect } from "@/components/ui/CropSelect";
import { GameIcon } from "@/components/ui/GameIcon";
import { gold, plotCount } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/csv";
import { gameDateLabel, gameTimeLabel } from "@/lib/utils/gameDate";

const ACTION_NAMES: Record<FarmAction["type"], string> = {
  purchase: "Купить семена",
  sow: "Посадить",
  fertilize: "Внести удобрение",
  harvest: "Собрать",
  load: "Загрузить",
  collect: "Забрать продукт",
  sell: "Продать",
  clear: "Освободить грядки",
};
const count = (value: number) =>
  Number(value.toFixed(1)).toLocaleString("ru-RU");
function compactActions(actions: FarmAction[]): FarmAction[] {
  const grouped = new Map<string, FarmAction>();
  for (const action of actions) {
    const key = ["load", "collect", "sell"].includes(action.type)
      ? `${action.day}:${action.type}:${action.cropId}:${action.machine ?? ""}`
      : action.id;
    const previous = grouped.get(key);
    if (previous) previous.quantity += action.quantity;
    else grouped.set(key, { ...action });
  }
  return [...grouped.values()];
}
export function Dashboard({
  onNavigate,
}: {
  onNavigate: (page: PageId) => void;
}) {
  const {
    farm,
    updateFarm,
    plantings,
    addPlanting,
    removePlanting,
    completeSow,
    applyPlan,
    harvestedLots,
  } = useFarm();
  const deferredFarm = useDeferredValue(farm);
  const plan = useMemo(
    () =>
      planFarm(
        { ...deferredFarm, processing: "auto" },
        plantings,
        harvestedLots,
      ),
    [deferredFarm, plantings, harvestedLots],
  );
  const [tab, setTab] = useState<"plan" | "plots" | "machines" | "stock">(
    "plan",
  );
  const [cropId, setCropId] = useState("parsnip");
  const [cropPlots, setCropPlots] = useState(4);
  const [cropDay, setCropDay] = useState(farm.plantDay);
  const [cropSeason, setCropSeason] = useState<Season>(farm.season);
  const [stockCrop, setStockCrop] = useState("ancient_fruit");
  const [stockCount, setStockCount] = useState(1);
  const [message, setMessage] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsPanel = useRef<HTMLElement>(null);
  const dateField = useRef<HTMLInputElement>(null);
  const settingsFocusRequested = useRef(false);
  const settingsFocusField = useRef<"day" | "machines">("day");
  const [settingsFocusVersion, setSettingsFocusVersion] = useState(0);
  const managerTabs = useRef<HTMLDivElement>(null);
  const [harvestAction, setHarvestAction] = useState<FarmAction | null>(null);
  const [selectedDay, setSelectedDay] = useState(farm.plantDay);
  const requestSettings = (field: "day" | "machines" = "day") => {
    settingsFocusField.current = field;
    settingsFocusRequested.current = true;
    setSettingsOpen(true);
    setSettingsFocusVersion((version) => version + 1);
  };
  useEffect(
    () => setSelectedDay(farm.plantDay),
    [farm.plantDay, farm.season, farm.calendarSeason],
  );
  useEffect(() => {
    const openSettings = () => {
      requestSettings();
    };
    window.addEventListener("stardew-farm:open-settings", openSettings);
    return () => {
      window.removeEventListener("stardew-farm:open-settings", openSettings);
    };
  }, []);
  useLayoutEffect(() => {
    if (!settingsOpen || !settingsFocusRequested.current) return;
    settingsPanel.current?.scrollIntoView({
      block: "start",
      behavior: "instant",
    });
    const target =
      settingsFocusField.current === "machines"
        ? settingsPanel.current?.querySelector<HTMLInputElement>(
            'input[name="jars"]',
          )
        : dateField.current;
    target?.focus({ preventScroll: true });
    if (settingsFocusField.current === "machines")
      target?.scrollIntoView({ block: "center", behavior: "instant" });
    settingsFocusRequested.current = false;
  }, [settingsOpen, settingsFocusVersion]);
  const warnings = plan.warnings.filter((w) => !w.startsWith("Осталось"));
  const active = plantings.filter((p) => !p.status || p.status === "growing");
  const todayTasks = plan.actions.filter(
    (a) =>
      a.day === farm.plantDay &&
      a.plantingId &&
      (["harvest", "clear"].includes(a.type) ||
        (a.type === "sow" &&
          plantings.some((p) => p.id === a.plantingId && p.pendingSow))),
  );
  const displayActions = compactActions(plan.actions);
  const upcoming = displayActions.filter(
    (a) =>
      a.day >= farm.plantDay &&
      a.day <= farm.plantDay + 6 &&
      !todayTasks.some((t) => t.id === a.id),
  );
  const calendarActions = displayActions.filter((a) => a.day === selectedDay);
  const fresh = farm === deferredFarm;
  const apply = () => {
    if (applyPlan(plan)) {
      setMessage({
        text: `Посадки записаны. Из бюджета списано ${gold(plan.totals.cost)}.`,
        tone: "success",
      });
      setTab("plots");
    } else
      setMessage({
        text:
          plan.totals.cost > farm.budget
            ? `Не хватает ${gold(plan.totals.cost - farm.budget)}. Уменьшите площадь или затраты.`
            : "Не удалось записать план. Проверьте параметры фермы.",
        tone: "error",
      });
  };
  const recordPlanting = () => {
    if (cropPlots > plan.totals.freePlots) {
      setMessage({
        text: `Свободно ${plotCount(plan.totals.freePlots)}. Уменьшите площадь посадки.`,
        tone: "error",
      });
      return;
    }
    const valid = addPlanting({
      cropId,
      plots: cropPlots,
      plantedDay: cropDay,
      season: cropSeason,
      calendarSeason: farm.calendarSeason,
      year: farm.year,
      fertilizer: farm.fertilizer,
      farmingLevel: farm.farmingLevel,
      agriculturistBonus: farm.agriculturistBonus,
      qualityMode: farm.qualityMode,
      status: "growing",
    });
    setMessage({
      text: valid
        ? "Посадка записана."
        : "Посадка не записана. Проверьте культуру и дату.",
      tone: valid ? "success" : "error",
    });
  };
  const exportPlan = () => {
    if (tab === "machines") {
      downloadCsv(
        "stardew-farm-machines.csv",
        [
          "Культура",
          "Машина",
          "Загрузить",
          "Готово",
          "Сырьё",
          "Продукты",
          "Машин",
          "Выручка (g)",
        ],
        plan.processing.batches.map((batch) => [
          findCrop(batch.cropId)?.nameRu ?? batch.cropId,
          batch.type === "keg" ? "Бочка" : "Банка",
          `${gameDateLabel(batch.startDay, farm.calendarSeason, farm.year)} ${gameTimeLabel(batch.startMinute)}`,
          `${gameDateLabel(batch.readyDay, farm.calendarSeason, farm.year)} ${gameTimeLabel(batch.readyMinute)}`,
          batch.inputUnits,
          batch.units,
          batch.machineCount,
          batch.revenue,
        ]),
      );
      return;
    }
    downloadCsv(
      "stardew-farm-manager.csv",
      [
        "День",
        "Действие",
        "Культура",
        "Количество",
        "Клеток",
        "Машина",
        "Затраты",
      ],
      plan.actions.map((a) => [
        gameDateLabel(a.day, farm.calendarSeason, farm.year),
        ACTION_NAMES[a.type],
        findCrop(a.cropId)?.nameRu ?? a.cropId,
        Number(a.quantity.toFixed(2)),
        a.plots ?? "",
        a.machine === "keg"
          ? "Бочка"
          : a.machine === "preservesJar"
            ? "Банка"
            : "",
        a.cost ?? "",
      ]),
    );
  };
  const openCrop = (id: string, plots: number) => {
    updateFarm({ cropId: id, processing: "raw", calculatorPlots: plots });
    onNavigate("calculator");
  };
  return (
    <div className="farm-manager">
      <header className="manager-header">
        <h1 className="t-display">Управление фермой</h1>
        <Button
          className="manager-settings-button"
          tone="primary-light"
          size="sm"
          aria-expanded={settingsOpen}
          aria-controls="farm-settings"
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          {settingsOpen ? "Готово" : "Параметры"}
        </Button>
        <Button
          tone="primary-light"
          size="sm"
          onClick={exportPlan}
          aria-label={`Скачать CSV: ${tab === "machines" ? "очередь переработки" : "план фермы"}`}
          disabled={
            !fresh ||
            (tab === "machines"
              ? !plan.processing.batches.length
              : !plan.actions.length)
          }
          iconLeft={<Download size={15} />}
        >
          Скачать CSV
        </Button>
      </header>
      <div className="manager-layout">
        <aside
          id="farm-settings"
          ref={settingsPanel}
          className="manager-settings"
          data-open={settingsOpen}
          aria-label="Параметры фермы"
        >
          <Card title="Параметры фермы">
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Сезон / место"
                  value={farm.season}
                  onChange={(e) => {
                    updateFarm({ season: e.target.value as Season });
                    setSelectedDay(farm.plantDay);
                  }}
                >
                  {Object.entries(SEASON_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </Select>
                <NumberField
                  ref={dateField}
                  label="День"
                  min={1}
                  max={28}
                  value={farm.plantDay}
                  onChange={(e) => {
                    const day = numericInput(e.target.value, 1, 28);
                    updateFarm({ plantDay: day });
                    setSelectedDay(day);
                  }}
                />
              </div>
              {farm.season === "any" && (
                <Select
                  label="Сезон календаря"
                  value={farm.calendarSeason}
                  onChange={(e) =>
                    updateFarm({
                      calendarSeason: e.target.value as Exclude<Season, "any">,
                    })
                  }
                >
                  {Object.entries(SEASON_LABELS)
                    .filter(([id]) => id !== "any")
                    .map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                </Select>
              )}
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Всего грядок"
                  min={0}
                  max={10000}
                  value={farm.plots}
                  onChange={(e) =>
                    updateFarm({
                      plots: numericInput(e.target.value, 0, 10000),
                    })
                  }
                />
                <NumberField
                  label="Год"
                  min={1}
                  max={99}
                  value={farm.year}
                  onChange={(e) =>
                    updateFarm({ year: numericInput(e.target.value, 1, 99) })
                  }
                />
              </div>
              <NumberField
                label="Бюджет"
                unit="g"
                min={0}
                max={100000000}
                value={farm.budget}
                onChange={(e) =>
                  updateFarm({
                    budget: numericInput(e.target.value, 0, 100000000),
                  })
                }
              />
              <Select
                label="Приоритет"
                value={farm.goal}
                onChange={(e) =>
                  updateFarm({ goal: e.target.value as typeof farm.goal })
                }
              >
                <option value="profit">Максимум прибыли</option>
                <option value="lowMaintenance">Меньше работы</option>
                <option value="fastCash">Быстрая окупаемость</option>
              </Select>
              {farm.season !== "any" && (
                <Toggle
                  label="План до конца сезонов культуры"
                  checked={farm.spanSeasons}
                  onChange={(spanSeasons) => updateFarm({ spanSeasons })}
                />
              )}
              <div className="small-divider" />
              <FarmFactors />
              <details className="manager-details">
                <summary>
                  Запас семян{" "}
                  <span className="stock-total">
                    {Object.values(farm.seedInventory).reduce(
                      (a, b) => a + b,
                      0,
                    )}
                  </span>
                </summary>
                <div className="grid gap-3 mt-4">
                  {Object.entries(farm.seedInventory)
                    .filter(([, n]) => n > 0)
                    .map(([id, n]) => (
                      <div className="stock-row" key={id}>
                        <span>
                          <GameIcon id={id} /> {findCrop(id)?.nameRu}
                        </span>
                        <b>{n}</b>
                        <button
                          className="icon-button"
                          aria-label={`Удалить семена: ${findCrop(id)?.nameRu}`}
                          onClick={() => {
                            const seedInventory = { ...farm.seedInventory };
                            delete seedInventory[id];
                            updateFarm({ seedInventory });
                          }}
                        >
                          <XIcon />
                        </button>
                      </div>
                    ))}
                  <CropSelect
                    label="Семена"
                    value={stockCrop}
                    crops={CROPS.filter((c) => c.id !== "ancient_fruit_gh")}
                    onChange={(e) => setStockCrop(e.target.value)}
                  />
                  <div className="flex items-end gap-2">
                    <NumberField
                      label="Количество в запасе"
                      min={0}
                      max={1000000}
                      value={stockCount}
                      onChange={(e) =>
                        setStockCount(numericInput(e.target.value, 0, 1000000))
                      }
                    />
                    <Button
                      size="sm"
                      iconLeft={<Plus size={14} />}
                      onClick={() =>
                        updateFarm({
                          seedInventory: {
                            ...farm.seedInventory,
                            [stockCrop]: stockCount,
                          },
                        })
                      }
                    >
                      Записать
                    </Button>
                  </div>
                </div>
              </details>
            </div>
          </Card>
        </aside>
        <div className="manager-content" aria-busy={!fresh}>
          <div className="manager-kpis">
            <ManagerStat
              label={`Баланс по плану к ${gameDateLabel(plan.endDay, farm.calendarSeason, farm.year)}`}
              value={gold(plan.totals.budgetLeft + plan.totals.revenue)}
              icon={<GameIcon id="gold" size={24} />}
              active
            />
            <ManagerStat
              label="Занято сейчас / всего"
              value={`${plan.totals.occupiedPlots} / ${farm.plots}`}
              icon={<GameIcon id="farming" size={24} />}
            />
          </div>
          {message && (
            <div
              className="manager-status"
              data-tone={message.tone}
              role={message.tone === "error" ? "alert" : "status"}
            >
              {message.tone === "error" ? (
                <CircleAlert size={17} aria-hidden="true" />
              ) : (
                <Check size={17} aria-hidden="true" />
              )}
              <span>{message.text}</span>
              <button
                className="icon-button"
                aria-label="Закрыть сообщение"
                onClick={() => setMessage(null)}
              >
                <XIcon />
              </button>
            </div>
          )}
          {todayTasks.length > 0 && (
            <Card
              title={`На сегодня · ${todayTasks.length}`}
              className="today-tasks"
            >
              <div className="manager-tasks">
                {todayTasks.map((a) => (
                  <div className="task-row" key={a.id}>
                    <span className="task-icon">
                      <GameIcon id={a.cropId} size={32} />
                    </span>
                    <div className="flex-1">
                      <b>
                        {ACTION_NAMES[a.type]} · {findCrop(a.cropId)?.nameRu}
                      </b>
                      <span className="t-caption block">
                        {plotCount(a.plots ?? 0)}
                      </span>
                    </div>
                    {a.type === "harvest" ? (
                      <Button size="sm" onClick={() => setHarvestAction(a)}>
                        Записать сбор
                      </Button>
                    ) : a.type === "clear" ? (
                      <Button
                        tone="ghost"
                        size="sm"
                        onClick={() => removePlanting(a.plantingId!)}
                      >
                        Освободить
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        tone="primary-light"
                        onClick={() =>
                          completeSow(a.plantingId!, a.originDay ?? a.day)
                        }
                      >
                        Посажено
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
          <div
            ref={managerTabs}
            className="manager-tabs"
            role="group"
            aria-label="Раздел фермы"
          >
            {[
              { id: "plan" as const, label: "План" },
              { id: "plots" as const, label: `Участки · ${active.length}` },
              {
                id: "machines" as const,
                label: `Машины · ${farm.jars + farm.kegs}`,
              },
              { id: "stock" as const, label: "Урожай" },
            ].map((t) => (
              <button
                key={t.id}
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === "plan" && (
            <>
              <Card className="planting-plan">
                <div className="section-title">
                  <h2 className="t-h2">План посадки</h2>
                  <div className="plan-commit">
                    <Button
                      className="plan-apply"
                      tone="primary-light"
                      disabled={!plan.allocations.length || !fresh}
                      loading={!fresh}
                      onClick={apply}
                      iconLeft={<Check size={15} />}
                      aria-describedby={
                        plan.allocations.length
                          ? "plan-commit-effect"
                          : undefined
                      }
                    >
                      {fresh ? "Применить план" : "Пересчёт…"}
                    </Button>
                    {plan.allocations.length > 0 && (
                      <span
                        id="plan-commit-effect"
                        className="plan-commit-effect"
                      >
                        Записать посадки · списать {gold(plan.totals.cost)}
                      </span>
                    )}
                  </div>
                </div>
                {plan.allocations.length ? (
                  <div className="allocation-list">
                    {plan.allocations.map((a, index) => (
                      <div
                        className="allocation-row"
                        key={`${a.cropId}-${index}`}
                      >
                        <button
                          className="allocation-crop"
                          onClick={() => openCrop(a.cropId, a.plots)}
                        >
                          <GameIcon id={a.cropId} size={40} />
                          <div>
                            <h3 className="t-h3">
                              {findCrop(a.cropId)?.nameRu}
                            </h3>
                            <span className="t-caption">
                              {plotCount(a.plots)} · посадка{" "}
                              {gameDateLabel(
                                a.plantDay,
                                farm.calendarSeason,
                                farm.year,
                              )}
                            </span>
                          </div>
                          <ArrowUpRight size={14} />
                        </button>
                        <dl className="allocation-numbers">
                          <div>
                            <dt>Купить семян</dt>
                            <dd>
                              {a.seedsToBuy}
                              {a.ownedSeedsUsed > 0 && (
                                <small> + {a.ownedSeedsUsed} из запаса</small>
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt>Затраты</dt>
                            <dd>{gold(a.cost)}</dd>
                          </div>
                          <div>
                            <dt>Прибыль</dt>
                            <dd className="allocation-profit text-leaf-700">
                              {gold(a.netProfit)}
                            </dd>
                          </div>
                          <div>
                            <dt>Первый доход</dt>
                            <dd>
                              {a.firstIncomeDay
                                ? gameDateLabel(
                                    a.firstIncomeDay,
                                    farm.calendarSeason,
                                    farm.year,
                                  )
                                : "—"}
                            </dd>
                          </div>
                        </dl>
                        <div className="allocation-bottom">
                          <span>
                            {a.merchant
                              ? `${a.merchant} · ${gameDateLabel(a.purchaseDay ?? a.plantDay, farm.calendarSeason, farm.year)}`
                              : "Собственные семена"}
                          </span>
                          <span>
                            {a.processedUnits > 0
                              ? `${count(a.processedUnits)} продуктов · ${count(a.rawUnitsSold)} сырьём`
                              : "Продажа без переработки"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="manager-empty">
                    {farm.plots === 0
                      ? "Укажите площадь фермы."
                      : plan.totals.freePlots === 0
                        ? "Все грядки заняты."
                        : "Подходящей посадки нет."}
                    <Button
                      tone="ghost"
                      size="sm"
                      onClick={() =>
                        farm.plots > 0 && plan.totals.freePlots === 0
                          ? setTab("plots")
                          : requestSettings()
                      }
                    >
                      {farm.plots > 0 && plan.totals.freePlots === 0
                        ? "Открыть участки"
                        : "Изменить параметры"}
                    </Button>
                  </div>
                )}
                {plan.allocations.length > 0 && (
                  <div className="plan-balance">
                    <span>
                      Свободно после посадки <b>{plan.totals.sparePlots}</b>
                    </span>
                    <span>
                      Остаток бюджета <b>{gold(plan.totals.budgetLeft)}</b>
                    </span>
                    <span>
                      Дней сбора <b>{plan.totals.harvestVisits}</b>
                    </span>
                    <span className="plan-yield">
                      Продажа по плану:{" "}
                      {plan.totals.processedUnits > 0 && (
                        <>
                          <b>{count(plan.totals.processedUnits)}</b> продуктов
                          ·{" "}
                        </>
                      )}
                      <b>{count(plan.totals.rawUnitsSold)}</b> шт. урожая без
                      переработки
                    </span>
                  </div>
                )}
              </Card>
              {plan.alternatives.length > 0 && (
                <details className="manager-details farm-card">
                  <summary>Другие варианты</summary>
                  <div className="alternatives-grid mt-4">
                    {plan.alternatives.map((alternative, index) => (
                      <div key={index} className="manager-alternative">
                        {alternative.allocations.map((a) => (
                          <div
                            className="flex items-center justify-between gap-2"
                            key={a.cropId}
                          >
                            <span>
                              <GameIcon id={a.cropId} />{" "}
                              {findCrop(a.cropId)?.nameRu}
                            </span>
                            <b>{a.plots} кл.</b>
                          </div>
                        ))}
                        <div className="mt-3 flex justify-between gap-2">
                          <span className="t-caption">
                            {gold(alternative.cost)} затрат
                          </span>
                          <strong className="text-leaf-700">
                            {gold(alternative.netProfit)}
                          </strong>
                        </div>
                        <span className="t-caption">
                          {alternative.harvestVisits} дней сбора · доход{" "}
                          {alternative.firstIncomeDay
                            ? gameDateLabel(
                                alternative.firstIncomeDay,
                                farm.calendarSeason,
                                farm.year,
                              )
                            : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}
          {tab === "plots" && (
            <Card title="Участки">
              <div className="planting-form">
                <CropSelect
                  label="Культура"
                  value={cropId}
                  crops={CROPS.filter((c) => c.id !== "ancient_fruit_gh")}
                  onChange={(e) => setCropId(e.target.value)}
                />
                <NumberField
                  label="Грядок"
                  min={1}
                  max={10000}
                  value={cropPlots}
                  onChange={(e) =>
                    setCropPlots(numericInput(e.target.value, 1, 10000))
                  }
                />
                <Select
                  label="Сезон посадки"
                  value={cropSeason}
                  onChange={(e) => setCropSeason(e.target.value as Season)}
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
                  value={cropDay}
                  onChange={(e) =>
                    setCropDay(numericInput(e.target.value, 1, 28))
                  }
                />
                <Button
                  size="sm"
                  iconLeft={<Plus size={15} />}
                  onClick={recordPlanting}
                >
                  Добавить посадку
                </Button>
              </div>
              <div className="planting-list">
                {active.length ? (
                  active.map((p) => {
                    const next = plan.actions.find(
                      (a) => a.type === "harvest" && a.plantingId === p.id,
                    );
                    return (
                      <div className="planting-row" key={p.id}>
                        <span className="task-icon">
                          <GameIcon id={p.cropId} size={32} />
                        </span>
                        <div className="flex-1">
                          <b>{findCrop(p.cropId)?.nameRu}</b>
                          <span className="t-caption block">
                            {plotCount(p.plots)}
                            {p.season === "any" ? " · теплица" : ""} ·{" "}
                            {p.pendingSow ? "посадка" : "посажено"}{" "}
                            {gameDateLabel(
                              p.plantedDay,
                              p.calendarSeason ?? p.season,
                              p.year ?? farm.year,
                            )}
                            {p.year && p.year !== farm.year
                              ? ` · год ${p.year}`
                              : ""}{" "}
                            · сбор{" "}
                            {next
                              ? gameDateLabel(
                                  next.day,
                                  farm.calendarSeason,
                                  farm.year,
                                )
                              : "—"}
                          </span>
                        </div>
                        <button
                          className="icon-button"
                          aria-label={`Убрать посадку: ${findCrop(p.cropId)?.nameRu}`}
                          onClick={() => removePlanting(p.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <p className="t-caption py-4">Посадки не записаны.</p>
                )}
              </div>
            </Card>
          )}
          {tab === "stock" && (
            <FarmStock
              onProcess={(id) => {
                updateFarm({ cropId: id });
                onNavigate("processing");
              }}
            />
          )}
          {tab === "machines" && (
            <Card title="План переработки">
              {farm.jars + farm.kegs > 0 && (
                <div className="machine-overview">
                  {[
                    {
                      id: "preservesJar" as const,
                      label: "Банки",
                      total: farm.jars,
                    },
                    { id: "keg" as const, label: "Бочки", total: farm.kegs },
                  ].map((m) => (
                    <div className="machine-card" key={m.id}>
                      <GameIcon id={m.id} size={40} />
                      <h3 className="t-h3">{m.label}</h3>
                      <strong>
                        {plan.processing.machineUsage[m.id].used} / {m.total}
                      </strong>
                      <span className="t-caption">
                        {count(plan.processing.machineUsage[m.id].batches)}{" "}
                        загрузок
                      </span>
                      <div className="capacity-track">
                        <i
                          style={{
                            width: `${Math.min(100, plan.processing.machineUsage[m.id].utilization * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {plan.processing.batches.length ? (
                <div className="manager-table-wrap">
                  <table className="farm-table">
                    <thead>
                      <tr>
                        <th>Культура</th>
                        <th>Машина</th>
                        <th>Загрузить</th>
                        <th>Готово</th>
                        <th>Продуктов</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.processing.batches
                        .slice(0, 60)
                        .map((batch, index) => (
                          <tr key={index}>
                            <td>
                              <GameIcon id={batch.cropId} />{" "}
                              {findCrop(batch.cropId)?.nameRu}
                            </td>
                            <td>
                              {batch.type === "keg" ? "Бочка" : "Банка"} ×{" "}
                              {batch.machineCount}
                            </td>
                            <td>
                              {gameDateLabel(
                                batch.startDay,
                                farm.calendarSeason,
                                farm.year,
                              )}
                              <small className="block t-caption">
                                {gameTimeLabel(batch.startMinute)}
                              </small>
                            </td>
                            <td>
                              {gameDateLabel(
                                batch.readyDay,
                                farm.calendarSeason,
                                farm.year,
                              )}
                              <small className="block t-caption">
                                {gameTimeLabel(batch.readyMinute)}
                              </small>
                            </td>
                            <td>{count(batch.units)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="manager-empty">
                  <span>
                    {farm.jars + farm.kegs === 0
                      ? "Машины не указаны."
                      : "В плане нет загрузок."}
                  </span>
                  <Button
                    size="sm"
                    tone="primary-light"
                    onClick={() => requestSettings("machines")}
                  >
                    {farm.jars + farm.kegs === 0
                      ? "Указать машины"
                      : "Изменить машины"}
                  </Button>
                </div>
              )}
              {plan.processing.batches.length > 60 && (
                <p className="t-caption mt-3">
                  Показаны первые 60 загрузок. Полный план — в CSV.
                </p>
              )}
            </Card>
          )}
          {warnings.length > 0 && (
            <div className="planner-warnings" role="status">
              {warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          )}
          <Card>
            <div className="section-title">
              <h2 className="t-h2">
                <GameIcon id="calendar" size={24} /> Календарь
              </h2>
              <span className="t-caption">
                До {gameDateLabel(plan.endDay, farm.calendarSeason, farm.year)}
              </span>
            </div>
            <div className="manager-calendar">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
                <span key={day} className="calendar-weekday" aria-hidden="true">
                  {day}
                </span>
              ))}
              {Array.from(
                { length: Math.min(28, plan.endDay) },
                (_, i) => i + 1,
              ).map((day) => {
                const actions = plan.actions.filter((a) => a.day === day);
                const harvest = actions.some((a) => a.type === "harvest");
                const sow = actions.some((a) => a.type === "sow");
                return (
                  <button
                    key={day}
                    aria-pressed={selectedDay === day}
                    aria-current={day === farm.plantDay ? "date" : undefined}
                    aria-label={`${gameDateLabel(day, farm.calendarSeason, farm.year)}${harvest ? ", сбор урожая" : ""}${sow ? ", посадка" : ""}`}
                    className="manager-calendar-day"
                    data-today={day === farm.plantDay}
                    data-harvest={harvest}
                    onClick={() => setSelectedDay(day)}
                  >
                    <span>{day}</span>
                    <span className="calendar-marks">
                      {sow && <Sprout size={11} />} {harvest && <span>●</span>}
                      {actions.some((a) => a.type === "collect") && (
                        <FlaskConical size={10} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="calendar-action-list">
              <h3 className="t-h3">
                {gameDateLabel(selectedDay, farm.calendarSeason, farm.year)}
              </h3>
              {calendarActions.length ? (
                calendarActions.map((a) => <ActionLine key={a.id} action={a} />)
              ) : (
                <span className="t-caption">Нет операций по плану.</span>
              )}
            </div>
            {plan.endDay > 28 && (
              <details className="manager-details mt-4">
                <summary>После 28-го дня</summary>
                <div className="grid gap-2 mt-3">
                  {displayActions
                    .filter((a) => a.day > 28)
                    .slice(0, 100)
                    .map((a) => (
                      <ActionLine
                        key={a.id}
                        action={a}
                        showDay
                        season={farm.calendarSeason}
                        year={farm.year}
                      />
                    ))}
                </div>
              </details>
            )}
          </Card>
          {upcoming.length > 0 && (
            <details className="manager-details farm-card">
              <summary>Операции на неделю · {upcoming.length}</summary>
              <div className="grid gap-3 mt-4">
                {upcoming.slice(0, 40).map((a) => (
                  <ActionLine
                    key={a.id}
                    action={a}
                    showDay
                    season={farm.calendarSeason}
                    year={farm.year}
                  />
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
      <HarvestDialog
        action={harvestAction}
        onClose={() => {
          setHarvestAction(null);
        }}
        onFocusFallback={() => {
          managerTabs.current
            ?.querySelector<HTMLElement>('[aria-pressed="true"]')
            ?.focus({ preventScroll: true });
        }}
      />
    </div>
  );
}
function XIcon() {
  return <span aria-hidden="true">×</span>;
}
function ManagerStat({
  label,
  value,
  icon,
  active = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  active?: boolean;
}) {
  return (
    <div className={`manager-kpi ${active ? "active" : ""}`}>
      <span className="manager-kpi-label">
        {icon}
        {label}
      </span>
      <strong className="tabnum">{value}</strong>
    </div>
  );
}
function ActionLine({
  action: a,
  showDay = false,
  season = "spring",
  year = 1,
}: {
  action: FarmAction;
  showDay?: boolean;
  season?: Season;
  year?: number;
}) {
  return (
    <div className="calendar-action">
      <span className="task-icon">
        <GameIcon id={a.cropId} size={32} />
      </span>
      <span className="flex-1">
        {showDay && <b>{gameDateLabel(a.day, season, year)} · </b>}
        {ACTION_NAMES[a.type]} · {findCrop(a.cropId)?.nameRu}
      </span>
      <b className="tabnum">
        {count(a.quantity)}{" "}
        {a.type === "sow" || a.type === "harvest" || a.type === "clear"
          ? "кл."
          : "шт."}
      </b>
      {a.machine && (
        <span className="t-caption">
          {a.machine === "keg" ? "бочка" : "банка"}
        </span>
      )}
      {a.cost !== undefined && (
        <span className="t-caption">{gold(a.cost)}</span>
      )}
    </div>
  );
}
