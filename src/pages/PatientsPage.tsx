import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  else if (!genderOptions.some((item) => item.value === genderValue)) errors.gender = "قيمة الجنس غير صحيحة.";

  if (!values.dateOfBirth.trim()) errors.dateOfBirth = "تاريخ الولادة مطلوب.";
  else if (!normalizeDateOnly(values.dateOfBirth)) errors.dateOfBirth = "تاريخ الولادة غير صالح.";
  else if (values.dateOfBirth >= today) errors.dateOfBirth = "تاريخ الولادة يجب أن يكون قبل اليوم الحالي.";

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
      setErrorMessage("تحقق من الحقول المطلوبة قبل الحفظ.");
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
      const message = error instanceof Error ? error.message : "فشل تنفيذ العملية.";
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
    <div className="page patientsPage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">المرضى</div>
          <div className="pageHeaderSub">
            إدارة بيانات المرضى الأساسية مع جاهزية مستقبلية لربط سجل الزيارات والملاحظات الطبية.
          </div>
        </div>
        <div className="pageHeaderActions">
          <Link className="button buttonSecondary" to="/patients/preview">
            معاينة مرفقات المريض
          </Link>
          <Link className="button buttonSecondary" to="/reports/patients">
            تقارير المرضى
          </Link>
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة مريض
          </button>
        </div>
      </div>

      <div className={`toolbarCard ${hasActiveFilters ? "toolbarCardActive" : ""}`} aria-label="بحث وتصفية المرضى">
        <div className="field" role="search">
          <div className="fieldIcon">🔎</div>
          <input
            className="textInput"
            placeholder="ابحث باسم المريض..."
            value={searchName}
            onChange={(event) => setSearchName(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon">📞</div>
          <input
            className="textInput"
            placeholder="ابحث برقم الهاتف..."
            value={searchPhone}
            onChange={(event) => setSearchPhone(event.target.value)}
          />
        </div>

        <button className="button buttonSecondary" type="button" onClick={() => void loadPatients(1)} disabled={isLoading}>
          {isLoading ? "جاري التحديث..." : "تحديث"}
        </button>

        {hasActiveFilters ? (
          <button className="button buttonSecondary" type="button" onClick={resetFilters}>
            إعادة ضبط الفلاتر
          </button>
        ) : null}
      </div>

      <div className="summaryRow" aria-label="ملخص المرضى">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي المرضى</div>
            <div className="miniStatIcon">🧑‍⚕️</div>
          </div>
          <div className="miniStatValue">{totalCount}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">النتائج الحالية</div>
            <div className="miniStatIcon">📋</div>
          </div>
          <div className="miniStatValue">{patients.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">ذكور</div>
            <div className="miniStatIcon">♂</div>
          </div>
          <div className="miniStatValue">{maleCount}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إناث</div>
            <div className="miniStatIcon">♀</div>
          </div>
          <div className="miniStatValue">{femaleCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard patientsPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة المرضى</div>
            <div className="panelSub">حقول العقد المدعومة: الاسم، الهاتف، الجنس، تاريخ الميلاد، العنوان.</div>
          </div>
          <div className="paginationBlock">
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber <= 1 || isLoading}
              onClick={() => void loadPatients(pageNumber - 1)}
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
              onClick={() => void loadPatients(pageNumber + 1)}
            >
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات المرضى...</div>
        ) : patients.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا يوجد مرضى مطابقون للفلاتر الحالية.</div>
            <div className="emptyStateSub">ابدأ بإضافة مريض جديد أو قم بإعادة ضبط الفلاتر.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة مريض
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table patientsTable">
            <div className="tableRow tableHead patientsTableHead">
              <div>اسم المريض</div>
              <div>الهاتف</div>
              <div>الجنس</div>
              <div>تاريخ الولادة</div>
              <div>العمر</div>
              <div>العنوان</div>
              <div>الإجراءات</div>
            </div>
            {patients.map((item) => (
              <div className="tableRow patientsTableRow" key={item.id}>
                <div className="cellMain">{item.fullName}</div>
                <div className="cellMuted">{item.phoneNumber}</div>
                <div className="cellMuted">{getGenderLabel(item.gender)}</div>
                <div className="cellMuted dateCell">{normalizeDateOnly(item.dateOfBirth)}</div>
                <div className="cellMuted">{calculateAge(item.dateOfBirth) ?? "—"}</div>
                <div className="cellMuted patientAddress">{item.address || "—"}</div>
                <div className="actionsCell">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(item.id)} />
                    <ActionIconLink action="profile" label="التفاصيل" to={`/patients/${item.id}`} />
                    <ActionIconLink action="history" label="الزيارات" to={`/patients/${item.id}/visits`} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(item)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(item)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج المريض">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل بيانات المريض" : "إضافة مريض جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid patientFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock">
                <span>اسم المريض</span>
                <input
                  value={formValues.fullName}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, fullName: event.target.value }))}
                />
                {formErrors.fullName ? <small>{formErrors.fullName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>رقم الهاتف</span>
                <input
                  value={formValues.phoneNumber}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, phoneNumber: event.target.value }))}
                />
                {formErrors.phoneNumber ? <small>{formErrors.phoneNumber}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>الجنس</span>
                <select
                  value={formValues.gender}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, gender: event.target.value }))}
                >
                  <option value="">اختر الجنس</option>
                  {genderOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {formErrors.gender ? <small>{formErrors.gender}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>تاريخ الولادة</span>
                <input
                  type="date"
                  value={formValues.dateOfBirth}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, dateOfBirth: event.target.value }))}
                />
                {formErrors.dateOfBirth ? <small>{formErrors.dateOfBirth}</small> : null}
              </label>

              <label className="fieldBlock fullWidth">
                <span>العنوان</span>
                <textarea
                  rows={3}
                  value={formValues.address}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, address: event.target.value }))}
                />
                {formErrors.address ? <small>{formErrors.address}</small> : null}
              </label>

              <AttachmentDraftField
                title="مرفقات المريض"
                subtitle="أضف ملفات أولية للمريض أثناء التسجيل (واجهة أمامية حالياً)."
                items={formAttachments}
                onChange={setFormAttachments}
              />

              <div className="alert alertInfo fullWidth">
                تاريخ الولادة يُعالج كتاريخ فقط بدون توقيت أو منطقة زمنية.
              </div>

              <div className="formActions fullWidth">
                <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                  إلغاء
                </button>
                <ActionTextButton
                  action={editTarget ? "update" : "save"}
                  type="submit"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  loadingLabel="جاري الحفظ..."
                  label={editTarget ? "حفظ التعديلات" : "إنشاء المريض"}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewTarget && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل المريض">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل المريض</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div>
                <strong>الاسم:</strong> {viewTarget.fullName}
              </div>
              <div>
                <strong>رقم الهاتف:</strong> {viewTarget.phoneNumber}
              </div>
              <div>
                <strong>الجنس:</strong> {getGenderLabel(viewTarget.gender)}
              </div>
              <div>
                <strong>تاريخ الولادة:</strong> <span className="dateCell">{normalizeDateOnly(viewTarget.dateOfBirth)}</span>
              </div>
              <div>
                <strong>العمر:</strong> {calculateAge(viewTarget.dateOfBirth) ?? "—"}
              </div>
              <div>
                <strong>العنوان:</strong> {viewTarget.address || "—"}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف المريض">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف المريض</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف المريض <strong>{deleteTarget.fullName}</strong>؟
            </p>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setDeleteTarget(null)}>
                إلغاء
              </button>
              <ActionTextButton
                action="delete"
                onClick={() => void confirmDelete()}
                disabled={isSubmitting}
                loading={isSubmitting}
                loadingLabel="جاري الحذف..."
                label="تأكيد الحذف"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
