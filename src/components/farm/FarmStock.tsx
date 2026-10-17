import { useMemo, useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { useFarm, numericInput } from "@/app/FarmContext";
import { CROPS, findCrop } from "@/data/crops";
import type { CropQuality } from "@/types/farm";
import { rawUnitPrice } from "@/lib/formulas/pricing";
import { gold } from "@/lib/utils/format";
import { createId } from "@/lib/utils/createId";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { CropSelect } from "@/components/ui/CropSelect";
import { GameIcon } from "@/components/ui/GameIcon";
import { NumberField } from "@/components/ui/Input";

const QUALITIES: CropQuality[] = ["normal", "silver", "gold", "iridium"];
const LABELS: Record<CropQuality, string> = {
  normal: "Обычное",
  silver: "Серебро",
  gold: "Золото",
  iridium: "Иридий",
};

export function FarmStock({
  onProcess,
}: {
  onProcess?: (cropId: string) => void;
}) {
  const { farm, harvestedLots, addStockLot, sellStock, updateFarm } = useFarm();
  const [cropId, setCropId] = useState(
    farm.cropId === "ancient_fruit_gh" ? "ancient_fruit" : farm.cropId,
  );
  const [quality, setQuality] = useState<CropQuality>("normal");
  const [count, setCount] = useState(1);
  const [message, setMessage] = useState("");
  const stock = useMemo(() => {
    const groups = new Map<string, Record<CropQuality, number>>();
    for (const lot of harvestedLots) {
      const counts = groups.get(lot.cropId) ?? {
        normal: 0,
        silver: 0,
        gold: 0,
        iridium: 0,
      };
      counts[lot.quality] += lot.units;
      groups.set(lot.cropId, counts);
    }
    return [...groups]
      .map(([id, counts]) => ({ crop: findCrop(id)!, counts }))
      .sort((a, b) => a.crop.nameRu.localeCompare(b.crop.nameRu, "ru"));
  }, [harvestedLots]);

  return (
    <div className="grid gap-4">
      {stock.map(({ crop, counts }) => {
        const total = QUALITIES.reduce((sum, item) => sum + counts[item], 0);
        const revenue = QUALITIES.reduce(
          (sum, item) =>
            sum + counts[item] * rawUnitPrice(crop, farm.tillerBonus, item),
          0,
        );
        return (
          <Card key={crop.id} density="compact">
            <div className="flex flex-wrap justify-between items-start gap-3">
              <h3 className="t-h3">
                <GameIcon id={crop.id} /> {crop.nameRu}
              </h3>
              <span className="tabnum font-semibold">
                {total.toLocaleString("ru-RU")} шт. · {gold(revenue)}
              </span>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              {QUALITIES.map((item) => (
                <div key={item}>
                  <dt className="t-caption">{LABELS[item]}</dt>
                  <dd className="font-semibold tabnum">
                    {counts[item].toLocaleString("ru-RU")}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2 mt-4">
              <Button
                size="sm"
                iconRight={<ArrowUpRight size={14} />}
                onClick={() => {
                  if (onProcess) onProcess(crop.id);
                  else {
                    updateFarm({ cropId: crop.id });
                    window.location.hash = "processing";
                  }
                }}
              >
                План переработки
              </Button>
              <Button
                size="sm"
                tone="ghost"
                aria-label={`Продать ${total.toLocaleString("ru-RU")} шт.: ${crop.nameRu}`}
                onClick={() => {
                  sellStock(crop.id);
                  setMessage(`Продано: ${crop.nameRu} · ${gold(revenue)}.`);
                }}
              >
                Продать {total.toLocaleString("ru-RU")} шт.
              </Button>
            </div>
          </Card>
        );
      })}
      {stock.length === 0 && <p className="t-caption">Запас пуст.</p>}
      <Card title="Добавить в запас">
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (count < 1 || harvestedLots.length >= 2000) return;
            addStockLot({
              cropId,
              quality,
              units: count,
              day: farm.plantDay,
              sourceId: `stock:${createId()}`,
            });
            setMessage(
              `Добавлено в запас: ${findCrop(cropId)!.nameRu} · ${count.toLocaleString("ru-RU")} шт.`,
            );
          }}
        >
          <CropSelect
            label="Культура"
            value={cropId}
            crops={CROPS.filter((crop) => crop.id !== "ancient_fruit_gh")}
            onChange={(event) => setCropId(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Качество"
              value={quality}
              onChange={(event) =>
                setQuality(event.target.value as CropQuality)
              }
            >
              {QUALITIES.map((item) => (
                <option key={item} value={item}>
                  {LABELS[item]}
                </option>
              ))}
            </Select>
            <NumberField
              label="Количество"
              unit="шт."
              min={1}
              max={1000000}
              value={count}
              onChange={(event) =>
                setCount(numericInput(event.target.value, 1, 1000000))
              }
            />
          </div>
          <Button
            type="submit"
            size="sm"
            iconLeft={<Plus size={14} />}
            disabled={harvestedLots.length >= 2000}
          >
            Добавить в запас
          </Button>
          {harvestedLots.length >= 2000 && (
            <p className="t-caption">Запас полон: продайте часть урожая.</p>
          )}
        </form>
      </Card>
      {message && (
        <p className="t-caption text-leaf-700" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
