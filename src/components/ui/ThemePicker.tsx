import { useId } from "react";
import { isThemePreference, useTheme } from "@/app/ThemeContext";

export function ThemePicker() {
  const id = useId();
  const { preference, setPreference } = useTheme();

  return (
    <div className="theme-picker">
      <label className="theme-picker__label" htmlFor={id}>
        Тема
      </label>
      <select
        id={id}
        className="theme-picker__select farm-select"
        value={preference}
        onChange={(event) => {
          if (isThemePreference(event.target.value)) {
            setPreference(event.target.value);
          }
        }}
      >
        <option value="system">Как в системе</option>
        <option value="light">Светлая</option>
        <option value="dark">Тёмная</option>
      </select>
    </div>
  );
}
