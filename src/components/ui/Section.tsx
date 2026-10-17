import type { ReactNode } from "react";

interface SectionProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** Добавить визуальный разделитель сверху (мини-разделитель из листа). */
  divider?: boolean;
  className?: string;
}

/** Группа карточек с общим заголовком. Используется на длинных страницах,
 *  чтобы пользователь читал контент по смысловым блокам, а не как
 *  бесконечную ленту карточек. */
export function Section({
  title,
  description,
  icon,
  action,
  children,
  divider,
  className = "",
}: SectionProps) {
  return (
    <section className={`grid gap-3 ${className}`}>
      {(title || action) && (
        <header
          className={`flex items-end justify-between gap-3 ${divider ? "border-t-2 border-dashed border-soil-200 pt-4" : ""}`}
        >
          <div className="min-w-0">
            <h2 className="t-h2 flex items-center gap-2">
              {icon}
              {title}
            </h2>
            {description && <p className="t-caption mt-1">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className="grid gap-3">{children}</div>
    </section>
  );
}
