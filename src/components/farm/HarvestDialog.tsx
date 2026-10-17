import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useFarm, numericInput } from "@/app/FarmContext";
import { findCrop } from "@/data/crops";
import type { FarmAction } from "@/types/planner";
import type { CropQuality, HarvestLot } from "@/types/farm";
import { harvestQualityLots } from "@/lib/formulas/quality";
import { plotCount } from "@/lib/utils/format";
import { NumberField } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { GameIcon } from "@/components/ui/GameIcon";

const QUALITIES: CropQuality[] = ["normal", "silver", "gold", "iridium"];
const LABELS: Record<CropQuality, string> = {
  normal: "Обычное",
  silver: "Серебро",
  gold: "Золото",
  iridium: "Иридий",
};
const emptyCounts = () => ({ normal: 0, silver: 0, gold: 0, iridium: 0 });

export function HarvestDialog({
  action,
  onClose,
  onFocusFallback,
}: {
  action: FarmAction | null;
  onClose: () => void;
  onFocusFallback?: () => void;
}) {
  const { farm, plantings, collectPlanting } = useFarm();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const submittedFor = useRef<string | null>(null);
  const [counts, setCounts] =
    useState<Record<CropQuality, number>>(emptyCounts);
  const planting = action
    ? plantings.find((item) => item.id === action.plantingId)
    : undefined;
  const crop = action ? findCrop(action.cropId) : undefined;
  const originDay = action?.originDay ?? action?.day ?? 0;
  const alreadyCollected =
    !!planting && (planting.lastHarvestDay ?? 0) >= originDay;
  const total = QUALITIES.reduce((sum, quality) => sum + counts[quality], 0);
  const replant =
    !!planting &&
    !!crop &&
    crop.regrowthDays === null &&
    (planting.harvestDays?.length ?? 0) >
      (action?.harvestIndex ?? planting.harvestIndex ?? 0) + 1 &&
    (planting.prepaidSeeds ?? 0) >= planting.plots;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!action || !planting || !crop) {
      if (dialog.open) dialog.close();
      return;
    }
    const estimated = emptyCounts();
    for (const lot of harvestQualityLots(crop, farm.plantDay, planting.plots, {
      farmingLevel: farm.farmingLevel,
      fertilizer: planting.fertilizer ?? "none",
      qualityMode: "expected",
    }))
      estimated[lot.quality] += lot.units;
    const expectedTotal = Math.round(
      QUALITIES.reduce((sum, quality) => sum + estimated[quality], 0),
    );
    const rounded = Object.fromEntries(
      QUALITIES.map((quality) => [quality, Math.floor(estimated[quality])]),
    ) as Record<CropQuality, number>;
    const order = [...QUALITIES].sort(
      (a, b) => (estimated[b] % 1) - (estimated[a] % 1),
    );
    const remaining =
      expectedTotal -
      QUALITIES.reduce((sum, quality) => sum + rounded[quality], 0);
    for (let index = 0; index < remaining; index++) rounded[order[index]] += 1;
    setCounts(rounded);
    submittedFor.current = null;
    if (!dialog.open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      dialog.showModal();
      firstFieldRef.current?.focus({ preventScroll: true });
    }
  }, [action, planting, crop, farm.plantDay, farm.farmingLevel]);

  useEffect(
    () => () => {
      if (returnFocusRef.current?.isConnected)
        returnFocusRef.current.focus({ preventScroll: true });
    },
    [],
  );

  return (
    <dialog
      ref={dialogRef}
      className="plans-dialog harvest-dialog"
      aria-labelledby="harvest-dialog-title"
      aria-describedby={
        crop ? "harvest-dialog-crop harvest-dialog-counts" : undefined
      }
      onClose={() => {
        if (returnFocusRef.current?.isConnected)
          returnFocusRef.current.focus({ preventScroll: true });
        else onFocusFallback?.();
        returnFocusRef.current = null;
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            !action ||
            !planting ||
            alreadyCollected ||
            submittedFor.current === action.id
          )
            return;
          submittedFor.current = action.id;
          const lots: HarvestLot[] = QUALITIES.filter(
            (quality) => counts[quality] > 0,
          ).map((quality) => ({
            cropId: action.cropId,
            quality,
            units: counts[quality],
            day: farm.plantDay,
            sourceId: `stock:${planting.id}:${originDay}`,
          }));
          collectPlanting(planting.id, originDay, action.harvestIndex, lots);
          onClose();
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="harvest-dialog-title" className="t-h2">
              Записать урожай
            </h2>
            {crop && (
              <p id="harvest-dialog-crop" className="t-caption mt-1">
                <GameIcon id={crop.id} /> {crop.nameRu} ·{" "}
                {plotCount(planting?.plots ?? action?.plots ?? 0)}
              </p>
            )}
          </div>
          <Button
            type="button"
            tone="ghost"
            size="sm"
            aria-label="Закрыть запись урожая"
            onClick={onClose}
          >
            <X size={17} />
          </Button>
        </div>
        <p id="harvest-dialog-counts" className="t-caption">
          В полях — прогноз. Укажите фактический сбор.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {QUALITIES.map((quality, index) => (
            <NumberField
              key={quality}
              ref={index === 0 ? firstFieldRef : undefined}
              label={LABELS[quality]}
              unit="шт."
              autoFocus={index === 0}
              min={0}
              max={1000000}
              step={1}
              value={counts[quality]}
              onChange={(event) =>
                setCounts((previous) => ({
                  ...previous,
                  [quality]: numericInput(event.target.value, 0, 1000000),
                }))
              }
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">
            Всего:{" "}
            <output aria-live="polite" className="tabnum">
              {total.toLocaleString("ru-RU")}
            </output>{" "}
            шт.
          </span>
          <Button type="submit" disabled={!planting || alreadyCollected}>
            {replant ? "Записать и пересадить" : "Записать в запас"}
          </Button>
        </div>
        {replant && !alreadyCollected && (
          <p className="t-caption">
            Семена из резерва на пересадку:{" "}
            {planting?.plots.toLocaleString("ru-RU")} шт.
          </p>
        )}
        {alreadyCollected && (
          <p className="t-caption" role="status">
            Этот урожай уже записан.
          </p>
        )}
      </form>
    </dialog>
  );
}
