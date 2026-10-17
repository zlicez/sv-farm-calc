import { type ReactNode } from "react";

type Variant =
  "default" | "flat" | "accent" | "danger" | "warning" | "success" | "info";
type Density = "default" | "compact" | "spacious";

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  variant?: Variant;
  density?: Density;
  /** Делает всю карточку кликабельной (визуальное hover-состояние). */
  interactive?: boolean;
  onClick?: () => void;
  /** Скрыть отступы — для случаев, когда внутри полностью наполненный контент (таблица). */
  flush?: boolean;
}

export function Card({
  children,
  className = "",
  title,
  description,
  icon,
  action,
  variant = "default",
  density = "default",
  interactive,
  flush,
  onClick,
}: CardProps) {
  return (
    <div
      data-variant={variant}
      data-density={density}
      data-interactive={interactive ? "true" : undefined}
      onClick={onClick}
      className={`farm-card ${flush ? "!p-0 overflow-hidden" : ""} ${className}`}
    >
      {(title || action) && (
        <div
          className={`flex items-center justify-between gap-3 ${flush ? "px-4 pt-4" : "mb-3"}`}
        >
          <div className="min-w-0">
            <div className="t-h2 flex items-center gap-2">
              {icon}
              <span>{title}</span>
            </div>
            {description && (
              <div className="t-caption mt-0.5">{description}</div>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
