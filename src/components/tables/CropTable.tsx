import { Fragment, useMemo, useState } from "react";
import type { Crop, Season } from "@/types/crop";
import type { ProfitBreakdown, ProfitInputs } from "@/types/calculator";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { gold, goldPerDay } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/csv";
import {
  Search,
  ArrowUp,
  ArrowDown,
  Download,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { SeasonBadge, Pill } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { GameIcon } from "@/components/ui/GameIcon";

type SortKey =
  | "profitPerDay"
  | "netProfit"
  | "growthDays"
  | "seedPrice"
  | "sellPrice"
  | "name";
type Category = Crop["productType"] | "all";

const SORT_LABELS: Record<SortKey, string> = {
  profitPerDay: "Прибыль в день",
  netProfit: "Прибыль за период",
  growthDays: "Первый урожай",
  seedPrice: "Цена семян",
  sellPrice: "Цена урожая",
  name: "Название",
};

export function CropTable({
  crops,
  baseInputs,
}: {
  crops: Crop[];
  baseInputs: Omit<ProfitInputs, "cropId">;
}) {
  const [query, setQuery] = useState("");
  const [season, setSeason] = useState<Season | "all">("all");
  const [category, setCategory] = useState<Category>("all");
  const [regrowthOnly, setRegrowthOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("profitPerDay");
  const [asc, setAsc] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("ru");
    const list = crops
      .filter(
        (crop) =>
          season === "all" || season === "any" || crop.seasons.includes(season),
      )
      .filter((crop) => category === "all" || crop.productType === category)
      .filter((crop) => !regrowthOnly || crop.regrowthDays !== null)
      .filter(
        (crop) =>
          !search ||
          `${crop.nameRu} ${crop.nameEn}`
            .toLocaleLowerCase("ru")
            .includes(search),
      )
      .map((crop) => {
        const greenhouse =
          season === "any" ||
          (season === "all" && crop.seasons.includes("any"));
        const calculationSeason = season === "all" ? crop.seasons[0] : season;
        return {
          crop,
          profit: calcProfit({
            ...baseInputs,
            cropId: crop.id,
            season: calculationSeason,
            greenhouse,
            horizonDays: season === "any" ? 112 : baseInputs.seasonLength,
          }),
        };
      });
    const sortValue = ({
      crop,
      profit,
    }: {
      crop: Crop;
      profit: ProfitBreakdown;
    }) => {
      switch (sortKey) {
        case "profitPerDay":
          return profit.profitPerDay;
        case "netProfit":
          return profit.netProfit;
        case "growthDays":
          return crop.growthDays;
        case "seedPrice":
          return crop.seedPrice;
        case "sellPrice":
          return crop.sellPriceBase;
        case "name":
          return 0;
      }
    };
    return list.sort((a, b) => {
      const order =
        sortKey === "name"
          ? a.crop.nameRu.localeCompare(b.crop.nameRu, "ru")
          : sortValue(a) - sortValue(b);
      return (
        order * (asc ? 1 : -1) ||
        a.crop.nameRu.localeCompare(b.crop.nameRu, "ru")
      );
    });
  }, [crops, baseInputs, query, season, category, regrowthOnly, sortKey, asc]);

  const hasFilters =
    query !== "" || season !== "all" || category !== "all" || regrowthOnly;
  const resetFilters = () => {
    setQuery("");
    setSeason("all");
    setCategory("all");
    setRegrowthOnly(false);
  };
  const changeSort = (key: SortKey) => {
    if (key === sortKey) setAsc(!asc);
    else {
      setSortKey(key);
      setAsc(key === "name" || key === "growthDays" || key === "seedPrice");
    }
  };
  const exportRows = () =>
    downloadCsv(
      "stardew-crops.csv",
      [
        "Культура",
        "English",
        "Сезоны",
        "Семена (g)",
        "Цена урожая (g)",
        "Первый урожай (дни)",
        "Повторный урожай (дни)",
        "Сборов",
        "Прибыль (g)",
        "Прибыль в день (g)",
        "Источник семян",
      ],
      rows.map(({ crop, profit }) => [
        crop.nameRu,
        crop.nameEn,
        crop.seasons.join(", "),
        crop.seedPrice || "Не продаются",
        crop.sellPriceBase,
        crop.growthDays,
        crop.regrowthDays,
        profit.harvests,
        profit.netProfit,
        Number(profit.profitPerDay.toFixed(2)),
        crop.seedSource,
      ]),
    );

  return (
    <div className="grid gap-4">
      <Card className="table-toolbar">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <label
              htmlFor="enc-search"
              className="block text-sm font-semibold text-soil-700 mb-1"
            >
              Найти культуру
            </label>
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-soil-500"
                aria-hidden="true"
              />
              <input
                id="enc-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Название культуры"
                className="farm-input !pl-10"
              />
            </div>
          </div>
          <Select
            label="Сезон"
            value={season}
            onChange={(e) => setSeason(e.target.value as Season | "all")}
          >
            <option value="all">Все сезоны</option>
            <option value="spring">Весна</option>
            <option value="summer">Лето</option>
            <option value="fall">Осень</option>
            <option value="winter">Зима</option>
            <option value="any">Теплица · 112 дней</option>
          </Select>
          <Select
            label="Тип культуры"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            <option value="all">Все культуры</option>
            <option value="vegetable">Овощи</option>
            <option value="fruit">Фрукты и ягоды</option>
            <option value="flower">Цветы</option>
            <option value="grain">Злаки</option>
            <option value="forage">Дикоросы</option>
            <option value="seed">Зёрна и семена</option>
            <option value="other">Особые культуры</option>
          </Select>
          <Select
            label="Сортировка"
            value={sortKey}
            onChange={(e) => changeSort(e.target.value as SortKey)}
          >
            {Object.entries(SORT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer text-soil-700">
            <input
              type="checkbox"
              checked={regrowthOnly}
              onChange={(e) => setRegrowthOnly(e.target.checked)}
              className="accent-leaf-600 h-4 w-4"
            />
            Только повторный урожай
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="t-caption mr-1" aria-live="polite">
              Культур: <b>{rows.length}</b>
            </span>
            <Button
              tone="ghost"
              size="sm"
              onClick={() => setAsc(!asc)}
              iconLeft={asc ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
              aria-label={
                asc ? "Сортировать по убыванию" : "Сортировать по возрастанию"
              }
            >
              {asc ? "По возрастанию" : "По убыванию"}
            </Button>
            {hasFilters && (
              <Button
                tone="ghost"
                size="sm"
                onClick={resetFilters}
                iconLeft={<RotateCcw size={14} />}
              >
                Сбросить
              </Button>
            )}
            <Button
              tone="primary-light"
              size="sm"
              onClick={exportRows}
              disabled={rows.length === 0}
              iconLeft={<Download size={14} />}
            >
              CSV
            </Button>
          </div>
        </div>
      </Card>
      {rows.length === 0 ? (
        <EmptyState
          icon={<GameIcon id="seeds" size={48} />}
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
          <Card flush className="desktop-crop-table hidden md:block">
            <div className="overflow-x-auto">
              <table className="farm-table">
                <caption className="sr-only">
                  Культуры, цены семян, сроки роста и прибыль при обычной
                  продаже
                </caption>
                <thead>
                  <tr>
                    <SortableTh
                      label="Культура"
                      active={sortKey === "name"}
                      asc={asc}
                      onClick={() => changeSort("name")}
                    />
                    <th scope="col">Сезон</th>
                    <SortableTh
                      label="Семена"
                      numeric
                      active={sortKey === "seedPrice"}
                      asc={asc}
                      onClick={() => changeSort("seedPrice")}
                    />
                    <SortableTh
                      label="Урожай"
                      numeric
                      active={sortKey === "sellPrice"}
                      asc={asc}
                      onClick={() => changeSort("sellPrice")}
                    />
                    <SortableTh
                      label="Рост"
                      numeric
                      active={sortKey === "growthDays"}
                      asc={asc}
                      onClick={() => changeSort("growthDays")}
                    />
                    <th scope="col" data-numeric="true">
                      Сборов
                    </th>
                    <SortableTh
                      label="Прибыль"
                      numeric
                      active={sortKey === "netProfit"}
                      asc={asc}
                      onClick={() => changeSort("netProfit")}
                    />
                    <SortableTh
                      label="В день"
                      numeric
                      active={sortKey === "profitPerDay"}
                      asc={asc}
                      onClick={() => changeSort("profitPerDay")}
                    />
                    <th scope="col">
                      <span className="sr-only">Подробности</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ crop, profit }) => (
                    <Fragment key={crop.id}>
                      <tr>
                        <td>
                          <CropIdentity crop={crop} />
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {crop.seasons.map((s) => (
                              <SeasonBadge key={s} season={s} />
                            ))}
                          </div>
                        </td>
                        <td data-numeric="true">
                          {crop.seedPrice > 0 ? (
                            gold(crop.seedPrice)
                          ) : (
                            <span className="t-caption">Не продаются</span>
                          )}
                        </td>
                        <td data-numeric="true">{gold(crop.sellPriceBase)}</td>
                        <td data-numeric="true">
                          {crop.growthDays} д.
                          <div className="t-caption">
                            {crop.regrowthDays === null
                              ? "Новый посев"
                              : `Далее каждые ${crop.regrowthDays} д.`}
                          </div>
                        </td>
                        <td data-numeric="true">{profit.harvests}</td>
                        <td data-numeric="true" className="font-semibold">
                          {gold(profit.netProfit)}
                        </td>
                        <td
                          data-numeric="true"
                          className="font-semibold text-leaf-700"
                        >
                          {goldPerDay(profit.profitPerDay)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="farm-button !p-2"
                            data-tone="ghost"
                            aria-label={`Подробности: ${crop.nameRu}`}
                            aria-expanded={expanded === crop.id}
                            aria-controls={`crop-details-${crop.id}`}
                            onClick={() =>
                              setExpanded(expanded === crop.id ? null : crop.id)
                            }
                          >
                            <ChevronDown
                              size={16}
                              className={
                                expanded === crop.id ? "rotate-180" : ""
                              }
                            />
                          </button>
                        </td>
                      </tr>
                      {expanded === crop.id && (
                        <tr id={`crop-details-${crop.id}`}>
                          <td colSpan={9}>
                            <CropDetails crop={crop} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="mobile-crop-cards grid gap-3 md:hidden">
            {rows.map(({ crop, profit }) => (
              <Card key={crop.id} density="compact">
                <div className="flex items-start justify-between gap-3">
                  <CropIdentity crop={crop} />
                  <div className="text-right">
                    <div className="font-semibold text-leaf-700 tabnum">
                      {goldPerDay(profit.profitPerDay)}
                    </div>
                    <div className="t-caption">
                      {gold(profit.netProfit)} за период
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mt-3">
                  {crop.seasons.map((s) => (
                    <SeasonBadge key={s} season={s} />
                  ))}
                  {crop.regrowthDays !== null && (
                    <Pill tone="leaf">Повторный урожай</Pill>
                  )}
                </div>
                <dl className="grid grid-cols-3 gap-3 mt-4 text-sm">
                  <div>
                    <dt className="t-caption">Семена</dt>
                    <dd className="font-semibold mt-1">
                      {crop.seedPrice > 0
                        ? gold(crop.seedPrice)
                        : "Не продаются"}
                    </dd>
                  </div>
                  <div>
                    <dt className="t-caption">Первый урожай</dt>
                    <dd className="font-semibold mt-1">{crop.growthDays} д.</dd>
                  </div>
                  <div>
                    <dt className="t-caption">Сборов</dt>
                    <dd className="font-semibold mt-1">{profit.harvests}</dd>
                  </div>
                </dl>
                <details className="mt-4 pt-3 border-t border-soil-200">
                  <summary className="text-sm text-soil-600 cursor-pointer">
                    Семена и свойства
                  </summary>
                  <div className="mt-3">
                    <CropDetails crop={crop} />
                  </div>
                </details>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CropIdentity({ crop }: { crop: Crop }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-2xl select-none" aria-hidden="true">
        <GameIcon id={crop.id} size={32} />
      </span>
      <div>
        <div className="font-semibold text-soil-800">{crop.nameRu}</div>
        <div className="t-caption">{crop.nameEn}</div>
      </div>
    </div>
  );
}
function CropDetails({ crop }: { crop: Crop }) {
  return (
    <div className="grid gap-2 text-sm text-soil-600">
      <p>
        <b className="text-soil-700">Семена:</b>{" "}
        {crop.seedSource ?? "Получение вне магазина"}
        {crop.yearAvailable === 2 ? " · со второго года" : ""}.
      </p>
      <p>
        <b className="text-soil-700">Цена, обычное качество:</b>{" "}
        {gold(crop.sellPriceBase)} / шт.
      </p>
      {crop.obtainHint && <p>{crop.obtainHint}</p>}
      {crop.notes && <p>{crop.notes}</p>}
      {crop.seedPrice === 0 && (
        <p>Семена нужно получить заранее; стоимость в расчёте — 0g.</p>
      )}
    </div>
  );
}
function SortableTh({
  label,
  active,
  asc,
  onClick,
  numeric,
}: {
  label: string;
  active: boolean;
  asc: boolean;
  onClick: () => void;
  numeric?: boolean;
}) {
  return (
    <th
      scope="col"
      data-sortable="true"
      data-active={active ? "true" : undefined}
      data-numeric={numeric ? "true" : undefined}
      aria-sort={active ? (asc ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1.5 py-1 ${numeric ? "justify-end w-full" : ""}`}
        aria-label={`Сортировать: ${label}`}
      >
        {label}
        {active ? (
          asc ? (
            <ArrowUp size={13} />
          ) : (
            <ArrowDown size={13} />
          )
        ) : (
          <span className="opacity-40" aria-hidden="true">
            ↕
          </span>
        )}
      </button>
    </th>
  );
}
