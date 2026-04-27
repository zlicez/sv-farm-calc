import { useMemo, useState } from "react";
import type { Crop, Season } from "@/types/crop";
import type { ProfitBreakdown, ProfitInputs } from "@/types/calculator";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { gold, goldPerDay, pct } from "@/lib/utils/format";
import { Search, ArrowUp, ArrowDown } from "lucide-react";
import { SeasonBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type SortKey = "profitPerDay" | "netProfit" | "growthDays" | "seedPrice" | "name";

export function CropTable({
  crops,
  baseInputs,
}: {
  crops: Crop[];
  baseInputs: Omit<ProfitInputs, "cropId">;
}) {
  const [query, setQuery] = useState("");
  const [season, setSeason] = useState<Season | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("profitPerDay");
  const [asc, setAsc] = useState(false);

  const rows = useMemo(() => {
    const list = crops
      .filter((c) =>
        season === "all" ? true : c.seasons.includes(season as Season) || c.seasons.includes("any"),
      )
      .filter((c) =>
        query
          ? c.nameRu.toLowerCase().includes(query.toLowerCase()) ||
            c.nameEn.toLowerCase().includes(query.toLowerCase())
          : true,
      )
      .map((c) => ({ crop: c, profit: calcProfit({ ...baseInputs, cropId: c.id }) }));

    list.sort((a, b) => {
      const dir = asc ? 1 : -1;
      switch (sortKey) {
        case "profitPerDay":
          return (a.profit.profitPerDay - b.profit.profitPerDay) * dir;
        case "netProfit":
          return (a.profit.netProfit - b.profit.netProfit) * dir;
        case "growthDays":
          return (a.crop.growthDays - b.crop.growthDays) * dir;
        case "seedPrice":
          return (a.crop.seedPrice - b.crop.seedPrice) * dir;
        case "name":
          return a.crop.nameRu.localeCompare(b.crop.nameRu) * dir;
      }
    });
    return list;
  }, [crops, baseInputs, query, season, sortKey, asc]);

  const maxProfitPerDay = Math.max(...rows.map((r) => r.profit.profitPerDay), 1);

  return (
    <div className="grid gap-3">
      {/* Filters */}
      <Card density="compact">
        <div className="grid md:grid-cols-[1fr_auto_auto] gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-soil-500" aria-hidden="true" />
            <label htmlFor="enc-search" className="sr-only">Поиск культуры</label>
            <input
              id="enc-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию (ru / en)…"
              className="farm-input pl-9"
            />
          </div>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value as Season | "all")}
            className="farm-select"
            aria-label="Фильтр по сезону"
          >
            <option value="all">Все сезоны</option>
            <option value="spring">🌱 Весна</option>
            <option value="summer">☀️ Лето</option>
            <option value="fall">🍂 Осень</option>
            <option value="any">🏝️ Многосезонные</option>
          </select>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="t-caption">
            Найдено культур: <b>{rows.length}</b>
          </span>
          {(query || season !== "all") && (
            <Button
              tone="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setSeason("all");
              }}
            >
              Сбросить фильтры
            </Button>
          )}
        </div>
      </Card>

      {/* Table */}
      {rows.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="Ничего не найдено"
          description="Попробуйте сбросить фильтры или ввести другое название."
          action={
            <Button
              onClick={() => {
                setQuery("");
                setSeason("all");
              }}
              size="sm"
            >
              Сбросить фильтры
            </Button>
          }
        />
      ) : (
        <Card flush>
          <div className="overflow-x-auto">
            <table className="farm-table">
              <thead>
                <tr>
                  <th>#</th>
                  <SortableTh
                    label="Культура"
                    isActive={sortKey === "name"}
                    asc={asc}
                    onClick={() => toggleSort("name", sortKey, asc, setSortKey, setAsc)}
                  />
                  <th>Сезон</th>
                  <SortableTh
                    label="Семена"
                    numeric
                    isActive={sortKey === "seedPrice"}
                    asc={asc}
                    onClick={() => toggleSort("seedPrice", sortKey, asc, setSortKey, setAsc)}
                  />
                  <th data-numeric="true">Цена</th>
                  <th data-numeric="true">Сборов</th>
                  <SortableTh
                    label="Дней"
                    numeric
                    isActive={sortKey === "growthDays"}
                    asc={asc}
                    onClick={() => toggleSort("growthDays", sortKey, asc, setSortKey, setAsc)}
                  />
                  <SortableTh
                    label="Прибыль"
                    numeric
                    isActive={sortKey === "netProfit"}
                    asc={asc}
                    onClick={() => toggleSort("netProfit", sortKey, asc, setSortKey, setAsc)}
                  />
                  <SortableTh
                    label="/день"
                    numeric
                    isActive={sortKey === "profitPerDay"}
                    asc={asc}
                    onClick={() => toggleSort("profitPerDay", sortKey, asc, setSortKey, setAsc)}
                  />
                  <th data-numeric="true">ROI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ crop, profit }, idx) => (
                  <CropRow
                    key={crop.id}
                    idx={idx + 1}
                    crop={crop}
                    profit={profit}
                    maxPerDay={maxProfitPerDay}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function toggleSort(
  key: SortKey,
  current: SortKey,
  asc: boolean,
  setKey: (k: SortKey) => void,
  setAsc: (v: boolean) => void,
) {
  if (key === current) setAsc(!asc);
  else {
    setKey(key);
    setAsc(false);
  }
}

function SortableTh({
  label,
  isActive,
  asc,
  onClick,
  numeric,
}: {
  label: string;
  isActive: boolean;
  asc: boolean;
  onClick: () => void;
  numeric?: boolean;
}) {
  return (
    <th
      data-sortable="true"
      data-active={isActive ? "true" : undefined}
      data-numeric={numeric ? "true" : undefined}
      aria-sort={isActive ? (asc ? "ascending" : "descending") : "none"}
      onClick={onClick}
    >
      <span className={`inline-flex items-center gap-1 ${numeric ? "justify-end w-full" : ""}`}>
        {label}
        {isActive ? (
          asc ? <ArrowUp size={11} /> : <ArrowDown size={11} />
        ) : (
          <span className="opacity-40">↕</span>
        )}
      </span>
    </th>
  );
}

function CropRow({
  idx,
  crop,
  profit,
  maxPerDay,
}: {
  idx: number;
  crop: Crop;
  profit: ProfitBreakdown;
  maxPerDay: number;
}) {
  const intensity = Math.max(0, profit.profitPerDay / maxPerDay);
  return (
    <tr>
      <td className="text-soil-500 tabnum">{idx}</td>
      <td>
        <div className="flex items-center gap-2">
          <span className="text-xl select-none" aria-hidden="true">{crop.icon}</span>
          <div className="min-w-0">
            <div className="font-semibold text-soil-700 truncate">{crop.nameRu}</div>
            <div className="t-caption truncate">{crop.nameEn}</div>
          </div>
        </div>
      </td>
      <td>
        <div className="flex flex-wrap gap-1">
          {crop.seasons.map((s) => (
            <SeasonBadge key={s} season={s} />
          ))}
        </div>
      </td>
      <td data-numeric="true">{gold(crop.seedPrice)}</td>
      <td data-numeric="true">{gold(crop.sellPriceBase)}</td>
      <td data-numeric="true">{profit.harvests}</td>
      <td data-numeric="true">{profit.totalGrowthDays || "—"}</td>
      <td data-numeric="true" className="font-semibold">{gold(profit.netProfit)}</td>
      <td
        data-numeric="true"
        className="font-bold"
        style={{
          background:
            intensity > 0
              ? `linear-gradient(90deg, color-mix(in srgb, var(--color-leaf-200) ${intensity * 50}%, transparent) 0%, transparent ${intensity * 100}%)`
              : undefined,
        }}
      >
        {goldPerDay(profit.profitPerDay)}
      </td>
      <td data-numeric="true">{pct(profit.roiPercent, 0)}</td>
    </tr>
  );
}
