import { useFarm, numericInput } from "@/app/FarmContext";
import { NumberField } from "@/components/ui/Input";
import { Select, Toggle } from "@/components/ui/Select";
import type { FertilizerId, QualityMode } from "@/types/farm";
import { FERTILIZERS, getFertilizer } from "@/data/fertilizers";
export function FarmFactors({
  variant = "full",
}: {
  variant?: "full" | "compact";
}) {
  const { farm, updateFarm } = useFarm();
  return (
    <div className={`farm-factors ${variant === "compact" ? "compact" : ""}`}>
      {variant === "full" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Уровень фермерства"
              min={0}
              max={14}
              value={farm.farmingLevel}
              title="Уровень с бонусами еды, от 0 до 14."
              onChange={(e) =>
                updateFarm({
                  farmingLevel: numericInput(e.target.value, 0, 14),
                })
              }
            />
            <Select
              title="Прогноз учитывает вероятности качества. Другой вариант задаёт одно качество для всего урожая."
              label="Качество урожая"
              value={farm.qualityMode}
              onChange={(e) =>
                updateFarm({ qualityMode: e.target.value as QualityMode })
              }
            >
              <option value="expected">Прогноз</option>
              <option value="normal">Обычное</option>
              <option value="silver">Серебро</option>
              <option value="gold">Золото</option>
              <option value="iridium">Иридий</option>
            </Select>
          </div>
          <Select
            label="Удобрение"
            value={farm.fertilizer}
            onChange={(e) => {
              const fertilizer = e.target.value as FertilizerId;
              updateFarm({
                fertilizer,
                fertilizerCost: getFertilizer(fertilizer).cost,
              });
            }}
          >
            {FERTILIZERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nameRu}
                {f.speedBonus ? ` · ${Math.round(f.speedBonus * 100)}%` : ""}
              </option>
            ))}
          </Select>
          {farm.fertilizer !== "none" && (
            <NumberField
              label="Стоимость удобрения / клетка"
              unit="g"
              min={0}
              max={1000000}
              value={farm.fertilizerCost}
              title="Стоимость покупки или ресурсов для изготовления. 0 — удобрения из запаса."
              onChange={(e) =>
                updateFarm({
                  fertilizerCost: numericInput(e.target.value, 0, 1000000),
                })
              }
            />
          )}
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="Банки"
          name="jars"
          min={0}
          max={1000}
          value={farm.jars}
          onChange={(e) =>
            updateFarm({ jars: numericInput(e.target.value, 0, 1000) })
          }
        />
        <NumberField
          label="Бочки"
          name="kegs"
          min={0}
          max={1000}
          value={farm.kegs}
          onChange={(e) =>
            updateFarm({ kegs: numericInput(e.target.value, 0, 1000) })
          }
        />
      </div>
      {(farm.jars > 0 || farm.kegs > 0) && (
        <details className="manager-details">
          <summary>Занятые машины</summary>
          <div className="grid gap-3 mt-4">
            {farm.jars > 0 && (
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Занято банок"
                  min={0}
                  max={farm.jars}
                  value={farm.busyJars}
                  onChange={(e) =>
                    updateFarm({
                      busyJars: numericInput(e.target.value, 0, farm.jars),
                    })
                  }
                />
                <NumberField
                  label="Освободятся через"
                  aria-label="Банки освободятся через"
                  unit="д."
                  min={0}
                  max={112}
                  step={0.25}
                  value={farm.jarReadyInDays}
                  onChange={(e) =>
                    updateFarm({
                      jarReadyInDays: Math.min(
                        112,
                        Math.max(0, Number(e.target.value) || 0),
                      ),
                    })
                  }
                />
              </div>
            )}
            {farm.kegs > 0 && (
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Занято бочек"
                  min={0}
                  max={farm.kegs}
                  value={farm.busyKegs}
                  onChange={(e) =>
                    updateFarm({
                      busyKegs: numericInput(e.target.value, 0, farm.kegs),
                    })
                  }
                />
                <NumberField
                  label="Освободятся через"
                  aria-label="Бочки освободятся через"
                  unit="д."
                  min={0}
                  max={112}
                  step={0.25}
                  value={farm.kegReadyInDays}
                  onChange={(e) =>
                    updateFarm({
                      kegReadyInDays: Math.min(
                        112,
                        Math.max(0, Number(e.target.value) || 0),
                      ),
                    })
                  }
                />
              </div>
            )}
          </div>
        </details>
      )}
      <details className="manager-details">
        <summary>
          {variant === "full" ? "Профессии и магазины" : "Профессии"}
        </summary>
        <div className="grid gap-3 mt-4">
          <Toggle
            label="Земледелец · урожай +10%"
            checked={farm.tillerBonus}
            onChange={(tillerBonus) => updateFarm({ tillerBonus })}
          />
          <Toggle
            label="Ремесленник · продукты +40%"
            checked={farm.artisanBonus}
            onChange={(artisanBonus) =>
              updateFarm({
                artisanBonus,
                agriculturistBonus: artisanBonus
                  ? false
                  : farm.agriculturistBonus,
              })
            }
          />
          <Toggle
            label="Агроном · рост быстрее на 10%"
            checked={farm.agriculturistBonus}
            onChange={(agriculturistBonus) =>
              updateFarm({
                agriculturistBonus,
                artisanBonus: agriculturistBonus ? false : farm.artisanBonus,
              })
            }
          />
          {variant === "full" && (
            <>
              <div className="small-divider" />
              <Toggle
                label="Доступен Оазис"
                checked={farm.oasisUnlocked}
                onChange={(oasisUnlocked) => updateFarm({ oasisUnlocked })}
              />
              <Toggle
                label="Доступен ДжоджаМарт"
                checked={farm.jojaUnlocked}
                onChange={(jojaUnlocked) => updateFarm({ jojaUnlocked })}
              />
              <Toggle
                label="Пьер открыт по средам"
                checked={farm.pierreAlwaysOpen}
                onChange={(pierreAlwaysOpen) =>
                  updateFarm({ pierreAlwaysOpen })
                }
              />
            </>
          )}
        </div>
      </details>
    </div>
  );
}
