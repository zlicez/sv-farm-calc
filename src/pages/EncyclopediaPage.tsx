import { CROPS } from "@/data/crops";
import { CropTable } from "@/components/tables/CropTable";

const BASE_INPUTS = {
  plantDay: 1,
  seasonLength: 28,
  plants: 1,
  tillerBonus: false,
  artisanBonus: false,
  processing: "raw" as const,
};

export function EncyclopediaPage() {
  return (
    <div className="grid gap-5">
      <header className="page-header">
        <h1 className="t-display">Культуры</h1>
        <details className="t-caption max-w-sm">
          <summary className="cursor-pointer">Условия сравнения</summary>
          <p className="mt-2">
            Одна грядка, день 1, 28 дней. Обычное качество, без удобрений и
            профессий. Теплица — 112 дней. Повторные посадки включены.
          </p>
        </details>
      </header>
      <CropTable crops={CROPS} baseInputs={BASE_INPUTS} />
    </div>
  );
}
