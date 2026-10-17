import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Dashboard } from "@/pages/Dashboard";
import { CropCalculatorPage } from "@/pages/CropCalculatorPage";
import { ProcessingPage } from "@/pages/ProcessingPage";
import { SeedBudgetPage } from "@/pages/SeedBudgetPage";
import { EncyclopediaPage } from "@/pages/EncyclopediaPage";
import { FarmProvider } from "./FarmContext";
import { ThemeProvider } from "./ThemeContext";

export type PageId =
  "dashboard" | "calculator" | "processing" | "budget" | "encyclopedia";

const VALID: PageId[] = [
  "dashboard",
  "calculator",
  "processing",
  "budget",
  "encyclopedia",
];

function readHash(): PageId {
  const id = window.location.hash.replace("#", "") as PageId;
  return VALID.includes(id) ? id : "dashboard";
}

export default function App() {
  const [page, setPage] = useState<PageId>(() => readHash());
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  // Sync with hash (так шаринг и кнопка «назад» в браузере работают сразу).
  useEffect(() => {
    const onHash = () => setPage(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (id: PageId) => {
    window.location.hash = id;
    setPage(id);
  };

  return (
    <ThemeProvider>
      <FarmProvider>
        <AppShell current={page} onNavigate={navigate}>
          {page === "dashboard" && <Dashboard onNavigate={navigate} />}
          {page === "calculator" && <CropCalculatorPage />}
          {page === "processing" && <ProcessingPage />}
          {page === "budget" && <SeedBudgetPage />}
          {page === "encyclopedia" && <EncyclopediaPage />}
        </AppShell>
      </FarmProvider>
    </ThemeProvider>
  );
}
