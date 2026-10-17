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
    <div
      role="tablist"
      className="farm-tabs inline-flex flex-wrap gap-1 p-1 farm-card"
      data-density="compact"
    >
      {tabs.map((t, index) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={
              isActive ||
              (!tabs.some((tab) => tab.id === active) && index === 0)
                ? 0
                : -1
            }
            onClick={() => onChange(t.id)}
            onKeyDown={(event) => {
              let nextIndex: number;
              switch (event.key) {
                case "ArrowRight":
                  nextIndex = (index + 1) % tabs.length;
                  break;
                case "ArrowLeft":
                  nextIndex = (index - 1 + tabs.length) % tabs.length;
                  break;
                case "Home":
                  nextIndex = 0;
                  break;
                case "End":
                  nextIndex = tabs.length - 1;
                  break;
                default:
                  return;
              }
              event.preventDefault();
              onChange(tabs[nextIndex].id);
              event.currentTarget.parentElement
                ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [nextIndex]?.focus();
            }}
            className="farm-tabs__tab rounded-md font-bold transition"
            style={{
              padding: size === "sm" ? "5px 10px" : "7px 14px",
              fontSize: size === "sm" ? "12px" : "13px",
              background: isActive ? "var(--color-leaf-700)" : "transparent",
              color: isActive
                ? "var(--color-cream-50)"
                : "var(--color-soil-700)",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
