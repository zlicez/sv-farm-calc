import { CROPS } from "@/data/crops";
import { CropTable } from "@/components/tables/CropTable";
import { Alert } from "@/components/ui/Alert";
import { BookOpen } from "lucide-react";

export function EncyclopediaPage() {
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="t-display flex items-center gap-2">
          <BookOpen /> Справочник культур
        </h1>
        <p className="t-body mt-1 max-w-prose">
          Все 40+ культур Stardew Valley 1.6. Сортируйте по любому числовому столбцу,
          фильтруйте по сезону, ищите по названию. Цветовая шкала справа показывает
          относительную прибыль в день.
        </p>
      </header>

      <Alert tone="info">
        Цены показаны для базового сценария — обычная продажа, посадка в день 1, без
        бонусов профессий. Чтобы учесть Земледельца, Ремесленника или переработку —
        перейдите в <b>Калькулятор</b>.
      </Alert>

      <CropTable
        crops={CROPS}
        baseInputs={{
          plantDay: 1,
          seasonLength: 28,
          plants: 1,
          tillerBonus: false,
          artisanBonus: false,
          processing: "raw",
        }}
      />
    </div>
  );
}
