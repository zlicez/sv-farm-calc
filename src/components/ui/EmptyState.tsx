import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

/** Дружелюбный пустой стейт. Появляется, когда фильтры/поиск дают 0 строк
 *  или каталог пуст. Объясняет, что произошло, и подсказывает, что делать. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="farm-card text-center py-10 px-6">
      {icon && (
        <div className="text-5xl mb-3 select-none" aria-hidden="true">
          {icon}
        </div>
      )}
      <h2 className="t-h2 mb-1">{title}</h2>
      {description && (
        <p className="t-body mt-1 max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
