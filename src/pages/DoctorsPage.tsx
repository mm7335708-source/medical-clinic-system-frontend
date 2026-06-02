import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Building2, ClipboardList, GraduationCap, Hospital, RefreshCw, Search, Stethoscope, UserPlus, UsersRound } from "lucide-react";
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
  const hasActiveFilters = searchName.trim().length > 0 || clinicFilter !== "all" || specialtyFilter !== "all";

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

  const linkedClinicCount = useMemo(() => new Set(doctors.map((doctor) => doctor.clinicId).filter(Boolean)).size, [doctors]);

  const linkedSpecialtyCount = useMemo(() => new Set(doctors.map((doctor) => doctor.specialtyId).filter(Boolean)).size, [doctors]);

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
      errors.clinicId = "اختيار العيادة مطلوب.";
    }
    if (specialtyOptions.length === 0 && !errors.specialtyId) {
      errors.specialtyId = "اختيار الاختصاص مطلوب.";
    }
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
        const updated = await doctorsApi.update(editTarget.id, payload);
        const fallbackUpdated: DoctorResponseDto = {
          ...editTarget,
          ...payload,
          clinicName: clinicOptions.find((item) => item.id === payload.clinicId)?.name ?? editTarget.clinicName,
          specialtyName: specialtyOptions.find((item) => item.id === payload.specialtyId)?.name ?? editTarget.specialtyName,
        };
        setDoctors((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setSuccessMessage("تم تحديث بيانات الطبيب بنجاح.");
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
        setSuccessMessage("تمت إضافة الطبيب بنجاح.");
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
    if (!deleteTarget) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await doctorsApi.remove(deleteTarget.id);
      setDoctors((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف الطبيب بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الطبيب.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page doctorsPage pageDataTable pageWide w-full space-y-1.5 px-0.5 lg:px-1">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
        <div className="relative p-4 lg:p-4.5">
          <div className="relative grid gap-3 rounded-xl border border-slate-200/90 bg-slate-50/55 p-3 xl:grid-cols-[1fr_auto] xl:items-center">
            <div className="space-y-1.5 xl:pr-4">
              <div className="mb-1 h-1.5 w-20 rounded-full bg-slate-300" />
              <div className="flex items-center gap-2.5 text-slate-700">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-200/80 bg-cyan-50 text-cyan-700 shadow-sm">
                  <Stethoscope className="h-5 w-5" />
                </span>
                <h1 className="text-[30px] font-black tracking-tight text-slate-900">الأطباء</h1>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-600">إدارة بيانات الأطباء وربطهم بالعيادات والاختصاصات وجداول الدوام</p>
            </div>
            <div className="flex flex-wrap items-center justify-start gap-2 xl:justify-end">
              <button className="button buttonPrimary !gap-2 !px-3.5 !py-2 text-sm !border-[#1e3a8a]/15 !bg-[#1e40af] !text-white shadow-[0_10px_18px_rgba(30,64,175,0.24)] hover:!bg-[#1d4ed8]" type="button" onClick={openCreateModal}>
                <UserPlus className="h-4 w-4" /> إضافة طبيب
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="ملخص الأطباء">
        {[
          { label: "إجمالي الأطباء", value: totalCount, icon: UsersRound, tone: "border-cyan-200/80 bg-cyan-50 text-cyan-700", accent: "border-t-cyan-400", hint: "ضمن نطاق العيادة الحالية" },
          { label: "النتائج الحالية", value: doctors.length, icon: ClipboardList, tone: "border-slate-300 bg-slate-100 text-slate-700", accent: "border-t-slate-400", hint: "حسب نتائج البحث الحالية" },
          { label: "عدد العيادات", value: linkedClinicCount, icon: Hospital, tone: "border-emerald-200 bg-emerald-50 text-emerald-700", accent: "border-t-emerald-400", hint: "عيادات مرتبطة" },
          { label: "عدد الاختصاصات", value: linkedSpecialtyCount, icon: GraduationCap, tone: "border-indigo-200 bg-indigo-50 text-indigo-700", accent: "border-t-indigo-400", hint: "اختصاصات مفعّلة" },
        ].map((card) => (
          <article key={card.label} className={`rounded-2xl border border-slate-200 border-t-[3px] bg-white px-3 py-3 shadow-[0_8px_18px_rgba(15,23,42,0.06)] ${card.accent}`}>
            <div className="flex min-h-[96px] flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold leading-tight text-slate-700">{card.label}</p>
                <div className={`grid h-[33px] w-[33px] place-items-center rounded-lg border shadow-sm ${card.tone}`}>
                  <card.icon className="h-[15px] w-[15px]" />
                </div>
              </div>
              <p className="mt-1 text-[31px] font-extrabold leading-none tracking-tight text-slate-900">{card.value}</p>
              <p className="text-[11px] font-normal leading-tight text-slate-500">{card.hint}</p>
            </div>
          </article>
        ))}
      </section>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <section className="panelCard doctorsPanelCard rounded-2xl border border-slate-300 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.09)]">
        <div className={`mb-2.5 rounded-xl border bg-slate-50/70 p-2.5 ${hasActiveFilters ? "border-cyan-300/60" : "border-slate-200"}`}>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] xl:items-end">
            <label className="w-full">
              <span className="mb-1 block text-xs font-semibold text-slate-500">بحث باسم الطبيب</span>
              <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 shadow-sm transition-colors hover:border-slate-400 focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-100">
                <Search className="h-[15px] w-[15px] shrink-0 text-slate-500" />
                <input className="textInput min-w-0 !text-slate-800 placeholder:!text-slate-500" placeholder="ابحث باسم الدكتور..." value={searchName} onChange={(event) => setSearchName(event.target.value)} />
              </div>
            </label>

            <label className="w-full">
              <span className="mb-1 block text-xs font-semibold text-slate-500">فلتر العيادة</span>
              <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 shadow-sm transition-colors hover:border-slate-400 focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-100">
                <Building2 className="h-[15px] w-[15px] shrink-0 text-slate-500" />
                <select className="selectInput min-w-0 !text-slate-800" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)}>
                  <option value="all">كل العيادات</option>
                  {clinicOptions.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="w-full">
              <span className="mb-1 block text-xs font-semibold text-slate-500">فلتر الاختصاص</span>
              <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 shadow-sm transition-colors hover:border-slate-400 focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-100">
                <GraduationCap className="h-[15px] w-[15px] shrink-0 text-slate-500" />
                <select className="selectInput min-w-0 !text-slate-800" value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value)}>
                  <option value="all">كل الاختصاصات</option>
                  {specialtyOptions.map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <button className="button buttonSecondary h-9 !gap-2 !px-3 text-sm xl:self-end" type="button" onClick={() => void loadDoctors(1)} disabled={isLoading}>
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
            <div className="panelTitle text-lg font-extrabold text-slate-900">قائمة الأطباء</div>
            <div className="panelSub text-sm text-slate-600">الحقول المرتبطة: الاسم، الهاتف، الخبرة، العيادة، الاختصاص</div>
          </div>
          <div className="paginationBlock flex items-center gap-2">
            <button className="button buttonSecondary !px-3 !py-1.5 text-sm" type="button" disabled={pageNumber <= 1} onClick={() => void loadDoctors(pageNumber - 1)}>
              السابق
            </button>
            <span className="paginationLabel text-sm font-semibold text-slate-700">صفحة {pageNumber} من {totalPages}</span>
            <button className="button buttonSecondary !px-3 !py-1.5 text-sm" type="button" disabled={pageNumber >= totalPages} onClick={() => void loadDoctors(pageNumber + 1)}>
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات الأطباء...</div>
        ) : doctors.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد نتائج مطابقة للفلاتر الحالية.</div>
            <div className="emptyStateSub">يمكنك إضافة طبيب أو تغيير معايير البحث.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة طبيب
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table doctorsTable overflow-x-auto border-slate-300 bg-white p-1 shadow-[0_8px_16px_rgba(15,23,42,0.05)]">
            <div className="tableRow tableHead doctorsTableHead !border-slate-400/60 !border-b-2 !bg-[#E2E8F0] !text-slate-900 !font-extrabold shadow-none">
              <div>اسم الدكتور</div>
              <div>رقم الهاتف</div>
              <div>سنوات الخبرة</div>
              <div>العيادة</div>
              <div>الاختصاص</div>
              <div>الإجراءات</div>
            </div>
            {doctors.map((doctor) => (
              <div className="tableRow doctorsTableRow min-h-[54px] border-slate-300/85 py-1.5 text-[15px] hover:border-slate-300 hover:bg-slate-50" key={doctor.id}>
                <div className="cellMain text-[15px] font-black text-slate-900">{doctor.fullName}</div>
                <div className="cellMuted text-[15px] font-bold text-slate-800">{doctor.phoneNumber}</div>
                <div className="cellMuted text-[15px] font-semibold text-slate-800">{doctor.experienceYears}</div>
                <div className="cellMuted text-[15px] font-semibold text-slate-800">{doctor.clinicName || doctor.clinicId}</div>
                <div className="cellMuted text-[15px] font-semibold text-slate-800">{doctor.specialtyName || doctor.specialtyId}</div>
                <div className="actionsCell">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(doctor.id)} />
                    <ActionIconLink action="profile" label="الملف" to={`/doctors/${doctor.id}`} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(doctor)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(doctor)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل بيانات الطبيب" : "إضافة طبيب جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid doctorFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock">
                <span>اسم الدكتور</span>
                <input value={formValues.fullName} onChange={(event) => setFormValues((prev) => ({ ...prev, fullName: event.target.value }))} />
                {formErrors.fullName ? <small>{formErrors.fullName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>رقم الهاتف</span>
                <input value={formValues.phoneNumber} onChange={(event) => setFormValues((prev) => ({ ...prev, phoneNumber: event.target.value }))} />
                {formErrors.phoneNumber ? <small>{formErrors.phoneNumber}</small> : null}
              </label>

              <label className="fieldBlock fullWidth">
                <span>سنوات الخبرة</span>
                <input type="number" min={0} value={formValues.experienceYears} onChange={(event) => setFormValues((prev) => ({ ...prev, experienceYears: Number(event.target.value) }))} />
                {formErrors.experienceYears ? <small>{formErrors.experienceYears}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>العيادة</span>
                <select value={formValues.clinicId} onChange={(event) => setFormValues((prev) => ({ ...prev, clinicId: event.target.value }))}>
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
                <select value={formValues.specialtyId} onChange={(event) => setFormValues((prev) => ({ ...prev, specialtyId: event.target.value }))}>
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
                <ActionTextButton action={editTarget ? "update" : "save"} type="submit" disabled={isSubmitting} loading={isSubmitting} loadingLabel="جاري الحفظ..." label={editTarget ? "حفظ التعديلات" : "حفظ الطبيب"} />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewDoctor && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل الطبيب</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewDoctor(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div><strong>اسم الدكتور:</strong> {viewDoctor.fullName}</div>
              <div><strong>رقم الهاتف:</strong> {viewDoctor.phoneNumber}</div>
              <div><strong>سنوات الخبرة:</strong> {viewDoctor.experienceYears}</div>
              <div><strong>العيادة:</strong> {viewDoctor.clinicName || viewDoctor.clinicId}</div>
              <div><strong>الاختصاص:</strong> {viewDoctor.specialtyName || viewDoctor.specialtyId}</div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف الطبيب</div>
            </div>
            <p className="pageHeaderSub">هل تريد حذف الطبيب <strong>{deleteTarget.fullName}</strong>؟</p>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setDeleteTarget(null)}>
                إلغاء
              </button>
              <ActionTextButton action="delete" onClick={() => void confirmDelete()} disabled={isSubmitting} loading={isSubmitting} loadingLabel="جاري الحذف..." label="حذف الطبيب" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
