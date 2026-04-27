import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Sprout,
  Droplet,
  Wallet,
  BookOpen,
  Wheat,
  Menu,
  X,
} from "lucide-react";
import type { PageId } from "@/app/App";

const NAV: { id: PageId; label: string; icon: ReactNode; description: string }[] = [
  { id: "dashboard",    label: "Главная",     icon: <LayoutDashboard size={18} />, description: "Топы и быстрые рекомендации" },
  { id: "calculator",   label: "Калькулятор", icon: <Sprout size={18} />,           description: "Подробный расчёт одной культуры" },
  { id: "processing",   label: "Переработка", icon: <Droplet size={18} />,          description: "Сырьё vs банка vs бочка" },
  { id: "budget",       label: "Бюджет",      icon: <Wallet size={18} />,           description: "Подбор семян под N золота" },
  { id: "encyclopedia", label: "Справочник",  icon: <BookOpen size={18} />,         description: "Все 40+ культур" },
];

export function AppShell({
  current,
  onNavigate,
  children,
}: {
  current: PageId;
  onNavigate: (id: PageId) => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentMeta = NAV.find((n) => n.id === current);

  return (
    <div className="min-h-full md:grid md:grid-cols-[280px_1fr]">
      {/* ──────── Top bar (mobile) ──────── */}
      <div className="md:hidden sticky top-0 z-40 bg-leaf-700 text-cream-50 px-4 py-3 flex items-center gap-3 shadow-md">
        <button
          aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-md p-1 hover:bg-leaf-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream-200"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <Wheat size={22} className="text-sun-200" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-extrabold leading-none truncate">Stardew Farm</div>
          <div className="text-[11px] opacity-80 truncate">{currentMeta?.label}</div>
        </div>
      </div>

      {/* ──────── Sidebar (desktop + slide-out mobile) ──────── */}
      <aside
        className={`
          bg-leaf-700 text-cream-50 p-4 md:p-5
          md:min-h-screen md:sticky md:top-0
          ${mobileOpen ? "block" : "hidden"} md:block
        `}
        aria-label="Навигация"
      >
        <div className="hidden md:flex items-center gap-2 mb-6">
          <Wheat size={28} className="text-sun-200" aria-hidden="true" />
          <div>
            <div className="t-h2 leading-none" style={{ color: "var(--color-cream-50)" }}>
              Stardew Farm
            </div>
            <div className="t-caption" style={{ color: "color-mix(in srgb, var(--color-cream-50) 70%, transparent)" }}>
              калькулятор фермы · v0.2
            </div>
          </div>
        </div>

        <nav className="grid gap-1">
          {NAV.map((n) => {
            const active = n.id === current;
            return (
              <button
                key={n.id}
                onClick={() => {
                  onNavigate(n.id);
                  setMobileOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className="w-full text-left px-3 py-2.5 rounded-md font-semibold transition flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream-200"
                style={{
                  background: active ? "color-mix(in srgb, white 16%, transparent)" : "transparent",
                  color: "var(--color-cream-50)",
                  borderLeft: active ? "3px solid var(--color-sun-300)" : "3px solid transparent",
                }}
              >
                <span style={{ color: active ? "var(--color-sun-200)" : "var(--color-cream-50)" }}>
                  {n.icon}
                </span>
                <span className="flex-1 leading-tight">
                  <span className="block">{n.label}</span>
                  <span className="block text-[10.5px] font-normal opacity-75">{n.description}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div
          className="mt-6 pt-4 border-t text-[11px] leading-relaxed opacity-85"
          style={{ borderColor: "color-mix(in srgb, var(--color-cream-50) 25%, transparent)" }}
        >
          Данные актуальны для <b>Stardew Valley 1.6.x</b>.
          <br />
          Источник — Stardew Valley Wiki.
        </div>
      </aside>

      {/* ──────── Main ──────── */}
      <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
    </div>
  );
}
