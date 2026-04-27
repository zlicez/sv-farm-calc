import { type ButtonHTMLAttributes, type ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** Визуальный тон. */
  tone?: "primary" | "primary-light" | "ghost" | "danger" | "success" | "warning";
  /** Размер. */
  size?: "sm" | "md" | "lg";
  /** Иконка слева (lucide или другой ReactNode). */
  iconLeft?: ReactNode;
  /** Иконка справа. */
  iconRight?: ReactNode;
  /** Состояние загрузки — блокирует клик и показывает спиннер. */
  loading?: boolean;
  /** Растянуть по ширине родителя. */
  block?: boolean;
}

export function Button({
  children,
  tone = "primary",
  size = "md",
  iconLeft,
  iconRight,
  loading,
  block,
  className = "",
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      data-tone={tone}
      data-size={size}
      data-loading={loading ? "true" : undefined}
      disabled={disabled || loading}
      className={`farm-button ${block ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading ? <span className="farm-button__spinner" aria-hidden="true" /> : iconLeft}
      <span>{children}</span>
      {iconRight}
    </button>
  );
}
