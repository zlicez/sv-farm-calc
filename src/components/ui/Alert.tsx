import type { ReactNode } from "react";
import { Info, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

type Tone = "info" | "warning" | "success" | "danger";

const ICONS: Record<Tone, ReactNode> = {
  info: <Info size={18} />,
  warning: <AlertTriangle size={18} />,
  success: <CheckCircle2 size={18} />,
  danger: <XCircle size={18} />,
};

const ICON_COLOR: Record<Tone, string> = {
  info: "var(--color-info)",
  warning: "var(--color-warning)",
  success: "var(--color-success)",
  danger: "var(--color-danger)",
};

interface AlertProps {
  tone?: Tone;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}

/** Алерт для подсказок, ошибок, предупреждений. Используется единообразно
 *  по всем экранам — заменяет самодельные «div c рамкой». */
export function Alert({ tone = "info", title, children, action }: AlertProps) {
  return (
    <div
      className="farm-alert"
      data-tone={tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      <span
        className="shrink-0 mt-0.5"
        style={{ color: ICON_COLOR[tone] }}
        aria-hidden="true"
      >
        {ICONS[tone]}
      </span>
      <div className="flex-1 text-sm leading-snug">
        {title && <div className="farm-alert__title">{title}</div>}
        <div>{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
