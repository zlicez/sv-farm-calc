import { useMemo, useState } from "react";
import { CROPS, findCrop } from "@/data/crops";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { compareProcessing } from "@/lib/formulas/processingProfit";
import type { ProcessingType } from "@/types/crop";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { Stat } from "@/components/ui/Stat";
import { Select, Toggle } from "@/components/ui/Select";
import { NumberField } from "@/components/ui/Input";
import { Pill, SeasonBadge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { dayLabel, gold, goldPerDay, pct } from "@/lib/utils/format";
import { Sprout, Calculator, Coins, Clock, FlaskConical } from "lucide-react";

export function CropCalculatorPage() {
  const [cropId, setCropId] = useState<string>("strawberry");
  const [plantDay, setPlantDay] = useState(1);
  const [seasonLength, setSeasonLength] = useState(28);
  const [plants, setPlants] = useState(20);
  const [tillerBonus, setTillerBonus] = useState(true);
  const [artisanBonus, setArtisanBonus] = useState(false);
  const [processing, setProcessing] = useState<ProcessingType>("raw");

  const crop = findCrop(cropId);

  const profit = useMemo(
    () =>
      calcProfit({
        cropId,
        plantDay,
        seasonLength,
        plants,
        tillerBonus,
        artisanBonus,
        processing,
      }),
    [cropId, plantDay, seasonLength, plants, tillerBonus, artisanBonus, processing],
  );

  const peers = useMemo(() => {
    if (!crop) return [];
    return CROPS.filter((c) => c.id !== crop.id && c.seasons.some((s) => crop.seasons.includes(s)))
      .map((c) => ({
        crop: c,
        profit: calcProfit({
          cropId: c.id,
          plantDay,
          seasonLength,
          plants,
          tillerBonus,
          artisanBonus,
          processing: "raw",
        }),
      }))
      .sort((a, b) => b.profit.profitPerDay - a.profit.profitPerDay)
      .slice(0, 5);
  }, [crop, plantDay, seasonLength, plants, tillerBonus, artisanBonus]);

  const proc = compareProcessing(cropId, tillerBonus, artisanBonus);

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="t-display flex items-center gap-2">
          <Sprout /> Калькулятор культуры
        </h1>
        <p className="t-body mt-1 max-w-prose">
          Подберите день посадки, количество клеток и канал продажи — увидите все ключевые метрики
          и сразу сможете сравнить с другими культурами того же сезона.
        </p>
      </header>

      <div className="grid lg:grid-cols-[400px_1fr] gap-4 items-start">
        {/* ─── Inputs ─── */}
        <Card title="Параметры" icon={<Calculator size={18} />}>
          <div className="grid gap-3">
            <Select label="Культура" value={cropId} onChange={(e) => setCropId(e.target.value)}>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.nameRu}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="День посадки"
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

            <NumberField
              label="Количество клеток"
              min={1}
              value={plants}
              onChange={(e) => setPlants(Math.max(0, +e.target.value || 0))}
              hint="Сколько растений вы реально посадите."
            />

            <Select
              label="Канал продажи"
              value={processing}
              onChange={(e) => setProcessing(e.target.value as ProcessingType)}
              hint="Влияет на цену и время до получения денег."
            >
              <option value="raw">Обычная продажа</option>
              <option value="preservesJar">Банка для консервирования</option>
              <option value="keg">Бочка</option>
            </Select>

            <div className="grid gap-2.5 mt-1 pt-3 border-t border-dashed border-soil-200">
              <Toggle
                label="Земледелец (+10%)"
                checked={tillerBonus}
                onChange={setTillerBonus}
                hint="Действует на все культуры при обычной продаже."
              />
              <Toggle
                label="Ремесленник (+40%)"
                checked={artisanBonus}
                onChange={setArtisanBonus}
                hint="Действует на банки и бочки."
              />
            </div>
          </div>
        </Card>

        {/* ─── Results ─── */}
        <div className="grid gap-4">
          {/* Crop hero */}
          {crop && (
            <Card variant="accent">
              <div className="flex flex-wrap items-start gap-4">
                <span className="text-5xl select-none" aria-hidden="true">{crop.icon}</span>
                <div className="flex-1 min-w-0">
                  <h2 className="t-h1">{crop.nameRu}</h2>
                  <div className="t-caption">{crop.nameEn}</div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {crop.seasons.map((s) => (
                      <SeasonBadge key={s} season={s} />
                    ))}
                    <Pill tone="leaf">Семя {gold(crop.seedPrice)}</Pill>
                    <Pill tone="sun">Цена {gold(crop.sellPriceBase)}</Pill>
                    <Pill tone="berry">Рост {crop.growthDays} д.</Pill>
                    {crop.regrowthDays !== null && (
                      <Pill tone="info">Регенерация {crop.regrowthDays} д.</Pill>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-auto">
                  <div className="t-label">Прибыль / день</div>
                  <div
                    className="text-4xl font-extrabold tabnum leading-none mt-1"
                    style={{
                      color:
                        profit.profitPerDay >= 20
                          ? "var(--color-success)"
                          : profit.profitPerDay > 0
                            ? "var(--color-soil-700)"
                            : "var(--color-danger)",
                    }}
                  >
                    {goldPerDay(profit.profitPerDay)}
                  </div>
                  <div className="t-caption mt-1">за сезон {gold(profit.netProfit)}</div>
                </div>
              </div>
              {crop.notes && <p className="mt-3 t-caption italic">{crop.notes}</p>}
            </Card>
          )}

          {profit.warnings.length > 0 && (
            <Alert tone="warning" title="Стоит проверить">
              <ul className="list-disc pl-4 space-y-0.5">
                {profit.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </Alert>
          )}

          {/* Grouped stats: Урожай / Финансы / Время */}
          <Section title="Урожай" icon={<Sprout size={16} />}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Сборов" value={profit.harvests} tone={profit.harvests ? "good" : "bad"} />
              <Stat label="Дней роста" value={profit.totalGrowthDays || "—"} />
              <Stat label="Доход за сбор" value={gold(profit.revenuePerHarvest)} />
              <Stat label="Прибыль / клетка" value={gold(profit.profitPerPlant)} />
            </div>
          </Section>

          <Section title="Финансы" icon={<Coins size={16} />}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Выручка" value={gold(profit.revenueTotal)} />
              <Stat label="Стоимость семян" value={gold(profit.seedCostTotal)} />
              <Stat label="Чистая прибыль" value={gold(profit.netProfit)} tone="good" emphasized />
              <Stat
                label="ROI"
                value={pct(profit.roiPercent, 0)}
                hint={profit.seedCostTotal === 0 ? "семена бесплатные" : undefined}
              />
              <Stat label="Маржа" value={pct(profit.marginPercent, 0)} />
            </div>
          </Section>

          <Section title="Время" icon={<Clock size={16} />}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Stat label="Первый доход" value={dayLabel(profit.firstIncomeDay, seasonLength)} />
              <Stat label="Окупаемость" value={dayLabel(profit.breakEvenDay, seasonLength)} tone="info" />
              <Stat label="Доступно дней" value={profit.remainingDays} />
            </div>
          </Section>

          {/* Processing */}
          {proc && (
            <Section
              title="Каналы продажи"
              icon={<FlaskConical size={16} />}
              description="Самая дорогая продажа ≠ самая эффективная по времени."
            >
              <div className="grid md:grid-cols-3 gap-3">
                <ChannelCard
                  title="Сырьё"
                  product={crop?.nameRu ?? ""}
                  price={proc.raw.pricePerUnit}
                  days={proc.raw.processingDays}
                  perDay={proc.raw.profitPerDayPerMachine}
                  isBest={proc.bestByProfitPerDay === "raw"}
                />
                <ChannelCard
                  title="Банка"
                  product={proc.preservesJar?.productName ?? "недоступно"}
                  price={proc.preservesJar?.pricePerUnit ?? 0}
                  days={proc.preservesJar?.processingDays ?? 0}
                  perDay={proc.preservesJar?.profitPerDayPerMachine ?? 0}
                  isBest={proc.bestByProfitPerDay === "preservesJar"}
                  disabled={!proc.preservesJar}
                />
                <ChannelCard
                  title="Бочка"
                  product={proc.keg?.productName ?? "недоступно"}
                  price={proc.keg?.pricePerUnit ?? 0}
                  days={proc.keg?.processingDays ?? 0}
                  perDay={proc.keg?.profitPerDayPerMachine ?? 0}
                  isBest={proc.bestByProfitPerDay === "keg"}
                  disabled={!proc.keg}
                />
              </div>
              <p className="t-caption mt-2">
                Лучший по абсолютной цене: <b>{labelForType(proc.bestByAbsolute)}</b>. По эффективности
                на машину/день: <b>{labelForType(proc.bestByProfitPerDay)}</b>.
              </p>
            </Section>
          )}

          {/* Peers */}
          {peers.length > 0 && (
            <Section title="Альтернативы того же сезона" description="При тех же входах, обычная продажа.">
              <Card flush>
                <ol className="divide-y divide-soil-200">
                  {peers.map(({ crop: c, profit: p }) => (
                    <li key={c.id} className="px-4 py-3 flex items-center gap-3">
                      <span className="text-xl select-none" aria-hidden="true">{c.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-soil-700 truncate">{c.nameRu}</div>
                        <div className="t-caption">{c.nameEn}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold tabnum" style={{ color: "var(--color-leaf-600)" }}>
                          {goldPerDay(p.profitPerDay)}
                        </div>
                        <div className="t-caption">за сезон {gold(p.netProfit)}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function labelForType(t: ProcessingType): string {
  return t === "raw" ? "сырьё" : t === "preservesJar" ? "банка" : "бочка";
}

function ChannelCard({
  title,
  product,
  price,
  days,
  perDay,
  isBest,
  disabled,
}: {
  title: string;
  product: string;
  price: number;
  days: number;
  perDay: number;
  isBest: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      className="farm-card"
      data-variant={isBest ? "accent" : "default"}
      style={{ opacity: disabled ? 0.55 : 1 }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <h5 className="t-h3">{title}</h5>
        {isBest && <Pill tone="success">★ Лучший</Pill>}
      </div>
      <div className="t-caption mb-3 truncate">{product}</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Cell label="Цена" value={gold(price)} />
        <Cell label="Дней" value={days === 0 ? "0" : days.toFixed(2)} />
        <Cell label="g/день" value={perDay.toFixed(0)} highlight />
      </div>
    </div>
  );
}

function Cell({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className="rounded-md px-2 py-1.5"
      style={{ background: highlight ? "var(--color-leaf-50)" : "var(--color-cream-200)" }}
    >
      <div className="t-label">{label}</div>
      <div
        className="font-bold tabnum"
        style={{ color: highlight ? "var(--color-leaf-700)" : "var(--color-soil-700)" }}
      >
        {value}
      </div>
    </div>
  );
}
