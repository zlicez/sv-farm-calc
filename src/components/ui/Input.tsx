import { type InputHTMLAttributes, forwardRef, useId } from "react";

interface FieldBase {
  label?: string;
  hint?: string;
  /** Текст ошибки. Если задан — поле подсвечивается красным. */
  error?: string;
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement>, FieldBase {}

export const TextField = forwardRef<HTMLInputElement, FieldProps>(
  (
    {
      label,
      hint,
      error,
      className = "",
      id,
      "aria-describedby": externalDescription,
      "aria-invalid": invalid,
      ...rest
    },
    ref,
  ) => {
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
        <input
          {...rest}
          id={fieldId}
          ref={ref}
          className={`farm-input ${className}`}
          aria-invalid={error ? "true" : invalid}
          aria-describedby={describedBy}
        />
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
  },
);
TextField.displayName = "TextField";

interface NumberFieldProps
  extends InputHTMLAttributes<HTMLInputElement>, FieldBase {
  unit?: string;
}

export const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(
  (
    {
      label,
      hint,
      error,
      unit,
      className = "",
      id,
      step,
      inputMode,
      "aria-describedby": externalDescription,
      "aria-invalid": invalid,
      ...rest
    },
    ref,
  ) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const describedBy =
      [
        externalDescription,
        error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined,
      ]
        .filter(Boolean)
        .join(" ") || undefined;
    const allowsDecimals =
      step === "any" || (step !== undefined && !Number.isInteger(Number(step)));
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
        <div className="relative">
          <input
            {...rest}
            id={fieldId}
            ref={ref}
            type="number"
            step={step}
            inputMode={inputMode ?? (allowsDecimals ? "decimal" : "numeric")}
            className={`farm-input tabnum ${unit ? "pr-12" : ""} ${className}`}
            aria-invalid={error ? "true" : invalid}
            aria-describedby={describedBy}
          />
          {unit && (
            <span
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soil-500 text-xs font-semibold"
              aria-hidden="true"
            >
              {unit}
            </span>
          )}
        </div>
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
  },
);
NumberField.displayName = "NumberField";
