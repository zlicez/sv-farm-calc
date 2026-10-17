import { type SelectHTMLAttributes, type ReactNode, useId } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Select({
  label,
  hint,
  error,
  children,
  className = "",
  id,
  "aria-describedby": externalDescription,
  "aria-invalid": invalid,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy =
    [
      externalDescription,
      error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="block text-sm">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-soil-700 font-semibold mb-1"
        >
          {label}
        </label>
      )}
      <select
        {...rest}
        id={fieldId}
        className={`farm-select ${className}`}
        aria-invalid={error ? "true" : invalid}
        aria-describedby={describedBy}
      >
        {children}
      </select>
      {error ? (
        <span
          id={`${fieldId}-error`}
          className="block text-xs mt-1"
          style={{ color: "var(--color-danger)" }}
        >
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
  const toggleId = useId();
  return (
    <label
      className={`flex items-start gap-3 select-none ${disabled ? "opacity-50" : "cursor-pointer"}`}
    >
      <button
        type="button"
        role="switch"
        aria-labelledby={`${toggleId}-label`}
        aria-describedby={hint ? `${toggleId}-hint` : undefined}
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="farm-toggle mt-0.5 inline-flex h-6 w-11 shrink-0 items-center border-2 transition"
      >
        <span
          className="farm-toggle__knob inline-block h-4 w-4 transition"
          style={{
            transform: checked ? "translateX(22px)" : "translateX(2px)",
          }}
          aria-hidden="true"
        />
      </button>
      <span className="block text-sm leading-tight">
        <span
          id={`${toggleId}-label`}
          className="block text-soil-700 font-semibold"
        >
          {label}
        </span>
        {hint && (
          <span id={`${toggleId}-hint`} className="t-caption block mt-0.5">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
