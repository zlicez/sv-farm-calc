import { type ReactNode } from "react";

export interface Tab {
  id: string;
  label: ReactNode;
}

/** Сегмент-tabs (pill-стиль). Доступны с клавиатуры (focus-visible),
 *  у активного — арiа-атрибут aria-selected. */
export function Tabs({
  tabs,
  active,
  onChange,
  size = "md",
}: {
  tabs: Tab[];
  active: string;
  onChange: (id: string) => void;
  size?: "sm" | "md";
}) {
  return (
    <div role="tablist" className="inline-flex flex-wrap gap-1 p-1 farm-card" data-density="compact">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className="rounded-md font-bold transition focus-visible:outline-none"
            style={{
              padding: size === "sm" ? "5px 10px" : "7px 14px",
              fontSize: size === "sm" ? "12px" : "13px",
              background: isActive ? "var(--color-leaf-500)" : "transparent",
              color: isActive ? "var(--color-cream-50)" : "var(--color-soil-700)",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
