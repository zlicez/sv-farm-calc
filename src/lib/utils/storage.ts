import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

export function usePersistentState<T>(
  key: string,
  initial: T,
  validate: (value: unknown) => value is T,
  migrate?: (value: unknown) => unknown,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      const stored = migrate ? migrate(parsed) : parsed;
      return validate(stored) ? stored : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage can be disabled by the browser. */
    }
  }, [key, value]);
  return [value, setValue];
}
