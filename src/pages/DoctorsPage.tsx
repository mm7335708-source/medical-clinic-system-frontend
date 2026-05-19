import { type FormEvent, useEffect, useMemo, useState } from "react";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { specialtiesApi } from "../api/specialtiesApi";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";
import type { ClinicResponseDto } from "../types/clinic";
import type { SpecialtyResponseDto } from "../types/specialty";
import type {
  DoctorFilterRequest,
  DoctorFormErrors,
  DoctorFormState,
  DoctorResponseDto,
  DoctorUpsertDto,
} from "../types/doctor";
import { doctorValidationLimits } from "../types/doctor";

const pageSize = 10;

const initialForm: DoctorFormState = {
  fullName: "",
  phoneNumber: "",
  experienceYears: 0,
  clinicId: "",
  specialtyId: "",
};

type OptionItem = {
  id: string;
  name: string;
};

function toPayload(values: DoctorFormState): DoctorUpsertDto {
  return {
    fullName: values.fullName.trim(),
    phoneNumber: values.phoneNumber.trim(),
    experienceYears: values.experienceYears,
    clinicId: values.clinicId.trim(),
    specialtyId: values.specialtyId.trim(),
  };
}

function toForm(doctor: DoctorResponseDto): DoctorFormState {
  return {
    fullName: doctor.fullName,
    phoneNumber: doctor.phoneNumber,
    experienceYears: doctor.experienceYears,
    clinicId: doctor.clinicId,
    specialtyId: doctor.specialtyId,
  };
}

function validateDoctor(values: DoctorFormState): DoctorFormErrors {
  const errors: DoctorFormErrors = {};

  if (!values.fullName.trim()) errors.fullName = "اسم الدكتور مطلوب.";
  else if (values.fullName.trim().length > doctorValidationLimits.fullName)
    errors.fullName = `الحد الأقصى ${doctorValidationLimits.fullName} حرف.`;

  if (!values.phoneNumber.trim()) errors.phoneNumber = "رقم الهاتف مطلوب.";
  else if (values.phoneNumber.trim().length > doctorValidationLimits.phoneNumber)
    errors.phoneNumber = `الحد الأقصى ${doctorValidationLimits.phoneNumber} حرف.`;

  if (!Number.isFinite(values.experienceYears) || values.experienceYears < 0)
    errors.experienceYears = "سنوات الخبرة يجب أن تكون صفر أو أكثر.";

  if (!values.clinicId.trim()) errors.clinicId = "اختيار العيادة مطلوب.";
  if (!values.specialtyId.trim()) errors.specialtyId = "اختيار الاختصاص مطلوب.";

  return errors;
}

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [clinics, setClinics] = useState<ClinicResponseDto[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyResponseDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchName, setSearchName] = useState("");
  const [clinicFilter, setClinicFilter] = useState("all");
  const [specialtyFilter, setSpecialtyFilter] = useState("all");

  const [viewDoctor, setViewDoctor] = useState<DoctorResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<DoctorResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DoctorResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<DoctorFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<DoctorFormErrors>({});

  const isFormOpen = formMode !== null;
  const hasActiveFilters =
    searchName.trim().length > 0 || clinicFilter !== "all" || specialtyFilter !== "all";

  const clinicOptions = useMemo<OptionItem[]>(
    () =>
      clinics.map((clinic) => ({
        id: clinic.id,
        name: clinic.clinicName,
      })),
    [clinics],
  );

  const specialtyOptions = useMemo<OptionItem[]>(() => {
    const map = new Map<string, string>();
    for (const specialty of specialties) {
      map.set(specialty.id, specialty.name);
    }
    for (const doctor of doctors) {
      if (doctor.specialtyId) {
        map.set(doctor.specialtyId, doctor.specialtyName || `اختصاص ${doctor.specialtyId}`);
      }
    }
    if (editTarget?.specialtyId && !map.has(editTarget.specialtyId)) {
      map.set(editTarget.specialtyId, editTarget.specialtyName || `اختصاص ${editTarget.specialtyId}`);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [doctors, editTarget, specialties]);

  const linkedClinicCount = useMemo(
    () => new Set(doctors.map((doctor) => doctor.clinicId).filter(Boolean)).size,
    [doctors],
  );

  const linkedSpecialtyCount = useMemo(
    () => new Set(doctors.map((doctor) => doctor.specialtyId).filter(Boolean)).size,
    [doctors],
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  async function loadClinics() {
    try {
      const result = await clinicsApi.getAll();
      setClinics(result);
    } catch {
      setClinics([]);
    }
  }

  async function loadSpecialties() {
    try {
      const result = await specialtiesApi.getAll();
      setSpecialties(result);
    } catch {
      setSpecialties([]);
    }
  }

  async function loadDoctors(targetPage = pageNumber) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const filter: DoctorFilterRequest = {
        pageNumber: targetPage,
        pageSize,
        name: searchName.trim() || undefined,
        clinicId: clinicFilter === "all" ? undefined : clinicFilter,
        specialtyId: specialtyFilter === "all" ? undefined : specialtyFilter,
      };
      const result = await doctorsApi.getFilteredPaged(filter);
      setDoctors(result.items);
      setTotalCount(result.totalCount);
      setPageNumber(result.pageNumber);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحميل بيانات الأطباء.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadClinics();
    void loadSpecialties();
  }, []);

  useEffect(() => {
    void loadDoctors(1);
  }, [searchName, clinicFilter, specialtyFilter]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function resetFilters() {
    setSearchName("");
    setClinicFilter("all");
    setSpecialtyFilter("all");
  }

  function openCreateModal() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
  }

  function openEditModal(doctor: DoctorResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(doctor);
    setFormValues(toForm(doctor));
    setFormErrors({});
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
  }

  async function openViewModal(doctorId: string) {
    try {
      const full = await doctorsApi.getById(doctorId);
      setViewDoctor(full);
    } catch {
      const fallback = doctors.find((item) => item.id === doctorId) ?? null;
      setViewDoctor(fallback);
    }
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    const errors = validateDoctor(formValues);
    if (clinicOptions.length === 0 && !errors.clinicId) {
      errors.clinicId = "Ø§Ø®ØªÙŠØ§Ø± Ø§Ù„Ø¹ÙŠØ§Ø¯Ø© Ù…Ø·Ù„ÙˆØ¨.";
    }
    if (specialtyOptions.length === 0 && !errors.specialtyId) {
      errors.specialtyId = "Ø§Ø®ØªÙŠØ§Ø± Ø§Ù„Ø§Ø®ØªØµØ§Øµ Ù…Ø·Ù„ÙˆØ¨.";
    }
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
        const updated = await doctorsApi.update(editTarget.id, payload);
        const fallbackUpdated: DoctorResponseDto = {
          ...editTarget,
          ...payload,
          clinicName: clinicOptions.find((item) => item.id === payload.clinicId)?.name ?? editTarget.clinicName,
          specialtyName:
            specialtyOptions.find((item) => item.id === payload.specialtyId)?.name ?? editTarget.specialtyName,
        };
        setDoctors((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setSuccessMessage("تم تحديث بيانات الدكتور بنجاح.");
      } else {
        const created = await doctorsApi.create(payload);
        const fallbackCreated: DoctorResponseDto = {
          id: `temp-${Date.now()}`,
          ...payload,
          clinicName: clinicOptions.find((item) => item.id === payload.clinicId)?.name ?? "",
          specialtyName: specialtyOptions.find((item) => item.id === payload.specialtyId)?.name ?? "",
        };
        setDoctors((prev) => [created ?? fallbackCreated, ...prev]);
        setTotalCount((prev) => prev + 1);
        setSuccessMessage("تمت إضافة الدكتور بنجاح.");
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
    if (!deleteTarget) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await doctorsApi.remove(deleteTarget.id);
      setDoctors((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف الدكتور بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الدكتور.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">الأطباء</div>
          <div className="pageHeaderSub">
            إدارة بيانات الأطباء وفق العقد الحالي مع جاهزية للتوسعة لاحقًا نحو الجداول والمواعيد والزيارات.
          </div>
        </div>
        <div className="pageHeaderActions">
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة دكتور
          </button>
        </div>
      </div>

      <div className={`toolbarCard ${hasActiveFilters ? "toolbarCardActive" : ""}`} aria-label="بحث وتصفية الأطباء">
        <div className="field" role="search">
          <div className="fieldIcon">🔎</div>
          <input
            className="textInput"
            placeholder="ابحث باسم الدكتور..."
            value={searchName}
            onChange={(event) => setSearchName(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon">🏥</div>
          <select className="selectInput" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)}>
            <option value="all">كل العيادات</option>
            {clinicOptions.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="fieldIcon">🩺</div>
          <select
            className="selectInput"
            value={specialtyFilter}
            onChange={(event) => setSpecialtyFilter(event.target.value)}
          >
            <option value="all">كل الاختصاصات</option>
            {specialtyOptions.map((specialty) => (
              <option key={specialty.id} value={specialty.id}>
                {specialty.name}
              </option>
            ))}
          </select>
        </div>

        <button className="button buttonSecondary" type="button" onClick={() => void loadDoctors(1)}>
          تحديث
        </button>

        {hasActiveFilters ? (
          <button className="button buttonSecondary" type="button" onClick={resetFilters}>
            إعادة ضبط الفلاتر
          </button>
        ) : null}
      </div>

      <div className="summaryRow" aria-label="ملخص الأطباء">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي الأطباء</div>
            <div className="miniStatIcon">👨‍⚕️</div>
          </div>
          <div className="miniStatValue">{totalCount}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">النتائج الحالية</div>
            <div className="miniStatIcon">📋</div>
          </div>
          <div className="miniStatValue">{doctors.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">عدد العيادات</div>
            <div className="miniStatIcon">🏥</div>
          </div>
          <div className="miniStatValue">{linkedClinicCount}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">عدد الاختصاصات</div>
            <div className="miniStatIcon">🩺</div>
          </div>
          <div className="miniStatValue">{linkedSpecialtyCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard doctorsPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة الأطباء</div>
            <div className="panelSub">الحقول المرتبطة: الاسم، الهاتف، الخبرة، العيادة، الاختصاص.</div>
          </div>
          <div className="paginationBlock">
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => void loadDoctors(pageNumber - 1)}
            >
              السابق
            </button>
            <span className="paginationLabel">
              صفحة {pageNumber} من {totalPages}
            </span>
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => void loadDoctors(pageNumber + 1)}
            >
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات الأطباء...</div>
        ) : doctors.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا يوجد أطباء مطابقون للفلاتر الحالية.</div>
            <div className="emptyStateSub">جرّب توسيع الفلاتر أو أضف طبيبًا جديدًا.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة دكتور
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table doctorsTable">
            <div className="tableRow tableHead doctorsTableHead">
              <div>اسم الدكتور</div>
              <div>رقم الهاتف</div>
              <div>سنوات الخبرة</div>
              <div>العيادة</div>
              <div>الاختصاص</div>
              <div>الإجراءات</div>
            </div>
            {doctors.map((doctor) => (
              <div className="tableRow doctorsTableRow" key={doctor.id}>
                <div className="cellMain">{doctor.fullName}</div>
                <div className="cellMuted">{doctor.phoneNumber}</div>
                <div className="cellMuted">{doctor.experienceYears}</div>
                <div className="cellMuted">{doctor.clinicName || doctor.clinicId}</div>
                <div className="cellMuted">{doctor.specialtyName || doctor.specialtyId}</div>
                <div className="actionsCell">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(doctor.id)} />
                    <ActionIconLink action="profile" label="التفاصيل" to={`/doctors/${doctor.id}`} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(doctor)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(doctor)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل بيانات الدكتور" : "إضافة دكتور جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid doctorFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock">
                <span>اسم الدكتور</span>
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

              <label className="fieldBlock fullWidth">
                <span>سنوات الخبرة</span>
                <input
                  type="number"
                  min={0}
                  value={formValues.experienceYears}
                  onChange={(event) =>
                    setFormValues((prev) => ({ ...prev, experienceYears: Number(event.target.value) }))
                  }
                />
                {formErrors.experienceYears ? <small>{formErrors.experienceYears}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>العيادة</span>
                <select
                  value={formValues.clinicId}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, clinicId: event.target.value }))}
                >
                  <option value="">{clinicOptions.length > 0 ? "اختر العيادة" : "لا توجد عيادات متاحة"}</option>
                  {clinicOptions.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </option>
                  ))}
                </select>
                {formErrors.clinicId ? <small>{formErrors.clinicId}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>الاختصاص</span>
                <select
                  value={formValues.specialtyId}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, specialtyId: event.target.value }))}
                >
                  <option value="">اختر الاختصاص</option>
                  {specialtyOptions.map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </option>
                  ))}
                </select>
                {formErrors.specialtyId ? <small>{formErrors.specialtyId}</small> : null}
              </label>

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
                  label={editTarget ? "حفظ التعديلات" : "إنشاء الدكتور"}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewDoctor && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل الدكتور">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل الدكتور</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewDoctor(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div>
                <strong>اسم الدكتور:</strong> {viewDoctor.fullName}
              </div>
              <div>
                <strong>رقم الهاتف:</strong> {viewDoctor.phoneNumber}
              </div>
              <div>
                <strong>سنوات الخبرة:</strong> {viewDoctor.experienceYears}
              </div>
              <div>
                <strong>العيادة:</strong> {viewDoctor.clinicName || viewDoctor.clinicId}
              </div>
              <div>
                <strong>الاختصاص:</strong> {viewDoctor.specialtyName || viewDoctor.specialtyId}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف الدكتور">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف الدكتور</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف الدكتور <strong>{deleteTarget.fullName}</strong>؟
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




