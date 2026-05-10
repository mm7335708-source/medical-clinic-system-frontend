import { ActionTextButton } from "../../ui/ActionButtons";

type UserSecurityPanelProps = {
  title?: string;
  subtitle?: string;
  disableStatusAction?: boolean;
  disableResetPassword?: boolean;
  disableRevokeSessions?: boolean;
  disableDelete?: boolean;
  onToggleStatus: () => void;
  onResetPassword: () => void;
  onRevokeSessions: () => void;
  onDelete: () => void;
};

export default function UserSecurityPanel({
  title = "إجراءات الأمان والإدارة",
  subtitle = "هذه الإجراءات تؤثر على وصول المستخدم وجلساته، لذلك تُنفذ من صلاحية المدير فقط.",
  disableStatusAction = false,
  disableResetPassword = false,
  disableRevokeSessions = false,
  disableDelete = false,
  onToggleStatus,
  onResetPassword,
  onRevokeSessions,
  onDelete,
}: UserSecurityPanelProps) {
  return (
    <article className="panelCard">
      <div className="panelHeader">
        <div>
          <div className="panelTitle">{title}</div>
          <div className="panelSub">{subtitle}</div>
        </div>
      </div>
      <div className="userSecurityActions">
        <ActionTextButton action="update" label="تحديث حالة الحساب" onClick={onToggleStatus} disabled={disableStatusAction} />
        <ActionTextButton action="edit" label="إعادة تعيين كلمة المرور" onClick={onResetPassword} disabled={disableResetPassword} />
        <ActionTextButton action="cancel" label="إلغاء الجلسات النشطة" onClick={onRevokeSessions} disabled={disableRevokeSessions} />
        <ActionTextButton action="delete" label="حذف الحساب" onClick={onDelete} disabled={disableDelete} />
      </div>
    </article>
  );
}
