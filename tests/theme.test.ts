import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_STORAGE_KEY,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
} from "@/app/ThemeContext";

const bootstrap = readFileSync(new URL("../index.html", import.meta.url), "utf8")
  .match(/<script id="theme-bootstrap">([\s\S]*?)<\/script>/)?.[1];

afterEach(() => vi.unstubAllGlobals());

describe("theme preference", () => {
  it("keeps explicit choices independent of the operating system", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it.each([null, "invalid", '{"theme":"dark"}', ""])(
    "uses the system preference for invalid stored values: %s",
    (stored) => {
      vi.stubGlobal("window", {
        localStorage: { getItem: () => stored },
      });
      expect(readThemePreference()).toBe("system");
    },
  );

  it("changes only the theme key and preserves farm records", () => {
    const records = new Map([["stardew-farm:manager:v2", "saved farm"]]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => records.get(key) ?? null,
        setItem: (key: string, value: string) => records.set(key, value),
      },
    });
    for (const preference of ["dark", "light", "system"] as const) {
      saveThemePreference(preference);
      expect(readThemePreference()).toBe(preference);
      expect(records.get("stardew-farm:manager:v2")).toBe("saved farm");
      expect(records.get(THEME_STORAGE_KEY)).toBe(preference);
      expect(records.size).toBe(2);
    }
  });

  it("survives a browser that blocks access to localStorage", () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new Error("Storage denied");
      },
    });
    expect(readThemePreference()).toBe("system");
    expect(() => saveThemePreference("dark")).not.toThrow();
  });
});

describe("theme before React loads", () => {
  function runBootstrap(stored: string | null, dark: boolean, storageDenied = false) {
    expect(bootstrap).toBeTruthy();
    const root = { dataset: {} as { theme?: string }, style: { colorScheme: "" } };
    runInNewContext(bootstrap!, {
      document: { documentElement: root },
      window: {
        get localStorage() {
          if (storageDenied) throw new Error("Storage denied");
          return { getItem: () => stored };
        },
        matchMedia: () => ({ matches: dark }),
      },
    });
    return root;
  }

  it.each([
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", true, "dark"],
    [null, false, "light"],
    ["invalid", true, "dark"],
  ] as const)(
    "applies %s with system dark=%s before styles load",
    (stored, dark, expected) => {
      const root = runBootstrap(stored, dark);
      expect(root.dataset.theme).toBe(expected);
      expect(root.style.colorScheme).toBe(expected);
    },
  );

  it("still follows the system when storage access fails", () => {
    expect(runBootstrap(null, true, true).dataset.theme).toBe("dark");
  });
});
