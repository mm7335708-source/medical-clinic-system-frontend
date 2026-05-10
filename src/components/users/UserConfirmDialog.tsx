import { ActionTextButton } from "../../ui/ActionButtons";

type UserConfirmDialogProps = {
  title: string;
  message: string;
  confirmLabel: string;
  action: "update" | "delete" | "cancel" | "save";
  isSubmitting: boolean;
  loadingLabel: string;
  onClose: () => void;
  onConfirm: () => void;
};

export default function UserConfirmDialog({
  title,
  message,
  confirmLabel,
  action,
  isSubmitting,
  loadingLabel,
  onClose,
  onConfirm,
}: UserConfirmDialogProps) {
  return (
    <div className="modalBackdrop">
      <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modalHeader">
          <div className="panelTitle">{title}</div>
        </div>
        <p className="pageHeaderSub">{message}</p>
        <div className="formActions">
          <button className="button buttonSecondary" type="button" onClick={onClose}>
            إلغاء
          </button>
          <ActionTextButton
            action={action}
            label={confirmLabel}
            loading={isSubmitting}
            disabled={isSubmitting}
            loadingLabel={loadingLabel}
            onClick={onConfirm}
          />
        </div>
      </div>
    </div>
  );
}
