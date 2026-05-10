import { type FormEvent, useEffect, useState } from "react";
import { doctorsApi } from "../api/doctorsApi";
import { rolesApi, usersApi } from "../api/usersApi";
import UserDetailRow from "../components/users/UserDetailRow";
import UserPasswordDialog from "../components/users/UserPasswordDialog";
import UserRoleBadge from "../components/users/UserRoleBadge";
import UserStatusBadge from "../components/users/UserStatusBadge";
import { previewCurrentUser, previewDoctors, previewRoles } from "../data/usersPreview";
import type { DoctorResponseDto } from "../types/doctor";
import type { RoleResponseDto, UserResponseDto } from "../types/user";
import { getRoleDisplayName } from "../types/user";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserResponseDto | null>(null);
  const [roleDetails, setRoleDetails] = useState<RoleResponseDto | null>(null);
  const [doctorDetails, setDoctorDetails] = useState<DoctorResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUsingPreview, setIsUsingPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [passwordValues, setPasswordValues] = useState({
    CurrentPassword: "",
    NewPassword: "",
    ConfirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState<{
    CurrentPassword?: string;
    NewPassword?: string;
    ConfirmPassword?: string;
  }>({});

  function printProfile() {
    window.print();
  }

  async function loadProfile() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const me = await usersApi.getMe();
      setProfile(me);
      try {
        setRoleDetails(await rolesApi.getById(me.RoleId));
      } catch {
        setRoleDetails(null);
      }
      if (me.DoctorId) {
        try {
          setDoctorDetails(await doctorsApi.getById(me.DoctorId));
        } catch {
          setDoctorDetails(null);
        }
      } else {
        setDoctorDetails(null);
      }
      setIsUsingPreview(false);
    } catch (error) {
      setProfile(previewCurrentUser);
      setRoleDetails(previewRoles.find((item) => item.Id === previewCurrentUser.RoleId) ?? null);
      setDoctorDetails(previewDoctors.find((item) => item.id === previewCurrentUser.DoctorId) ?? null);
      setIsUsingPreview(true);
      const message = error instanceof Error ? error.message : "تعذر تحميل الملف الشخصي.";
      setInfoMessage(`تم عرض بيانات تجريبية لأن الخادم غير متاح (${message}).`);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadProfile();
  }, []);

  function validatePasswordForm(): boolean {
    const errors: {
      CurrentPassword?: string;
      NewPassword?: string;
      ConfirmPassword?: string;
    } = {};

    if (!passwordValues.CurrentPassword.trim()) errors.CurrentPassword = "كلمة المرور الحالية مطلوبة.";
    if (!passwordValues.NewPassword.trim()) errors.NewPassword = "كلمة المرور الجديدة مطلوبة.";
    if (!passwordValues.ConfirmPassword.trim()) errors.ConfirmPassword = "تأكيد كلمة المرور مطلوب.";
    if (
      passwordValues.NewPassword.trim() &&
      passwordValues.ConfirmPassword.trim() &&
      passwordValues.NewPassword !== passwordValues.ConfirmPassword
    ) {
      errors.ConfirmPassword = "تأكيد كلمة المرور غير مطابق.";
    }
    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submitPasswordChange(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validatePasswordForm()) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      if (!isUsingPreview) {
        await usersApi.changeMyPassword({
          CurrentPassword: passwordValues.CurrentPassword,
          NewPassword: passwordValues.NewPassword,
          ConfirmPassword: passwordValues.ConfirmPassword,
        });
        setSuccessMessage("تم تغيير كلمة المرور بنجاح.");
      } else {
        setSuccessMessage("تم تنفيذ العملية في وضع تجريبي.");
      }

      setIsPasswordDialogOpen(false);
      setPasswordValues({ CurrentPassword: "", NewPassword: "", ConfirmPassword: "" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تغيير كلمة المرور.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل الملف الشخصي...</div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض الملف الشخصي."}</div>
      </div>
    );
  }

  return (
    <div className="page profilePage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">ملفي الشخصي</div>
          <div className="pageHeaderSub">بيانات حسابك الحالي مع إمكانية تغيير كلمة المرور.</div>
        </div>
        <div className="pageHeaderActions noPrint">
          <ActionTextButton action="print" label="طباعة الملف" onClick={printProfile} />
          <ActionTextButton
            action="update"
            label="تغيير كلمة المرور"
            onClick={() => {
              setPasswordErrors({});
              setPasswordValues({ CurrentPassword: "", NewPassword: "", ConfirmPassword: "" });
              setIsPasswordDialogOpen(true);
            }}
          />
        </div>
      </div>

      {isUsingPreview && infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <section className="dashboardHero dashboardHeroClinic dashboardHeroMicro">
        <div>
          <h1 className="dashboardHeroTitle">{profile.FullName}</h1>
          <p className="dashboardHeroSub">اسم المستخدم: {profile.UserName}</p>
          <div className="dashboardScopeRow">
            <span className="dashboardScopeChip">
              <UserRoleBadge roleName={getRoleDisplayName(profile.RoleName)} />
            </span>
            <span className="dashboardScopeChip">
              <UserStatusBadge isActive={profile.IsActive} />
            </span>
          </div>
        </div>
      </section>

      <div className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">معلومات الحساب</div>
            </div>
          </div>
          <div className="userDetailsList">
            <UserDetailRow label="الاسم الكامل" value={profile.FullName} />
            <UserDetailRow label="اسم المستخدم" value={profile.UserName} />
            <UserDetailRow label="البريد الإلكتروني" value={profile.Email} />
            <UserDetailRow label="رقم الهاتف" value={profile.PhoneNumber || "غير متوفر"} />
            <UserDetailRow label="الحالة" value={<UserStatusBadge isActive={profile.IsActive} />} />
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الدور والارتباط الطبي</div>
            </div>
          </div>
          <div className="userDetailsList">
            <UserDetailRow label="الدور" value={getRoleDisplayName(profile.RoleName)} />
            <UserDetailRow label="وصف الدور" value={roleDetails?.Description || "لا يوجد وصف"} />
            <UserDetailRow label="الطبيب المرتبط" value={doctorDetails?.fullName || "غير مرتبط"} />
            <UserDetailRow label="تخصص الطبيب" value={doctorDetails?.specialtyName || "غير متوفر"} />
          </div>
        </article>
      </div>

      {isPasswordDialogOpen ? (
        <UserPasswordDialog
          title="تغيير كلمة المرور"
          subtitle={isUsingPreview ? "وضع تجريبي: لن يتم إرسال الطلب إلى الخادم." : "تغيير كلمة مرور الحساب الحالي."}
          showCurrentPassword={true}
          currentPassword={passwordValues.CurrentPassword}
          newPassword={passwordValues.NewPassword}
          confirmPassword={passwordValues.ConfirmPassword}
          currentPasswordError={passwordErrors.CurrentPassword}
          newPasswordError={passwordErrors.NewPassword}
          confirmPasswordError={passwordErrors.ConfirmPassword}
          isSubmitting={isSubmitting}
          submitLabel="حفظ كلمة المرور الجديدة"
          onClose={() => setIsPasswordDialogOpen(false)}
          onSubmit={submitPasswordChange}
          onCurrentPasswordChange={(value) => setPasswordValues((prev) => ({ ...prev, CurrentPassword: value }))}
          onNewPasswordChange={(value) => setPasswordValues((prev) => ({ ...prev, NewPassword: value }))}
          onConfirmPasswordChange={(value) => setPasswordValues((prev) => ({ ...prev, ConfirmPassword: value }))}
        />
      ) : null}
    </div>
  );
}
