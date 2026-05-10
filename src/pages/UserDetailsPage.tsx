import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doctorsApi } from "../api/doctorsApi";
import { rolesApi, usersApi } from "../api/usersApi";
import UserConfirmDialog from "../components/users/UserConfirmDialog";
import UserDetailRow from "../components/users/UserDetailRow";
import UserPasswordDialog from "../components/users/UserPasswordDialog";
import UserRoleBadge from "../components/users/UserRoleBadge";
import UserSecurityPanel from "../components/users/UserSecurityPanel";
import UserStatusBadge from "../components/users/UserStatusBadge";
import { previewCurrentUser, previewDoctors, previewRoles, previewUsers } from "../data/usersPreview";
import type { DoctorResponseDto } from "../types/doctor";
import type { RoleResponseDto, UserResponseDto } from "../types/user";
import { getRoleDisplayName } from "../types/user";
import { ActionTextButton } from "../ui/ActionButtons";

function isAdminRoleName(roleName: string): boolean {
  const normalized = roleName.trim().toLowerCase();
  return normalized.includes("admin") || normalized.includes("مدير");
}

export default function UserDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const userId = (id ?? "").trim();

  const [targetUser, setTargetUser] = useState<UserResponseDto | null>(null);
  const [currentUser, setCurrentUser] = useState<UserResponseDto | null>(null);
  const [roleDetails, setRoleDetails] = useState<RoleResponseDto | null>(null);
  const [doctorDetails, setDoctorDetails] = useState<DoctorResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUsingPreview, setIsUsingPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [resetPasswordValues, setResetPasswordValues] = useState({ NewPassword: "", ConfirmPassword: "" });
  const [resetPasswordErrors, setResetPasswordErrors] = useState<{ NewPassword?: string; ConfirmPassword?: string }>({});

  const isAdminUser = useMemo(() => (currentUser ? isAdminRoleName(currentUser.RoleName) : false), [currentUser]);

  function clearMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function printUserDetails() {
    window.print();
  }

  async function loadDetails() {
    if (!userId) {
      setErrorMessage("معرف المستخدم غير صالح.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    clearMessages();
    try {
      const [me, user] = await Promise.all([usersApi.getMe(), usersApi.getById(userId)]);
      setCurrentUser(me);
      setTargetUser(user);
      try {
        setRoleDetails(await rolesApi.getById(user.RoleId));
      } catch {
        setRoleDetails(null);
      }
      if (user.DoctorId) {
        try {
          setDoctorDetails(await doctorsApi.getById(user.DoctorId));
        } catch {
          setDoctorDetails(null);
        }
      } else {
        setDoctorDetails(null);
      }
      setIsUsingPreview(false);
    } catch (error) {
      const previewUser = previewUsers.find((item) => item.Id === userId) ?? previewUsers[0];
      setCurrentUser(previewCurrentUser);
      setTargetUser(previewUser);
      setRoleDetails(previewRoles.find((item) => item.Id === previewUser.RoleId) ?? null);
      setDoctorDetails(previewDoctors.find((item) => item.id === previewUser.DoctorId) ?? null);
      setIsUsingPreview(true);
      const message = error instanceof Error ? error.message : "تعذر تحميل بيانات المستخدم.";
      setInfoMessage(`تم عرض بيانات تجريبية بسبب تعذر الاتصال بالخادم (${message}).`);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDetails();
  }, [userId]);

  function validateResetPassword(): boolean {
    const errors: { NewPassword?: string; ConfirmPassword?: string } = {};
    if (!resetPasswordValues.NewPassword.trim()) errors.NewPassword = "كلمة المرور الجديدة مطلوبة.";
    if (!resetPasswordValues.ConfirmPassword.trim()) errors.ConfirmPassword = "تأكيد كلمة المرور مطلوب.";
    if (
      resetPasswordValues.NewPassword.trim() &&
      resetPasswordValues.ConfirmPassword.trim() &&
      resetPasswordValues.NewPassword !== resetPasswordValues.ConfirmPassword
    ) {
      errors.ConfirmPassword = "تأكيد كلمة المرور غير مطابق.";
    }
    setResetPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleStatusUpdate() {
    if (!targetUser || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    clearMessages();
    try {
      if (isUsingPreview) {
        setTargetUser({ ...targetUser, IsActive: !targetUser.IsActive });
        setStatusDialogOpen(false);
        setSuccessMessage("تم تحديث حالة الحساب (وضع تجريبي).");
        return;
      }
      await usersApi.updateStatus(targetUser.Id, { IsActive: !targetUser.IsActive });
      setStatusDialogOpen(false);
      setSuccessMessage("تم تحديث حالة الحساب.");
      await loadDetails();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحديث الحالة.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(event: FormEvent) {
    event.preventDefault();
    if (!targetUser || !isAdminUser || isSubmitting || !validateResetPassword()) return;

    setIsSubmitting(true);
    clearMessages();
    try {
      if (isUsingPreview) {
        setResetDialogOpen(false);
        setSuccessMessage("تمت إعادة تعيين كلمة المرور (وضع تجريبي).");
        return;
      }
      await usersApi.resetPassword(targetUser.Id, {
        NewPassword: resetPasswordValues.NewPassword,
        ConfirmPassword: resetPasswordValues.ConfirmPassword,
      });
      setResetDialogOpen(false);
      setSuccessMessage("تمت إعادة تعيين كلمة المرور.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إعادة التعيين.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRevokeSessions() {
    if (!targetUser || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    clearMessages();
    try {
      if (isUsingPreview) {
        setRevokeDialogOpen(false);
        setSuccessMessage("تم إلغاء الجلسات (وضع تجريبي).");
        return;
      }
      await usersApi.revokeSessions(targetUser.Id);
      setRevokeDialogOpen(false);
      setSuccessMessage("تم إلغاء جميع الجلسات النشطة.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إلغاء الجلسات.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!targetUser || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    clearMessages();
    try {
      if (isUsingPreview) {
        setDeleteDialogOpen(false);
        navigate("/users");
        return;
      }
      await usersApi.remove(targetUser.Id);
      setDeleteDialogOpen(false);
      navigate("/users");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف المستخدم.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard noPrint">
          <div className="emptyState">جاري تحميل تفاصيل المستخدم...</div>
        </div>
      </div>
    );
  }

  if (!targetUser) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض المستخدم."}</div>
        <Link className="button buttonSecondary" to="/users">
          العودة إلى المستخدمين
        </Link>
      </div>
    );
  }

  return (
    <div className="page userDetailsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تفاصيل الحساب</div>
          <div className="pageHeaderSub">عرض واضح لبيانات الحساب والدور والصلاحيات التشغيلية.</div>
        </div>
        <div className="pageHeaderActions noPrint">
          <ActionTextButton action="print" label="طباعة الملف" onClick={printUserDetails} />
          <Link className="button buttonSecondary" to="/users">
            رجوع إلى القائمة
          </Link>
        </div>
      </div>

      {isUsingPreview && infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}
      {!isAdminUser ? <div className="alert alertInfo">يمكنك عرض التفاصيل فقط. إجراءات الإدارة تتطلب حساب مدير.</div> : null}

      <section className="dashboardHero dashboardHeroClinic dashboardHeroMicro">
        <div>
          <h1 className="dashboardHeroTitle">{targetUser.FullName}</h1>
          <p className="dashboardHeroSub">اسم المستخدم: {targetUser.UserName}</p>
          <div className="dashboardScopeRow">
            <span className="dashboardScopeChip">
              <UserRoleBadge roleName={getRoleDisplayName(targetUser.RoleName)} />
            </span>
            <span className="dashboardScopeChip">
              <UserStatusBadge isActive={targetUser.IsActive} />
            </span>
          </div>
        </div>
      </section>

      <div className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">بيانات الحساب الأساسية</div>
            </div>
          </div>
          <div className="userDetailsList">
            <UserDetailRow label="الاسم الكامل" value={targetUser.FullName} />
            <UserDetailRow label="اسم المستخدم" value={targetUser.UserName} />
            <UserDetailRow label="البريد الإلكتروني" value={targetUser.Email} />
            <UserDetailRow label="رقم الهاتف" value={targetUser.PhoneNumber || "غير متوفر"} />
            <UserDetailRow label="حالة الحساب" value={<UserStatusBadge isActive={targetUser.IsActive} />} />
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الدور والارتباط الطبي</div>
            </div>
          </div>
          <div className="userDetailsList">
            <UserDetailRow label="الدور" value={getRoleDisplayName(targetUser.RoleName)} />
            <UserDetailRow label="وصف الدور" value={roleDetails?.Description || "لا يوجد وصف"} />
            <UserDetailRow label="الطبيب المرتبط" value={doctorDetails?.fullName || "غير مرتبط"} />
            <UserDetailRow label="تخصص الطبيب" value={doctorDetails?.specialtyName || "غير متوفر"} />
          </div>
        </article>
      </div>

      <div className="noPrint">
        <UserSecurityPanel
          disableStatusAction={!isAdminUser}
          disableResetPassword={!isAdminUser}
          disableRevokeSessions={!isAdminUser}
          disableDelete={!isAdminUser}
          onToggleStatus={() => setStatusDialogOpen(true)}
          onResetPassword={() => {
            setResetPasswordValues({ NewPassword: "", ConfirmPassword: "" });
            setResetPasswordErrors({});
            setResetDialogOpen(true);
          }}
          onRevokeSessions={() => setRevokeDialogOpen(true)}
          onDelete={() => setDeleteDialogOpen(true)}
        />
      </div>

      {isAdminUser ? (
        <div className="panelCard">
          <ActionTextButton action="edit" label="فتح شاشة إدارة المستخدمين" onClick={() => navigate("/users")} />
        </div>
      ) : null}

      {statusDialogOpen ? (
        <UserConfirmDialog
          title={targetUser.IsActive ? "تعطيل الحساب" : "تفعيل الحساب"}
          message={targetUser.IsActive ? "سيتم تعطيل الحساب." : "سيتم تفعيل الحساب."}
          confirmLabel={targetUser.IsActive ? "تأكيد التعطيل" : "تأكيد التفعيل"}
          action="update"
          isSubmitting={isSubmitting}
          loadingLabel="جاري التنفيذ..."
          onClose={() => setStatusDialogOpen(false)}
          onConfirm={() => void handleStatusUpdate()}
        />
      ) : null}

      {resetDialogOpen ? (
        <UserPasswordDialog
          title="إعادة تعيين كلمة المرور"
          subtitle={isUsingPreview ? "وضع تجريبي." : `المستخدم: ${targetUser.FullName}`}
          showCurrentPassword={false}
          currentPassword=""
          newPassword={resetPasswordValues.NewPassword}
          confirmPassword={resetPasswordValues.ConfirmPassword}
          newPasswordError={resetPasswordErrors.NewPassword}
          confirmPasswordError={resetPasswordErrors.ConfirmPassword}
          isSubmitting={isSubmitting}
          submitLabel="تنفيذ إعادة التعيين"
          onClose={() => setResetDialogOpen(false)}
          onSubmit={handleResetPassword}
          onCurrentPasswordChange={() => undefined}
          onNewPasswordChange={(value) => setResetPasswordValues((prev) => ({ ...prev, NewPassword: value }))}
          onConfirmPasswordChange={(value) => setResetPasswordValues((prev) => ({ ...prev, ConfirmPassword: value }))}
        />
      ) : null}

      {revokeDialogOpen ? (
        <UserConfirmDialog
          title="إلغاء جميع الجلسات"
          message="سيتم إلغاء كل الجلسات النشطة للحساب."
          confirmLabel="تأكيد الإلغاء"
          action="cancel"
          isSubmitting={isSubmitting}
          loadingLabel="جاري الإلغاء..."
          onClose={() => setRevokeDialogOpen(false)}
          onConfirm={() => void handleRevokeSessions()}
        />
      ) : null}

      {deleteDialogOpen ? (
        <UserConfirmDialog
          title="حذف الحساب"
          message="سيتم حذف الحساب نهائياً."
          confirmLabel="تأكيد الحذف"
          action="delete"
          isSubmitting={isSubmitting}
          loadingLabel="جاري الحذف..."
          onClose={() => setDeleteDialogOpen(false)}
          onConfirm={() => void handleDelete()}
        />
      ) : null}
    </div>
  );
}
