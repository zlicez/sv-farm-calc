import { useMemo, useState } from "react";
import { CROPS } from "@/data/crops";
import { compareProcessing } from "@/lib/formulas/processingProfit";
import { Card } from "@/components/ui/Card";
import { Toggle } from "@/components/ui/Select";
import { Pill, SeasonBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { gold } from "@/lib/utils/format";
import { Droplet, Search } from "lucide-react";

export function ProcessingPage() {
  const [tiller, setTiller] = useState(true);
  const [artisan, setArtisan] = useState(true);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    return CROPS.map((c) => ({
      crop: c,
      cmp: compareProcessing(c.id, tiller, artisan),
    }))
      .filter(({ cmp }) => cmp !== null)
      .filter(({ crop: c }) =>
        query
          ? c.nameRu.toLowerCase().includes(query.toLowerCase()) ||
            c.nameEn.toLowerCase().includes(query.toLowerCase())
          : true,
      );
  }, [tiller, artisan, query]);

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="t-display flex items-center gap-2">
          <Droplet /> Переработка: продажа vs банка vs бочка
        </h1>
        <p className="t-body mt-1 max-w-prose">
          Ключевая колонка — <b>g / день / машина</b>. Она учитывает время переработки,
          поэтому дорогое вино не всегда выигрывает у быстрой продажи.
          Подсветка зелёным — лучший канал для культуры.
        </p>
      </header>

      <Card>
        <div className="grid md:grid-cols-[1fr_auto_auto] gap-3 items-end">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-soil-500" />
            <label className="sr-only" htmlFor="proc-search">Поиск культуры</label>
            <input
              id="proc-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск культуры…"
              className="farm-input pl-9"
            />
          </div>
          <Toggle label="Земледелец (+10%)" checked={tiller} onChange={setTiller} />
          <Toggle label="Ремесленник (+40%)" checked={artisan} onChange={setArtisan} />
        </div>
        <div className="mt-3 t-caption">
          Найдено культур: <b>{rows.length}</b>
        </div>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="Ничего не найдено"
          description="Попробуйте сбросить поиск или проверьте раскладку клавиатуры."
        />
      ) : (
        <Card flush>
          <div className="overflow-x-auto">
            <table className="farm-table">
              <thead>
                <tr>
                  <th>Культура</th>
                  <th>Сезон</th>
                  <th>Сырьё</th>
                  <th>Банка</th>
                  <th>Бочка</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ crop, cmp }) => {
                  if (!cmp) return null;
                  return (
                    <tr key={crop.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="text-xl select-none" aria-hidden="true">{crop.icon}</span>
                          <div>
                            <div className="font-semibold text-soil-700">{crop.nameRu}</div>
                            <div className="t-caption">{crop.nameEn}</div>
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
                      <Cell
                        product={crop.nameRu}
                        price={cmp.raw.pricePerUnit}
                        days={cmp.raw.processingDays}
                        perDay={cmp.raw.profitPerDayPerMachine}
                        best={cmp.bestByProfitPerDay === "raw"}
                      />
                      <Cell
                        product={cmp.preservesJar?.productName}
                        price={cmp.preservesJar?.pricePerUnit}
                        days={cmp.preservesJar?.processingDays}
                        perDay={cmp.preservesJar?.profitPerDayPerMachine}
                        best={cmp.bestByProfitPerDay === "preservesJar"}
                      />
                      <Cell
                        product={cmp.keg?.productName}
                        price={cmp.keg?.pricePerUnit}
                        days={cmp.keg?.processingDays}
                        perDay={cmp.keg?.profitPerDayPerMachine}
                        best={cmp.bestByProfitPerDay === "keg"}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function Cell({
  product,
  price,
  days,
  perDay,
  best,
}: {
  product?: string;
  price?: number;
  days?: number;
  perDay?: number;
  best?: boolean;
}) {
  if (!product || price === undefined || days === undefined || perDay === undefined) {
    return (
      <td>
        <span className="t-caption">—</span>
      </td>
    );
  }
  return (
    <td
      style={
        best
          ? {
              background: "color-mix(in srgb, var(--color-leaf-100) 70%, transparent)",
              boxShadow: "inset 3px 0 0 var(--color-leaf-500)",
            }
          : undefined
      }
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold text-soil-700 truncate">{product}</span>
        {best && <Pill tone="success">★</Pill>}
      </div>
      <div className="t-caption tabnum mt-0.5">
        {gold(price)} · {days === 0 ? "0" : days.toFixed(2)} д. ·{" "}
        <b style={{ color: best ? "var(--color-leaf-700)" : "var(--color-soil-700)" }}>
          {perDay.toFixed(0)}g/день
        </b>
      </div>
    </td>
  );
}
