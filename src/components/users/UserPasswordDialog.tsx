import type { FormEvent } from "react";
import { ActionTextButton } from "../../ui/ActionButtons";

type UserPasswordDialogProps = {
  title: string;
  subtitle: string;
  showCurrentPassword: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  currentPasswordError?: string;
  newPasswordError?: string;
  confirmPasswordError?: string;
  isSubmitting: boolean;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
};

export default function UserPasswordDialog({
  title,
  subtitle,
  showCurrentPassword,
  currentPassword,
  newPassword,
  confirmPassword,
  currentPasswordError,
  newPasswordError,
  confirmPasswordError,
  isSubmitting,
  submitLabel,
  onClose,
  onSubmit,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
}: UserPasswordDialogProps) {
  return (
    <div className="modalBackdrop">
      <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modalHeader">
          <div className="panelTitle">{title}</div>
          <button className="button buttonSecondary" type="button" onClick={onClose}>
            إغلاق
          </button>
        </div>
        <div className="pageHeaderSub">{subtitle}</div>

        <form className="clinicFormGrid userPasswordGrid" onSubmit={onSubmit}>
          {showCurrentPassword ? (
            <label className="fieldBlock fullWidth">
              <span>كلمة المرور الحالية</span>
              <input type="password" value={currentPassword} onChange={(event) => onCurrentPasswordChange(event.target.value)} />
              {currentPasswordError ? <small>{currentPasswordError}</small> : null}
            </label>
          ) : null}

          <label className="fieldBlock fullWidth">
            <span>كلمة المرور الجديدة</span>
            <input type="password" value={newPassword} onChange={(event) => onNewPasswordChange(event.target.value)} />
            {newPasswordError ? <small>{newPasswordError}</small> : null}
          </label>

          <label className="fieldBlock fullWidth">
            <span>تأكيد كلمة المرور</span>
            <input type="password" value={confirmPassword} onChange={(event) => onConfirmPasswordChange(event.target.value)} />
            {confirmPasswordError ? <small>{confirmPasswordError}</small> : null}
          </label>

          <div className="formActions fullWidth">
            <button className="button buttonSecondary" type="button" onClick={onClose}>
              إلغاء
            </button>
            <ActionTextButton
              action="update"
              type="submit"
              label={submitLabel}
              loading={isSubmitting}
              disabled={isSubmitting}
              loadingLabel="جاري التنفيذ..."
            />
          </div>
        </form>
      </div>
    </div>
  );
}
