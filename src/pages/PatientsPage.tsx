import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ClipboardList,
  FileText,
  FolderSearch,
  Mars,
  Phone,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  UsersRound,
  Venus,
} from "lucide-react";
import { patientsApi } from "../api/patientsApi";
import AttachmentDraftField from "../components/common/AttachmentDraftField";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";
import type { AttachmentItem } from "../types/attachment";
import type {
  PatientFilterRequest,
  PatientFormErrors,
  PatientFormState,
  PatientResponseDto,
  PatientUpsertDto,
} from "../types/patient";
import {
  calculateAge,
  genderOptions,
  getGenderLabel,
  normalizeDateOnly,
  patientValidationLimits,
  toBackendDateTime,
} from "../types/patient";
import { getEntityAttachments, removeEntityAttachments, setEntityAttachments } from "../utils/attachmentStore";

const pageSize = 10;

const initialForm: PatientFormState = {
  fullName: "",
  phoneNumber: "",
  gender: "",
  dateOfBirth: "",
  address: "",
};

function getTodayDateOnlyLocal(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toForm(patient: PatientResponseDto): PatientFormState {
  return {
    fullName: patient.fullName,
    phoneNumber: patient.phoneNumber,
    gender: String(patient.gender || ""),
    dateOfBirth: normalizeDateOnly(patient.dateOfBirth),
    address: patient.address || "",
  };
}

function toPayload(values: PatientFormState): PatientUpsertDto {
  return {
    fullName: values.fullName.trim(),
    phoneNumber: values.phoneNumber.trim(),
    gender: Number(values.gender),
    dateOfBirth: toBackendDateTime(values.dateOfBirth),
    address: values.address.trim() || "",
  };
}

function validateForm(values: PatientFormState): PatientFormErrors {
  const errors: PatientFormErrors = {};
  const today = getTodayDateOnlyLocal();

  if (!values.fullName.trim()) errors.fullName = "اسم المريض مطلوب.";
  else if (values.fullName.trim().length > patientValidationLimits.fullName)
    errors.fullName = `الحد الأقصى ${patientValidationLimits.fullName} حرف.`;

  if (!values.phoneNumber.trim()) errors.phoneNumber = "رقم الهاتف مطلوب.";
  else if (values.phoneNumber.trim().length > patientValidationLimits.phoneNumber)
    errors.phoneNumber = `الحد الأقصى ${patientValidationLimits.phoneNumber} حرف.`;

  const genderValue = Number(values.gender);
  if (!values.gender.trim()) errors.gender = "اختيار الجنس مطلوب.";
  else if (!genderOptions.some((item) => item.value === genderValue)) errors.gender = "قيمة الجنس غير صالحة.";

  if (!values.dateOfBirth.trim()) errors.dateOfBirth = "تاريخ الميلاد مطلوب.";
  else if (!normalizeDateOnly(values.dateOfBirth)) errors.dateOfBirth = "تاريخ الميلاد غير صحيح.";
  else if (values.dateOfBirth >= today) errors.dateOfBirth = "تاريخ الميلاد يجب أن يكون قبل تاريخ اليوم.";

  if ((values.address ?? "").trim().length > patientValidationLimits.address)
    errors.address = `الحد الأقصى ${patientValidationLimits.address} حرف.`;

  return errors;
}

export default function PatientsPage() {
  const [patients, setPatients] = useState<PatientResponseDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchName, setSearchName] = useState("");
  const [searchPhone, setSearchPhone] = useState("");

  const [viewTarget, setViewTarget] = useState<PatientResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<PatientResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PatientResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<PatientFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<PatientFormErrors>({});
  const [formAttachments, setFormAttachments] = useState<AttachmentItem[]>([]);

  const isFormOpen = formMode !== null;
  const hasActiveFilters = searchName.trim().length > 0 || searchPhone.trim().length > 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const maleCount = useMemo(() => patients.filter((item) => item.gender === 1).length, [patients]);
  const femaleCount = useMemo(() => patients.filter((item) => item.gender === 2).length, [patients]);

  async function loadPatients(targetPage = pageNumber) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const filter: PatientFilterRequest = {
        pageNumber: targetPage,
        pageSize,
        name: searchName.trim() || undefined,
        phone: searchPhone.trim() || undefined,
      };
      const result = await patientsApi.getFilteredPaged(filter);
      setPatients(result.items);
      setTotalCount(result.totalCount);
      setPageNumber(result.pageNumber);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحميل بيانات المرضى.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadPatients(1);
  }, [searchName, searchPhone]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function resetFilters() {
    setSearchName("");
    setSearchPhone("");
  }

  function openCreateModal() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
    setFormAttachments([]);
  }

  function openEditModal(patient: PatientResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(patient);
    setFormValues(toForm(patient));
    setFormErrors({});
    setFormAttachments(getEntityAttachments("patient", patient.id));
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
    setFormAttachments([]);
  }

  async function openViewModal(id: string) {
    try {
      const full = await patientsApi.getById(id);
      setViewTarget(full);
    } catch {
      const fallback = patients.find((item) => item.id === id) ?? null;
      setViewTarget(fallback);
    }
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateForm(formValues);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage("يرجى تصحيح الحقول قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const payload = toPayload(formValues);
      if (editTarget) {
        const updated = await patientsApi.update(editTarget.id, payload);
        const fallbackUpdated: PatientResponseDto = {
          ...editTarget,
          ...payload,
          dateOfBirth: normalizeDateOnly(payload.dateOfBirth),
          address: payload.address ?? "",
        };
        setPatients((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setEntityAttachments("patient", editTarget.id, formAttachments);
        setSuccessMessage("تم تحديث بيانات المريض بنجاح.");
      } else {
        const created = await patientsApi.create(payload);
        const fallbackCreated: PatientResponseDto = {
          id: `temp-${Date.now()}`,
          ...payload,
          dateOfBirth: normalizeDateOnly(payload.dateOfBirth),
          address: payload.address ?? "",
        };
        const inserted = created ?? fallbackCreated;
        setPatients((prev) => [inserted, ...prev]);
        setEntityAttachments("patient", inserted.id, formAttachments);
        setTotalCount((prev) => prev + 1);
        setSuccessMessage("تمت إضافة المريض بنجاح.");
      }
      closeFormModal();
    } catch (error) {
      const message = error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await patientsApi.remove(deleteTarget.id);
      setPatients((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      removeEntityAttachments("patient", deleteTarget.id);
      setTotalCount((prev) => Math.max(0, prev - 1));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف المريض بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف المريض.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page patientsPage pageDataTable pageWide w-full space-y-2 px-0.5 lg:px-1">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
        <div className="relative p-4 lg:p-5">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(14,165,233,0.05),transparent_40%,rgba(20,184,166,0.04))]" />
          <div className="relative grid gap-4 xl:grid-cols-[1.2fr_auto] xl:items-start">
            <div className="space-y-1.5 xl:pr-4">
              <div className="mb-1 h-1.5 w-20 rounded-full bg-gradient-to-l from-cyan-500/70 to-teal-500/60" />
              <div className="flex items-center gap-2.5 text-slate-700">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-200/80 bg-cyan-50 text-cyan-700 shadow-sm">
                  <Users className="h-[18px] w-[18px]" />
                </span>
                <h1 className="text-[30px] font-black tracking-tight text-slate-900">المرضى</h1>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
                إدارة ملفات المرضى وربطها بالمواعيد والزيارات والملاحظات الطبية
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-start gap-2 xl:justify-end">
              <button className="button buttonPrimary !gap-2 !px-3 !py-1.5 text-sm !border-[#1e3a8a]/15 !bg-[#1e40af] !text-white shadow-[0_10px_18px_rgba(30,64,175,0.24)] hover:!bg-[#1d4ed8]" type="button" onClick={openCreateModal}>
                <UserPlus className="h-4 w-4 shrink-0" /> إضافة مريض
              </button>
              <Link className="button buttonSecondary !gap-2 !px-3 !py-1.5 text-sm" to="/reports/patients">
                <FileText className="h-4 w-4 shrink-0" /> تقارير المرضى
              </Link>
              <Link className="button buttonSecondary !gap-2 !px-3 !py-1.5 text-sm" to="/patients/preview">
                <FolderSearch className="h-4 w-4 shrink-0" /> معاينة مرفقات المرضى
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "إجمالي المرضى", value: totalCount, icon: UsersRound, tone: "border-cyan-200/80 bg-cyan-50 text-cyan-700" },
          { label: "النتائج الحالية", value: patients.length, icon: ClipboardList, tone: "border-slate-300 bg-slate-100 text-slate-700" },
          { label: "ذكور", value: maleCount, icon: Mars, tone: "border-sky-200 bg-sky-50 text-sky-700" },
          { label: "إناث", value: femaleCount, icon: Venus, tone: "border-indigo-200 bg-indigo-50 text-indigo-700" },
        ].map((card) => (
          <article key={card.label} className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-[0_6px_12px_rgba(15,23,42,0.05)]">
            <div className="flex items-center gap-2">
              <div className={`grid h-9 w-9 place-items-center rounded-lg border shadow-sm ${card.tone}`}>
                <card.icon className="h-[17px] w-[17px]" />
              </div>
              <p className="text-[13px] font-semibold text-slate-600">{card.label}</p>
            </div>
            <p className="mt-1.5 text-[31px] font-black leading-none text-slate-900">{card.value}</p>
          </article>
        ))}
      </section>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <section className="panelCard patientsPanelCard rounded-2xl border border-slate-300 bg-white shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
        <div className={`mb-2.5 rounded-xl border bg-slate-50/70 p-2.5 ${hasActiveFilters ? "border-cyan-300/60" : "border-slate-200"}`}>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] xl:items-end">
            <label className="w-full">
              <span className="mb-1 block text-xs font-semibold text-slate-500">بحث بالاسم</span>
              <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5">
                <Search className="h-[15px] w-[15px] shrink-0 text-slate-500" />
                <input className="textInput min-w-0" placeholder="ابحث باسم المريض..." value={searchName} onChange={(event) => setSearchName(event.target.value)} />
              </div>
            </label>
            <label className="w-full">
              <span className="mb-1 block text-xs font-semibold text-slate-500">بحث بالهاتف</span>
              <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5">
                <Phone className="h-[15px] w-[15px] shrink-0 text-slate-500" />
                <input className="textInput min-w-0" placeholder="ابحث برقم الهاتف..." value={searchPhone} onChange={(event) => setSearchPhone(event.target.value)} />
              </div>
            </label>
            <button className="button buttonSecondary h-9 !gap-2 !px-3 text-sm xl:self-end" type="button" onClick={() => void loadPatients(1)} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 shrink-0 ${isLoading ? "animate-spin" : ""}`} /> {isLoading ? "جاري التحديث..." : "تحديث"}
            </button>
            {hasActiveFilters ? (
              <button className="button buttonSecondary h-9 !px-3 text-sm xl:self-end" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            ) : null}
          </div>
        </div>
        <div className="panelHeader border-b border-slate-200 pb-2.5">
          <div>
            <div className="panelTitle text-lg font-extrabold text-slate-900">قائمة المرضى</div>
            <div className="panelSub text-sm text-slate-600">حقول العقد المدعومة: الاسم، الهاتف، الجنس، تاريخ الميلاد، العنوان</div>
          </div>
          <div className="paginationBlock flex items-center gap-2">
            <button className="button buttonSecondary !px-3 !py-1.5 text-sm" type="button" disabled={pageNumber <= 1 || isLoading} onClick={() => void loadPatients(pageNumber - 1)}>السابق</button>
            <span className="paginationLabel text-sm font-semibold text-slate-700">صفحة {pageNumber} من {totalPages}</span>
            <button className="button buttonSecondary !px-3 !py-1.5 text-sm" type="button" disabled={pageNumber >= totalPages || isLoading} onClick={() => void loadPatients(pageNumber + 1)}>التالي</button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات المرضى...</div>
        ) : patients.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد بيانات مرضى مطابقة للبحث الحالي</div>
            <div className="emptyStateSub">جرّب تغيير شروط البحث أو أضف مريضًا جديدًا.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>إضافة مريض</button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>إعادة ضبط البحث</button>
            </div>
          </div>
        ) : (
          <div className="table patientsTable overflow-x-auto border-slate-300 bg-white p-1 shadow-[0_8px_16px_rgba(15,23,42,0.05)]">
            <div className="tableRow tableHead patientsTableHead">
              <div>??? ??????</div><div>??????</div><div>?????</div><div>????? ???????</div><div>?????</div><div>???????</div><div>?????????</div>
            </div>
            {patients.map((item) => (
              <div className="tableRow patientsTableRow min-h-[54px] border-slate-300/85 py-1.5 text-[15px] hover:border-cyan-200/70 hover:bg-slate-50" key={item.id}>
                <div className="cellMain text-[15px] font-extrabold text-slate-900">{item.fullName}</div>
                <div className="cellMuted text-[15px] font-bold text-slate-800">{item.phoneNumber}</div>
                <div className="cellMuted text-[15px] font-semibold text-slate-800">{getGenderLabel(item.gender)}</div>
                <div className="cellMuted dateCell text-[15px] font-semibold text-slate-800">{normalizeDateOnly(item.dateOfBirth)}</div>
                <div className="cellMuted text-[15px] font-semibold text-slate-800">{calculateAge(item.dateOfBirth) ?? "�"}</div>
                <div className="cellMuted patientAddress text-[15px] font-medium text-slate-700">{item.address || "�"}</div>
                <div className="actionsCell"><ActionButtonsGroup><ActionIconButton action="view" label="???" onClick={() => void openViewModal(item.id)} /><ActionIconLink action="profile" label="????????" to={`/patients/${item.id}`} /><ActionIconLink action="history" label="????????" to={`/patients/${item.id}/visits`} /><ActionIconButton action="edit" label="?????" onClick={() => openEditModal(item)} /><ActionIconButton action="delete" label="???" onClick={() => setDeleteTarget(item)} /></ActionButtonsGroup></div>
              </div>
            ))}
          </div>
        )}
      </section>

      {isFormOpen && (
        <div className="modalBackdrop"><div className="modalCard" role="dialog" aria-modal="true" aria-label="????? ??????"><div className="modalHeader"><div className="panelTitle">{editTarget ? "????? ?????? ??????" : "????? ???? ????"}</div><button className="button buttonSecondary" type="button" onClick={closeFormModal}>?????</button></div><form className="clinicFormGrid patientFormGrid" onSubmit={submitForm}><label className="fieldBlock"><span>??? ??????</span><input value={formValues.fullName} onChange={(event) => setFormValues((prev) => ({ ...prev, fullName: event.target.value }))} />{formErrors.fullName ? <small>{formErrors.fullName}</small> : null}</label><label className="fieldBlock"><span>??? ??????</span><input value={formValues.phoneNumber} onChange={(event) => setFormValues((prev) => ({ ...prev, phoneNumber: event.target.value }))} />{formErrors.phoneNumber ? <small>{formErrors.phoneNumber}</small> : null}</label><label className="fieldBlock"><span>?????</span><select value={formValues.gender} onChange={(event) => setFormValues((prev) => ({ ...prev, gender: event.target.value }))}><option value="">???? ?????</option>{genderOptions.map((option) => (<option key={option.value} value={option.value}>{option.label}</option>))}</select>{formErrors.gender ? <small>{formErrors.gender}</small> : null}</label><label className="fieldBlock"><span>????? ???????</span><input type="date" value={formValues.dateOfBirth} onChange={(event) => setFormValues((prev) => ({ ...prev, dateOfBirth: event.target.value }))} />{formErrors.dateOfBirth ? <small>{formErrors.dateOfBirth}</small> : null}</label><label className="fieldBlock fullWidth"><span>???????</span><textarea rows={3} value={formValues.address} onChange={(event) => setFormValues((prev) => ({ ...prev, address: event.target.value }))} />{formErrors.address ? <small>{formErrors.address}</small> : null}</label><AttachmentDraftField title="?????? ??????" subtitle="??? ????? ????? ?????? ????? ??????? (????? ?????? ??????)." items={formAttachments} onChange={setFormAttachments} /><div className="alert alertInfo fullWidth">????? ??????? ?????? ?????? ??? ???? ????? ?? ????? ?????.</div><div className="formActions fullWidth"><button className="button buttonSecondary" type="button" onClick={closeFormModal}>?????</button><ActionTextButton action={editTarget ? "update" : "save"} type="submit" disabled={isSubmitting} loading={isSubmitting} loadingLabel="???? ?????..." label={editTarget ? "??? ?????????" : "????? ??????"} /></div></form></div></div>
      )}
      {viewTarget && (
        <div className="modalBackdrop"><div className="modalCard" role="dialog" aria-modal="true" aria-label="?????? ??????"><div className="modalHeader"><div className="panelTitle">?????? ??????</div><button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>?????</button></div><div className="detailsList"><div><strong>?????:</strong> {viewTarget.fullName}</div><div><strong>??? ??????:</strong> {viewTarget.phoneNumber}</div><div><strong>?????:</strong> {getGenderLabel(viewTarget.gender)}</div><div><strong>????? ???????:</strong> <span className="dateCell">{normalizeDateOnly(viewTarget.dateOfBirth)}</span></div><div><strong>?????:</strong> {calculateAge(viewTarget.dateOfBirth) ?? "�"}</div><div><strong>???????:</strong> {viewTarget.address || "�"}</div></div></div></div>
      )}
      {deleteTarget && (
        <div className="modalBackdrop"><div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="????? ??? ??????"><div className="modalHeader"><div className="panelTitle">????? ??? ??????</div></div><p className="pageHeaderSub">?? ???? ??? ?????? <strong>{deleteTarget.fullName}</strong>?</p><div className="formActions"><button className="button buttonSecondary" type="button" onClick={() => setDeleteTarget(null)}>?????</button><ActionTextButton action="delete" onClick={() => void confirmDelete()} disabled={isSubmitting} loading={isSubmitting} loadingLabel="???? ?????..." label="????? ?????" /></div></div></div>
      )}
    </div>
  );
}
