import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X, ArrowUpRight, ChevronRight, Trash2 } from "lucide-react";
import type { PageId } from "@/app/App";
import { useFarm, SEASON_LABELS, nextFarmDay } from "@/app/FarmContext";
import { Button } from "@/components/ui/Button";
import { gold } from "@/lib/utils/format";
import { calcProfit } from "@/lib/formulas/cropProfit";
import { gameDateLabel } from "@/lib/utils/gameDate";
import { GameIcon } from "@/components/ui/GameIcon";
import { ThemePicker } from "@/components/ui/ThemePicker";
import { useTheme } from "@/app/ThemeContext";

const NAV = [
  { id: "dashboard", label: "Моя ферма", icon: "farmhouse" },
  { id: "calculator", label: "Калькулятор", icon: "farming" },
  { id: "budget", label: "Бюджет и семена", icon: "seeds" },
  { id: "processing", label: "Переработка", icon: "keg" },
  { id: "encyclopedia", label: "Справочник", icon: "book" },
] as const;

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
  const [plansOpen, setPlansOpen] = useState(false);
  const [settingsRequested, setSettingsRequested] = useState(false);
  const { farm, plans, updateFarm, removePlan } = useFarm();
  const { resolvedTheme, setPreference } = useTheme();
  const dialog = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const returnMenuFocus = useRef(true);
  const plansTrigger = useRef<HTMLElement | null>(null);
  const closeMenu = () => setMobileOpen(false);
  useEffect(() => {
    document.title = `${NAV.find((n) => n.id === current)?.label} · Stardew Farm`;
  }, [current]);
  useEffect(() => {
    if (current !== "dashboard" || !settingsRequested) return;
    window.dispatchEvent(new Event("stardew-farm:open-settings"));
    setSettingsRequested(false);
  }, [current, settingsRequested]);
  useEffect(() => {
    if (!mobileOpen && !plansOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen, plansOpen]);
  useEffect(() => {
    if (!mobileOpen) return;
    const navigation = sidebar.current;
    const content = workspace.current;
    if (!navigation || !content) return;
    const previousInert = content.inert;
    content.inert = true;
    returnMenuFocus.current = true;
    const getControls = () =>
      Array.from(
        navigation.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    (
      navigation.querySelector<HTMLElement>('[aria-current="page"]') ??
      getControls()[0] ??
      navigation
    ).focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = getControls();
      const first = controls[0] ?? navigation;
      const last = controls.at(-1) ?? navigation;
      const active = document.activeElement;
      if (
        event.shiftKey &&
        (active === first || !navigation.contains(active))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || !navigation.contains(active))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const onResize = () => {
      if (desktop.matches) closeMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      content.inert = previousInert;
      window.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
      if (returnMenuFocus.current) menuButton.current?.focus();
    };
  }, [mobileOpen]);
  useEffect(() => {
    const plansDialog = dialog.current;
    if (!plansDialog) return;
    if (plansOpen && !plansDialog.open) plansDialog.showModal();
    else if (!plansOpen && plansDialog.open) plansDialog.close();
  }, [plansOpen]);
  const openPlans = (trigger: HTMLButtonElement) => {
    plansTrigger.current = mobileOpen ? menuButton.current : trigger;
    returnMenuFocus.current = false;
    setMobileOpen(false);
    setPlansOpen(true);
  };
  return (
    <div className="app-shell">
      <a
        href="#main"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Перейти к содержимому
      </a>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Закрыть меню"
          onClick={closeMenu}
          tabIndex={-1}
        />
      )}
      <aside
        ref={sidebar}
        id="app-navigation"
        className={`app-sidebar game-window ${mobileOpen ? "is-open" : ""}`}
        aria-label="Главная навигация"
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
        tabIndex={-1}
      >
        <button
          className="sidebar-close icon-button"
          aria-label="Закрыть меню"
          onClick={closeMenu}
        >
          <X size={19} aria-hidden="true" />
        </button>
        <button
          className="brand"
          onClick={() => {
            onNavigate("dashboard");
            closeMenu();
          }}
          aria-label="Stardew Farm — главная"
        >
          <GameIcon id="logo" size={168} className="brand-logo" />
          <span className="brand-caption">Фермерский калькулятор</span>
        </button>
        <nav className="main-nav">
          {NAV.map((n) => (
            <button
              key={n.id}
              aria-current={n.id === current ? "page" : undefined}
              onClick={() => {
                onNavigate(n.id);
                closeMenu();
              }}
            >
              <GameIcon id={n.icon} size={28} />
              <span>{n.label}</span>
              {n.id === current && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="nav-divider" />
        <button
          className="saved-nav"
          onClick={(event) => openPlans(event.currentTarget)}
          aria-haspopup="dialog"
        >
          <GameIcon id="journal" size={26} />
          Мои планы<span>{plans.length}</span>
        </button>
        <div className="sidebar-bottom">
          <ThemePicker />
          <a
            className="wiki-link"
            href="https://stardewvalleywiki.com/Crops"
            target="_blank"
            rel="noreferrer"
          >
            <GameIcon id="book" size={20} /> Stardew Valley Wiki{" "}
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
          <div className="sidebar-footer">
            <span>Stardew Valley © ConcernedApe</span>
          </div>
        </div>
      </aside>
      <div ref={workspace} className="app-workspace game-window">
        <header className="app-topbar">
          <button
            ref={menuButton}
            className="mobile-menu"
            aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={mobileOpen}
            aria-controls="app-navigation"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? (
              <X size={21} aria-hidden="true" />
            ) : (
              <Menu size={21} aria-hidden="true" />
            )}
          </button>
          <div className="breadcrumb">
            <GameIcon
              id={NAV.find((n) => n.id === current)?.icon ?? "farmhouse"}
              size={24}
            />
            <span>Ферма</span>
            <ChevronRight size={13} aria-hidden="true" />
            <b>{NAV.find((n) => n.id === current)?.label}</b>
          </div>
          <div className="topbar-right">
            <button
              className="theme-quick"
              aria-label={
                resolvedTheme === "light"
                  ? "Включить тёмную тему"
                  : "Включить светлую тему"
              }
              title={resolvedTheme === "light" ? "Тёмная тема" : "Светлая тема"}
              onClick={() =>
                setPreference(resolvedTheme === "light" ? "dark" : "light")
              }
            >
              <GameIcon
                id={resolvedTheme === "light" ? "stardrop" : "sun"}
                size={24}
              />
            </button>
            <button
              className="season-chip"
              data-season={farm.season}
              onClick={() => {
                setSettingsRequested(true);
                onNavigate("dashboard");
              }}
              title="Изменить дату и параметры фермы"
            >
              <GameIcon
                id={farm.season === "any" ? "greenhouse" : farm.season}
                size={24}
              />
              {farm.season === "any" ? "Теплица · " : ""}
              {gameDateLabel(farm.plantDay, farm.calendarSeason, farm.year)}
            </button>
            <Button
              size="sm"
              tone="ghost"
              aria-label="Завтра — следующий день"
              onClick={() => updateFarm(nextFarmDay(farm))}
            >
              <span className="next-day-full" aria-hidden="true">
                Следующий день →
              </span>
              <span className="next-day-compact" aria-hidden="true">
                Завтра →
              </span>
            </Button>
          </div>
        </header>
        <main id="main" className="app-main" tabIndex={-1} key={current}>
          {children}
        </main>
      </div>
      <dialog
        ref={dialog}
        className="plans-dialog"
        aria-labelledby="plans-title"
        onClose={() => {
          setPlansOpen(false);
          const trigger = plansTrigger.current;
          if (trigger?.getClientRects().length) trigger.focus();
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const bounds = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom
          )
            e.currentTarget.close();
        }}
      >
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 id="plans-title" className="t-h1">
              Мои планы
            </h2>
          </div>
          <Button
            tone="ghost"
            onClick={() => dialog.current?.close()}
            aria-label="Закрыть планы"
          >
            <X size={19} aria-hidden="true" />
          </Button>
        </div>
        {plans.length === 0 ? (
          <div className="saved-empty">
            <GameIcon id="journal" size={48} />
            <h3 className="t-h2">Нет сохранённых планов</h3>
            <Button
              onClick={() => {
                dialog.current?.close();
                onNavigate("calculator");
              }}
            >
              Новый расчёт
            </Button>
          </div>
        ) : (
          <div className="grid gap-3">
            {plans.map((p) => {
              const s = p.settings;
              const result = calcProfit({
                ...s,
                plants: s.calculatorPlots,
                seasonLength: 28,
                greenhouse: s.season === "any",
                horizonDays:
                  s.season === "any"
                    ? 112
                    : s.spanSeasons
                      ? undefined
                      : 29 - s.plantDay,
              });
              return (
                <div className="saved-plan" key={p.id}>
                  <GameIcon
                    id={s.cropId}
                    size={40}
                    className="saved-plan-icon"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="t-h3">{p.name}</h3>
                    <p className="t-caption">
                      {SEASON_LABELS[s.season]} · день {s.plantDay} ·{" "}
                      {s.calculatorPlots} клеток
                    </p>
                    <strong className="text-leaf-700 tabnum">
                      {gold(result.netProfit)}
                    </strong>
                  </div>
                  <Button
                    size="sm"
                    tone="ghost"
                    onClick={() => {
                      updateFarm(s);
                      dialog.current?.close();
                      onNavigate("calculator");
                    }}
                  >
                    Открыть
                  </Button>
                  <button
                    className="icon-button"
                    aria-label={`Удалить план ${p.name}`}
                    onClick={() => removePlan(p.id)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </dialog>
    </div>
  );
}
