import { type SelectHTMLAttributes, type ReactNode, useId } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Select({ label, hint, error, children, className = "", id, ...rest }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <div className="block text-sm">
      {label && (
        <label htmlFor={fieldId} className="block text-soil-700 font-semibold mb-1">
          {label}
        </label>
      )}
      <select
        id={fieldId}
        className={`farm-select ${className}`}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <span id={`${fieldId}-error`} className="block text-xs mt-1" style={{ color: "var(--color-danger)" }}>
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${fieldId}-hint`} className="t-caption block mt-1">
            {hint}
          </span>
        )
      )}
    </div>
  );
}

/** Доступный toggle. Кнопка с role=switch, поддержка клавиатуры,
 *  фокус-ринг, видимое state. Заменяет старый div-onClick. */
export function Toggle({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-3 select-none ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition focus-visible:outline-none focus-visible:ring-[3px]"
        style={{
          background: checked ? "var(--color-leaf-500)" : "var(--color-cream-200)",
          borderColor: checked ? "var(--color-leaf-700)" : "var(--color-soil-300)",
          // @ts-expect-error CSS custom prop
          "--tw-ring-color": "color-mix(in srgb, var(--color-leaf-400) 40%, transparent)",
        }}
      >
        <span
          className="inline-block h-4 w-4 rounded-full bg-white shadow-sm transition"
          style={{ transform: checked ? "translateX(22px)" : "translateX(2px)" }}
          aria-hidden="true"
        />
      </button>
      <span className="block text-sm leading-tight">
        <span className="block text-soil-700 font-semibold">{label}</span>
        {hint && <span className="t-caption block mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}
