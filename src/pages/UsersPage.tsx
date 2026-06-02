import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { doctorsApi } from "../api/doctorsApi";
import { rolesApi, usersApi } from "../api/usersApi";
import UserConfirmDialog from "../components/users/UserConfirmDialog";
import UserPasswordDialog from "../components/users/UserPasswordDialog";
import UserRoleBadge from "../components/users/UserRoleBadge";
import UserStatusBadge from "../components/users/UserStatusBadge";
import { previewCurrentUser, previewDoctors, previewRoles, previewUsers } from "../data/usersPreview";
import type { DoctorResponseDto } from "../types/doctor";
import type {
  CreateUserRequestDto,
  RoleResponseDto,
  UpdateUserRequestDto,
  UserFormErrors,
  UserFormState,
  UserResponseDto,
} from "../types/user";
import {
  createDefaultUserFormState,
  getRoleDisplayName,
  isDoctorRoleName,
  userValidationLimits,
} from "../types/user";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";

const pageSize = 10;
type FormMode = "create" | "edit" | null;

function isAdminRoleName(roleName: string): boolean {
  const normalized = roleName.trim().toLowerCase();
  return normalized.includes("admin") || normalized.includes("مدير");
}

function resolveIsDoctorRole(selectedRoleId: string, roles: RoleResponseDto[]): boolean {
  const role = roles.find((item) => item.Id === selectedRoleId);
  return isDoctorRoleName(role?.Name ?? "");
}

function toCreatePayload(values: UserFormState, roles: RoleResponseDto[]): CreateUserRequestDto {
  const isDoctorRole = resolveIsDoctorRole(values.RoleId, roles);
  return {
    FullName: values.FullName.trim(),
    UserName: values.UserName.trim(),
    Email: values.Email.trim(),
    PhoneNumber: values.PhoneNumber.trim(),
    Password: values.Password,
    RoleId: values.RoleId,
    DoctorId: isDoctorRole ? values.DoctorId.trim() || null : null,
    IsActive: values.IsActive,
  };
}

function toUpdatePayload(values: UserFormState, roles: RoleResponseDto[]): UpdateUserRequestDto {
  const isDoctorRole = resolveIsDoctorRole(values.RoleId, roles);
  return {
    FullName: values.FullName.trim(),
    UserName: values.UserName.trim(),
    Email: values.Email.trim(),
    PhoneNumber: values.PhoneNumber.trim(),
    RoleId: values.RoleId,
    DoctorId: isDoctorRole ? values.DoctorId.trim() || null : null,
    IsActive: values.IsActive,
  };
}

function toFormState(user: UserResponseDto): UserFormState {
  return {
    FullName: user.FullName,
    UserName: user.UserName,
    Email: user.Email,
    PhoneNumber: user.PhoneNumber,
    Password: "",
    RoleId: user.RoleId,
    DoctorId: user.DoctorId ?? "",
    IsActive: user.IsActive,
  };
}

function validateUserForm(values: UserFormState, roles: RoleResponseDto[], mode: FormMode): UserFormErrors {
  const errors: UserFormErrors = {};
  if (!values.FullName.trim()) errors.FullName = "الاسم الكامل مطلوب.";
  if (!values.UserName.trim()) errors.UserName = "اسم المستخدم مطلوب.";
  if (!values.Email.trim()) errors.Email = "البريد الإلكتروني مطلوب.";
  if (!values.RoleId.trim()) errors.RoleId = "اختيار الدور مطلوب.";
  if (mode === "create" && !values.Password.trim()) errors.Password = "كلمة المرور مطلوبة عند إنشاء الحساب.";

  if (values.FullName.trim().length > userValidationLimits.FullName) errors.FullName = `الحد الأقصى ${userValidationLimits.FullName} حرف.`;
  if (values.UserName.trim().length > userValidationLimits.UserName) errors.UserName = `الحد الأقصى ${userValidationLimits.UserName} حرف.`;
  if (values.Email.trim().length > userValidationLimits.Email) errors.Email = `الحد الأقصى ${userValidationLimits.Email} حرف.`;
  if (values.PhoneNumber.trim().length > userValidationLimits.PhoneNumber) errors.PhoneNumber = `الحد الأقصى ${userValidationLimits.PhoneNumber} حرف.`;
  if (values.Password.length > userValidationLimits.Password) errors.Password = `الحد الأقصى ${userValidationLimits.Password} حرف.`;

  if (resolveIsDoctorRole(values.RoleId, roles) && !values.DoctorId.trim()) {
    errors.DoctorId = "اختيار الطبيب المرتبط مطلوب عندما يكون الدور طبيب.";
  }
  return errors;
}

function applyPreviewFilter(source: UserResponseDto[], search: string, roleFilter: string, statusFilter: string): UserResponseDto[] {
  const normalizedSearch = search.trim().toLowerCase();
  return source.filter((item) => {
    if (item.IsDeleted) return false;
    if (roleFilter !== "all" && item.RoleId !== roleFilter) return false;
    if (statusFilter === "active" && !item.IsActive) return false;
    if (statusFilter === "inactive" && item.IsActive) return false;
    if (
      normalizedSearch &&
      !item.FullName.toLowerCase().includes(normalizedSearch) &&
      !item.UserName.toLowerCase().includes(normalizedSearch) &&
      !item.Email.toLowerCase().includes(normalizedSearch)
    ) {
      return false;
    }
    return true;
  });
}

export default function UsersPage() {
  const envRole = String(import.meta.env.VITE_USER_ROLE ?? "clinic_staff").trim().toLowerCase();
  const [users, setUsers] = useState<UserResponseDto[]>([]);
  const [summaryUsers, setSummaryUsers] = useState<UserResponseDto[]>([]);
  const [roles, setRoles] = useState<RoleResponseDto[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [currentUser, setCurrentUser] = useState<UserResponseDto | null>(null);
  const [previewStore, setPreviewStore] = useState<UserResponseDto[]>(previewUsers);
  const [isUsingPreview, setIsUsingPreview] = useState(false);

  const [pageNumber, setPageNumber] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [formMode, setFormMode] = useState<FormMode>(null);
  const [editTarget, setEditTarget] = useState<UserResponseDto | null>(null);
  const [viewTarget, setViewTarget] = useState<UserResponseDto | null>(null);
  const [formValues, setFormValues] = useState<UserFormState>(createDefaultUserFormState());
  const [formErrors, setFormErrors] = useState<UserFormErrors>({});

  const [statusTarget, setStatusTarget] = useState<UserResponseDto | null>(null);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<UserResponseDto | null>(null);
  const [revokeSessionsTarget, setRevokeSessionsTarget] = useState<UserResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserResponseDto | null>(null);

  const [resetPasswordValues, setResetPasswordValues] = useState({ NewPassword: "", ConfirmPassword: "" });
  const [resetPasswordErrors, setResetPasswordErrors] = useState<{ NewPassword?: string; ConfirmPassword?: string }>({});

  const isFormOpen = formMode !== null;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const isAdminUser = useMemo(() => (currentUser ? isAdminRoleName(currentUser.RoleName) : envRole === "admin"), [currentUser, envRole]);

  const doctorNameById = useMemo(() => {
    const map = new Map<string, string>();
    doctors.forEach((item) => map.set(item.id, `${item.fullName}${item.specialtyName ? ` - ${item.specialtyName}` : ""}`));
    return map;
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    if (!formValues.RoleId || !resolveIsDoctorRole(formValues.RoleId, roles)) return [];
    return doctors;
  }, [doctors, formValues.RoleId, roles]);

  const totalUsersCount = useMemo(() => summaryUsers.filter((item) => !item.IsDeleted).length, [summaryUsers]);
  const activeUsersCount = useMemo(() => summaryUsers.filter((item) => !item.IsDeleted && item.IsActive).length, [summaryUsers]);
  const inactiveUsersCount = useMemo(() => summaryUsers.filter((item) => !item.IsDeleted && !item.IsActive).length, [summaryUsers]);
  const doctorLinkedCount = useMemo(() => summaryUsers.filter((item) => !item.IsDeleted && Boolean(item.DoctorId)).length, [summaryUsers]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function applyPreviewPage(targetPage: number) {
    const filtered = applyPreviewFilter(previewStore, search, roleFilter, statusFilter);
    const start = (targetPage - 1) * pageSize;
    setUsers(filtered.slice(start, start + pageSize));
    setTotalCount(filtered.length);
    setPageNumber(targetPage);
    setSummaryUsers(previewStore);
  }

  async function loadLookupData() {
    try {
      const [me, rolesResult, doctorsResult] = await Promise.all([usersApi.getMe(), rolesApi.getAll(), doctorsApi.getAll()]);
      setCurrentUser(me);
      setRoles(rolesResult);
      setDoctors(doctorsResult);
    } catch {
      setCurrentUser(previewCurrentUser);
      setRoles(previewRoles);
      setDoctors(previewDoctors);
      setIsUsingPreview(true);
      setInfoMessage("تعذر الاتصال بالخادم. يتم عرض بيانات تجريبية للمعاينة.");
    }
  }

  async function loadUsers(targetPage = pageNumber) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const page = await usersApi.getPaged({
        PageNumber: targetPage,
        PageSize: pageSize,
        Search: search.trim() || undefined,
        RoleId: roleFilter !== "all" ? roleFilter : undefined,
        IsActive: statusFilter === "all" ? undefined : statusFilter === "active",
      });
      setUsers(page.Items.filter((item) => !item.IsDeleted));
      setTotalCount(page.TotalCount);
      setPageNumber(page.PageNumber);
      setIsUsingPreview(false);
    } catch (error) {
      applyPreviewPage(targetPage);
      setIsUsingPreview(true);
      const message = error instanceof Error ? error.message : "تعذر تحميل قائمة المستخدمين.";
      setInfoMessage(`تم عرض بيانات تجريبية بسبب خطأ اتصال (${message}).`);
    } finally {
      setIsLoading(false);
    }
  }

  async function loadSummaryData() {
    try {
      const allUsers = await usersApi.getAll();
      setSummaryUsers(allUsers);
    } catch {
      setSummaryUsers(previewStore);
    }
  }

  useEffect(() => {
    void loadLookupData();
  }, []);

  useEffect(() => {
    void loadUsers(1);
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    void loadSummaryData();
  }, [users]);

  function openCreateDialog() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues(createDefaultUserFormState());
    setFormErrors({});
  }

  function openEditDialog(user: UserResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(user);
    setFormValues(toFormState(user));
    setFormErrors({});
  }

  function closeFormDialog() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(createDefaultUserFormState());
    setFormErrors({});
  }

  function updateRole(roleId: string) {
    setFormValues((prev) => ({
      ...prev,
      RoleId: roleId,
      DoctorId: resolveIsDoctorRole(roleId, roles) ? prev.DoctorId : "",
    }));
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (!isAdminUser || isSubmitting || formMode === null) return;

    const errors = validateUserForm(formValues, roles, formMode);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage("تحقق من الحقول المطلوبة قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);
    resetMessages();
    try {
      if (isUsingPreview) {
        if (formMode === "create") {
          const role = roles.find((item) => item.Id === formValues.RoleId);
          const created: UserResponseDto = {
            Id: `usr-preview-${Date.now()}`,
            FullName: formValues.FullName.trim(),
            UserName: formValues.UserName.trim(),
            Email: formValues.Email.trim(),
            PhoneNumber: formValues.PhoneNumber.trim(),
            RoleId: formValues.RoleId,
            DoctorId: resolveIsDoctorRole(formValues.RoleId, roles) ? formValues.DoctorId.trim() || null : null,
            IsActive: formValues.IsActive,
            IsDeleted: false,
            RoleName: role?.Name ?? "Unknown",
          };
          setPreviewStore((prev) => [created, ...prev]);
          setSuccessMessage("تم إنشاء حساب تجريبي بنجاح.");
        } else if (editTarget) {
          setPreviewStore((prev) =>
            prev.map((item) =>
              item.Id === editTarget.Id
                ? {
                    ...item,
                    FullName: formValues.FullName.trim(),
                    UserName: formValues.UserName.trim(),
                    Email: formValues.Email.trim(),
                    PhoneNumber: formValues.PhoneNumber.trim(),
                    RoleId: formValues.RoleId,
                    RoleName: roles.find((x) => x.Id === formValues.RoleId)?.Name ?? item.RoleName,
                    DoctorId: resolveIsDoctorRole(formValues.RoleId, roles) ? formValues.DoctorId.trim() || null : null,
                    IsActive: formValues.IsActive,
                  }
                : item,
            ),
          );
          setSuccessMessage("تم تحديث الحساب التجريبي بنجاح.");
        }
        closeFormDialog();
        applyPreviewPage(pageNumber);
        return;
      }

      if (formMode === "create") {
        await usersApi.create(toCreatePayload(formValues, roles));
        setSuccessMessage("تم إنشاء المستخدم بنجاح.");
      } else if (editTarget) {
        await usersApi.update(editTarget.Id, toUpdatePayload(formValues, roles));
        setSuccessMessage("تم تحديث بيانات المستخدم بنجاح.");
      }
      closeFormDialog();
      await loadUsers(pageNumber);
      await loadSummaryData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "فشل تنفيذ العملية.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmStatusUpdate() {
    if (!statusTarget || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    resetMessages();
    try {
      if (isUsingPreview) {
        setPreviewStore((prev) => prev.map((item) => (item.Id === statusTarget.Id ? { ...item, IsActive: !item.IsActive } : item)));
        setStatusTarget(null);
        setSuccessMessage("تم تحديث حالة الحساب (وضع تجريبي).");
        applyPreviewPage(pageNumber);
        return;
      }
      await usersApi.updateStatus(statusTarget.Id, { IsActive: !statusTarget.IsActive });
      setStatusTarget(null);
      setSuccessMessage("تم تحديث حالة الحساب بنجاح.");
      await loadUsers(pageNumber);
      await loadSummaryData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحديث حالة الحساب.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function validateResetPassword() {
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

  async function submitResetPassword(event: FormEvent) {
    event.preventDefault();
    if (!resetPasswordTarget || !isAdminUser || isSubmitting) return;
    if (!validateResetPassword()) return;

    setIsSubmitting(true);
    resetMessages();
    try {
      if (isUsingPreview) {
        setResetPasswordTarget(null);
        setResetPasswordValues({ NewPassword: "", ConfirmPassword: "" });
        setSuccessMessage("تم تنفيذ إعادة التعيين (وضع تجريبي).");
        return;
      }
      await usersApi.resetPassword(resetPasswordTarget.Id, {
        NewPassword: resetPasswordValues.NewPassword,
        ConfirmPassword: resetPasswordValues.ConfirmPassword,
      });
      setResetPasswordTarget(null);
      setResetPasswordValues({ NewPassword: "", ConfirmPassword: "" });
      setSuccessMessage("تمت إعادة تعيين كلمة المرور بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إعادة تعيين كلمة المرور.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmRevokeSessions() {
    if (!revokeSessionsTarget || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    resetMessages();
    try {
      if (isUsingPreview) {
        setRevokeSessionsTarget(null);
        setSuccessMessage("تم إلغاء الجلسات (وضع تجريبي).");
        return;
      }
      await usersApi.revokeSessions(revokeSessionsTarget.Id);
      setRevokeSessionsTarget(null);
      setSuccessMessage("تم إلغاء جميع الجلسات النشطة لهذا المستخدم.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إلغاء الجلسات.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || !isAdminUser || isSubmitting) return;
    setIsSubmitting(true);
    resetMessages();
    try {
      if (isUsingPreview) {
        setPreviewStore((prev) => prev.filter((item) => item.Id !== deleteTarget.Id));
        setDeleteTarget(null);
        setSuccessMessage("تم حذف الحساب (وضع تجريبي).");
        applyPreviewPage(pageNumber);
        return;
      }
      await usersApi.remove(deleteTarget.Id);
      setDeleteTarget(null);
      setSuccessMessage("تم حذف المستخدم بنجاح.");
      await loadUsers(pageNumber);
      await loadSummaryData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف المستخدم.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page usersPage pageDataTable pageWide">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">إدارة المستخدمين</div>
          <div className="pageHeaderSub">إدارة حسابات الطاقم الداخلي للعيادة بشكل آمن وواضح.</div>
        </div>
        <div className="pageHeaderActions">
          <Link className="button buttonSecondary" to="/profile">
            ملفي الشخصي
          </Link>
          {isAdminUser ? (
            <button className="button buttonPrimary" type="button" onClick={openCreateDialog}>
              + إنشاء مستخدم
            </button>
          ) : null}
        </div>
      </div>

      {!isAdminUser ? <div className="alert alertInfo">يمكنك عرض البيانات فقط. إجراءات الإدارة متاحة لحساب المدير.</div> : null}
      {isUsingPreview && infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}

      <div className={`toolbarCard ${search.trim() || roleFilter !== "all" || statusFilter !== "all" ? "toolbarCardActive" : ""}`}>
        <div className="field">
          <div className="fieldIcon">🔎</div>
          <input
            className="textInput"
            placeholder="بحث بالاسم أو اسم المستخدم أو البريد..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="field">
          <div className="fieldIcon">🛡️</div>
          <select className="selectInput" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="all">كل الأدوار</option>
            {roles.map((item) => (
              <option key={item.Id} value={item.Id}>
                {getRoleDisplayName(item.Name)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <div className="fieldIcon">⚙️</div>
          <select className="selectInput" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="inactive">غير نشط</option>
          </select>
        </div>
        <button className="button buttonSecondary" type="button" onClick={() => void loadUsers(1)} disabled={isLoading}>
          {isLoading ? "جاري التحديث..." : "تحديث"}
        </button>
      </div>

      <div className="summaryRow">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي المستخدمين</div>
            <div className="miniStatIcon">👤</div>
          </div>
          <div className="miniStatValue">{totalUsersCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">حسابات نشطة</div>
            <div className="miniStatIcon">✅</div>
          </div>
          <div className="miniStatValue">{activeUsersCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">حسابات غير نشطة</div>
            <div className="miniStatIcon">⏸️</div>
          </div>
          <div className="miniStatValue">{inactiveUsersCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">مرتبطة بطبيب</div>
            <div className="miniStatIcon">🩺</div>
          </div>
          <div className="miniStatValue">{doctorLinkedCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard usersPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة المستخدمين</div>
            <div className="panelSub">عرض عملي للحسابات مع إجراءات سريعة للمدير.</div>
          </div>
          <div className="paginationBlock">
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber <= 1 || isLoading}
              onClick={() => void loadUsers(pageNumber - 1)}
            >
              السابق
            </button>
            <span className="paginationLabel">
              صفحة {pageNumber} من {totalPages}
            </span>
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber >= totalPages || isLoading}
              onClick={() => void loadUsers(pageNumber + 1)}
            >
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل المستخدمين...</div>
        ) : users.length === 0 ? (
          <div className="emptyState">لا توجد حسابات مطابقة للفلترة الحالية.</div>
        ) : (
          <div className="table usersTable">
            <div className="tableRow tableHead usersTableHead">
              <div>الاسم</div>
              <div>اسم المستخدم</div>
              <div>الدور</div>
              <div>الحالة</div>
              <div>الطبيب المرتبط</div>
              <div>الإجراءات</div>
            </div>
            {users.map((item) => (
              <div className="tableRow usersTableRow" key={item.Id}>
                <div className="cellMain">
                  <div>{item.FullName}</div>
                  <small className="cellMuted">{item.Email}</small>
                </div>
                <div className="cellMuted">{item.UserName}</div>
                <div>
                  <UserRoleBadge roleName={getRoleDisplayName(item.RoleName)} />
                </div>
                <div>
                  <UserStatusBadge isActive={item.IsActive} />
                </div>
                <div className="cellMuted">{item.DoctorId ? doctorNameById.get(item.DoctorId) ?? "طبيب مرتبط" : "غير مرتبط"}</div>
                <div className="actionsCell">
                  <ActionButtonsGroup className="usersActionsGroup">
                    <ActionIconButton action="view" label="عرض سريع" title="عرض سريع" onClick={() => setViewTarget(item)} />
                    <ActionIconLink action="profile" label="التفاصيل" title="فتح صفحة التفاصيل" to={`/users/${item.Id}`} />
                    <ActionIconButton action="edit" label="تعديل" title="تعديل بيانات الحساب" disabled={!isAdminUser} onClick={() => openEditDialog(item)} />
                    <ActionIconButton action="update" label="الحالة" title="تفعيل أو تعطيل الحساب" disabled={!isAdminUser} onClick={() => setStatusTarget(item)} />
                    <ActionIconButton
                      action="edit"
                      label="إعادة تعيين"
                      title="إعادة تعيين كلمة المرور"
                      disabled={!isAdminUser}
                      onClick={() => {
                        setResetPasswordTarget(item);
                        setResetPasswordValues({ NewPassword: "", ConfirmPassword: "" });
                        setResetPasswordErrors({});
                      }}
                    />
                    <ActionIconButton
                      action="cancel"
                      label="إلغاء الجلسات"
                      title="إلغاء جميع الجلسات النشطة"
                      disabled={!isAdminUser}
                      onClick={() => setRevokeSessionsTarget(item)}
                    />
                    <ActionIconButton action="delete" label="حذف" title="حذف الحساب" disabled={!isAdminUser} onClick={() => setDeleteTarget(item)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isFormOpen ? (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج المستخدم">
            <div className="modalHeader">
              <div className="panelTitle">{formMode === "create" ? "إنشاء حساب مستخدم" : "تعديل بيانات المستخدم"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormDialog}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid usersFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock">
                <span>الاسم الكامل</span>
                <input value={formValues.FullName} onChange={(event) => setFormValues((prev) => ({ ...prev, FullName: event.target.value }))} />
                {formErrors.FullName ? <small>{formErrors.FullName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>اسم المستخدم</span>
                <input value={formValues.UserName} onChange={(event) => setFormValues((prev) => ({ ...prev, UserName: event.target.value }))} />
                {formErrors.UserName ? <small>{formErrors.UserName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>البريد الإلكتروني</span>
                <input value={formValues.Email} onChange={(event) => setFormValues((prev) => ({ ...prev, Email: event.target.value }))} />
                {formErrors.Email ? <small>{formErrors.Email}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>رقم الهاتف</span>
                <input value={formValues.PhoneNumber} onChange={(event) => setFormValues((prev) => ({ ...prev, PhoneNumber: event.target.value }))} />
                {formErrors.PhoneNumber ? <small>{formErrors.PhoneNumber}</small> : null}
              </label>

              {formMode === "create" ? (
                <label className="fieldBlock">
                  <span>كلمة المرور</span>
                  <input type="password" value={formValues.Password} onChange={(event) => setFormValues((prev) => ({ ...prev, Password: event.target.value }))} />
                  {formErrors.Password ? <small>{formErrors.Password}</small> : null}
                </label>
              ) : null}

              <label className="fieldBlock">
                <span>الدور</span>
                <select value={formValues.RoleId} onChange={(event) => updateRole(event.target.value)}>
                  <option value="">اختر الدور</option>
                  {roles.map((item) => (
                    <option key={item.Id} value={item.Id}>
                      {getRoleDisplayName(item.Name)}
                    </option>
                  ))}
                </select>
                {formErrors.RoleId ? <small>{formErrors.RoleId}</small> : null}
              </label>

              {resolveIsDoctorRole(formValues.RoleId, roles) ? (
                <label className="fieldBlock fullWidth">
                  <span>الطبيب المرتبط</span>
                  <select value={formValues.DoctorId} onChange={(event) => setFormValues((prev) => ({ ...prev, DoctorId: event.target.value }))}>
                    <option value="">اختر الطبيب</option>
                    {filteredDoctors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.fullName} {item.specialtyName ? `- ${item.specialtyName}` : ""}
                      </option>
                    ))}
                  </select>
                  {formErrors.DoctorId ? <small>{formErrors.DoctorId}</small> : null}
                </label>
              ) : null}

              <label className="fieldBlock fullWidth">
                <span>حالة الحساب</span>
                <select
                  value={formValues.IsActive ? "true" : "false"}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, IsActive: event.target.value === "true" }))}
                >
                  <option value="true">نشط</option>
                  <option value="false">غير نشط</option>
                </select>
              </label>

              <div className="alert alertInfo fullWidth">
                عند اختيار دور طبيب يصبح ربط الطبيب إلزامي، وباقي الأدوار لا تحفظ ارتباط طبيب.
              </div>

              <div className="formActions fullWidth">
                <button className="button buttonSecondary" type="button" onClick={closeFormDialog}>
                  إلغاء
                </button>
                <ActionTextButton
                  action={formMode === "create" ? "save" : "update"}
                  type="submit"
                  label={formMode === "create" ? "إنشاء الحساب" : "حفظ التعديلات"}
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  loadingLabel="جاري الحفظ..."
                />
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {viewTarget ? (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="عرض بيانات الحساب">
            <div className="modalHeader">
              <div className="panelTitle">عرض بيانات الحساب</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div>
                <strong>الاسم:</strong> {viewTarget.FullName}
              </div>
              <div>
                <strong>اسم المستخدم:</strong> {viewTarget.UserName}
              </div>
              <div>
                <strong>البريد الإلكتروني:</strong> {viewTarget.Email}
              </div>
              <div>
                <strong>رقم الهاتف:</strong> {viewTarget.PhoneNumber || "—"}
              </div>
              <div>
                <strong>الدور:</strong> {getRoleDisplayName(viewTarget.RoleName)}
              </div>
              <div>
                <strong>الطبيب المرتبط:</strong> {viewTarget.DoctorId ? doctorNameById.get(viewTarget.DoctorId) ?? "مرتبط" : "غير مرتبط"}
              </div>
              <div>
                <strong>الحالة:</strong> <UserStatusBadge isActive={viewTarget.IsActive} />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {statusTarget ? (
        <UserConfirmDialog
          title={statusTarget.IsActive ? "تعطيل الحساب" : "تفعيل الحساب"}
          message={statusTarget.IsActive ? `سيتم تعطيل حساب ${statusTarget.FullName}.` : `سيتم تفعيل حساب ${statusTarget.FullName}.`}
          action="update"
          confirmLabel={statusTarget.IsActive ? "تأكيد التعطيل" : "تأكيد التفعيل"}
          isSubmitting={isSubmitting}
          loadingLabel="جاري التحديث..."
          onClose={() => setStatusTarget(null)}
          onConfirm={() => void confirmStatusUpdate()}
        />
      ) : null}

      {resetPasswordTarget ? (
        <UserPasswordDialog
          title="إعادة تعيين كلمة المرور"
          subtitle={`المستخدم: ${resetPasswordTarget.FullName}`}
          showCurrentPassword={false}
          currentPassword=""
          newPassword={resetPasswordValues.NewPassword}
          confirmPassword={resetPasswordValues.ConfirmPassword}
          newPasswordError={resetPasswordErrors.NewPassword}
          confirmPasswordError={resetPasswordErrors.ConfirmPassword}
          isSubmitting={isSubmitting}
          submitLabel="تنفيذ إعادة التعيين"
          onClose={() => setResetPasswordTarget(null)}
          onSubmit={submitResetPassword}
          onCurrentPasswordChange={() => undefined}
          onNewPasswordChange={(value) => setResetPasswordValues((prev) => ({ ...prev, NewPassword: value }))}
          onConfirmPasswordChange={(value) => setResetPasswordValues((prev) => ({ ...prev, ConfirmPassword: value }))}
        />
      ) : null}

      {revokeSessionsTarget ? (
        <UserConfirmDialog
          title="إلغاء الجلسات النشطة"
          message={`سيتم إلغاء جميع الجلسات النشطة للمستخدم ${revokeSessionsTarget.FullName}.`}
          action="cancel"
          confirmLabel="تأكيد الإلغاء"
          isSubmitting={isSubmitting}
          loadingLabel="جاري التنفيذ..."
          onClose={() => setRevokeSessionsTarget(null)}
          onConfirm={() => void confirmRevokeSessions()}
        />
      ) : null}

      {deleteTarget ? (
        <UserConfirmDialog
          title="حذف الحساب"
          message={`سيتم حذف حساب ${deleteTarget.FullName}. هذا الإجراء نهائي.`}
          action="delete"
          confirmLabel="تأكيد الحذف"
          isSubmitting={isSubmitting}
          loadingLabel="جاري الحذف..."
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  );
}
