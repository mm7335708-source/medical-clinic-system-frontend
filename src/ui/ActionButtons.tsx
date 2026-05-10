import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export type ActionKind = "view" | "edit" | "save" | "update" | "delete" | "cancel" | "print" | "profile" | "history" | "download";

function ActionIcon({ action }: { action: ActionKind }) {
  if (action === "view") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5C6.8 5 2.7 8.1 1 12c1.7 3.9 5.8 7 11 7s9.3-3.1 11-7c-1.7-3.9-5.8-7-11-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z" />
      </svg>
    );
  }

  if (action === "edit") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m3 17.2 10.5-10.5 3 3L6 20.2H3v-3Zm15.7-9.9a1 1 0 0 0 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-1.1 1.1 3 3 1.1-1.1Z" />
      </svg>
    );
  }

  if (action === "delete") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-1 6h2v9H8V9Zm6 0h2v9h-2V9Zm-3 0h2v9h-2V9Z" />
      </svg>
    );
  }

  if (action === "cancel") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm4.9 13.5-1.4 1.4L12 13.4l-3.5 3.5-1.4-1.4 3.5-3.5-3.5-3.5 1.4-1.4L12 10.6l3.5-3.5 1.4 1.4-3.5 3.5Z" />
      </svg>
    );
  }

  if (action === "save" || action === "update") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M17 3H5a2 2 0 0 0-2 2v14h18V7l-4-4ZM7 5h8v4H7V5Zm10 12H7v-6h10v6Z" />
      </svg>
    );
  }

  if (action === "print") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 3h10v4H7V3Zm11 6a3 3 0 0 1 3 3v4h-4v5H7v-5H3v-4a3 3 0 0 1 3-3h12Zm-3 10v-4H9v4h6Zm2-6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
      </svg>
    );
  }

  if (action === "profile") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z" />
      </svg>
    );
  }

  if (action === "download") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 3h2v8l2.6-2.6 1.4 1.4L12 15 7 9.8l1.4-1.4L11 11V3Zm-6 14h14v3H5v-3Z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3h9l3 3v15H6V3Zm2 2v14h8V7h-3V5H8Zm1 5h6v2H9v-2Zm0 4h6v2H9v-2Z" />
    </svg>
  );
}

function getActionTone(action: ActionKind): "view" | "edit" | "save" | "delete" | "cancel" {
  if (action === "edit") return "edit";
  if (action === "save" || action === "update") return "save";
  if (action === "cancel") return "cancel";
  if (action === "delete") return "delete";
  return "view";
}

function getToneClass(action: ActionKind): string {
  const tone = getActionTone(action);
  return `actionTone${tone[0].toUpperCase()}${tone.slice(1)}`;
}

type BaseProps = {
  action: ActionKind;
  label: string;
  title?: string;
  disabled?: boolean;
  className?: string;
};

type ActionIconButtonProps = BaseProps & {
  onClick?: () => void;
  type?: "button" | "submit";
};

export function ActionIconButton({ action, label, title, disabled, className, onClick, type = "button" }: ActionIconButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`actionIconButton ${getToneClass(action)}${className ? ` ${className}` : ""}`}
      title={title ?? label}
      aria-label={label}
    >
      <ActionIcon action={action} />
      <span className="srOnly">{label}</span>
    </button>
  );
}

type ActionIconLinkProps = BaseProps & {
  to: string;
};

export function ActionIconLink({ action, label, title, className, to }: ActionIconLinkProps) {
  return (
    <Link
      to={to}
      className={`actionIconButton ${getToneClass(action)}${className ? ` ${className}` : ""}`}
      title={title ?? label}
      aria-label={label}
    >
      <ActionIcon action={action} />
      <span className="srOnly">{label}</span>
    </Link>
  );
}

type ActionTextButtonProps = BaseProps & {
  onClick?: () => void;
  type?: "button" | "submit";
  loading?: boolean;
  loadingLabel?: string;
};

export function ActionTextButton({
  action,
  label,
  title,
  disabled,
  className,
  onClick,
  type = "button",
  loading = false,
  loadingLabel,
}: ActionTextButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`actionTextButton ${getToneClass(action)}${className ? ` ${className}` : ""}`}
      title={title ?? label}
      aria-label={label}
    >
      <ActionIcon action={action} />
      <span>{loading ? loadingLabel ?? "جاري التنفيذ..." : label}</span>
    </button>
  );
}

export function ActionButtonsGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`actionButtonsGroup${className ? ` ${className}` : ""}`}>{children}</div>;
}
