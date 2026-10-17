import type { ComponentProps } from "react";
import type { Crop } from "@/types/crop";
import { GameIcon } from "@/components/ui/GameIcon";
import { Select } from "@/components/ui/Select";

interface CropSelectProps extends Omit<
  ComponentProps<typeof Select>,
  "children"
> {
  crops: readonly Crop[];
  autoLabel?: string;
  optionLabel?: (crop: Crop) => string;
}

/** Native keyboard and screen-reader behavior, with a selected game sprite. */
export function CropSelect({
  crops,
  autoLabel,
  optionLabel = (crop) => crop.nameRu,
  value,
  defaultValue,
  ...props
}: CropSelectProps) {
  const selectedId = String(
    value ?? defaultValue ?? (autoLabel ? "auto" : (crops[0]?.id ?? "")),
  );
  const selectedCrop = crops.find((crop) => crop.id === selectedId);
  const selectedIcon =
    selectedCrop?.id ??
    (autoLabel && selectedId === "auto" ? "gold" : undefined);

  return (
    <div
      className="crop-select"
      data-has-label={Boolean(props.label)}
      data-has-description={Boolean(props.hint || props.error)}
      data-has-icon={Boolean(selectedIcon)}
    >
      <Select {...props} value={value} defaultValue={defaultValue}>
        {autoLabel && <option value="auto">{autoLabel}</option>}
        {crops.map((crop) => (
          <option key={crop.id} value={crop.id}>
            {optionLabel(crop)}
          </option>
        ))}
      </Select>
      {selectedIcon && (
        <GameIcon id={selectedIcon} className="crop-select__icon" />
      )}
    </div>
  );
}
