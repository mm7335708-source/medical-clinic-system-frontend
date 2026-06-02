import { type FormEvent, useEffect, useMemo, useState } from "react";
import { doctorSchedulesApi } from "../api/doctorSchedulesApi";
import { doctorsApi } from "../api/doctorsApi";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";
import type { DoctorResponseDto } from "../types/doctor";
import type {
  DoctorScheduleFormErrors,
  DoctorScheduleFormState,
  DoctorScheduleResponseDto,
  DoctorScheduleUpsertDto,
} from "../types/doctorSchedule";
import {
  dayOfWeekOptions,
  formatScheduleDuration,
  getArabicDayName,
  isValidScheduleTimeRange,
  toInputTime,
  toTimeSpan,
} from "../types/doctorSchedule";

const allWeekDays = dayOfWeekOptions.map((day) => day.value);
const defaultBusinessDays = [0, 1, 2, 3, 4];

const initialForm: DoctorScheduleFormState = {
  doctorId: "",
  dayOfWeek: "",
  startTime: "",
  endTime: "",
};

function toPayload(values: DoctorScheduleFormState): DoctorScheduleUpsertDto {
  return {
    doctorId: values.doctorId.trim(),
    dayOfWeek: Number(values.dayOfWeek),
    startTime: toTimeSpan(values.startTime),
    endTime: toTimeSpan(values.endTime),
  };
}

function toForm(schedule: DoctorScheduleResponseDto): DoctorScheduleFormState {
  return {
    doctorId: schedule.doctorId,
    dayOfWeek: String(schedule.dayOfWeek),
    startTime: toInputTime(schedule.startTime),
    endTime: toInputTime(schedule.endTime),
  };
}

function validateForm(values: DoctorScheduleFormState, formMode: "create" | "edit" | null, selectedDays: number[]) {
  const errors: DoctorScheduleFormErrors = {};

  if (!values.doctorId.trim()) errors.doctorId = "اختيار الطبيب مطلوب.";

  if (formMode === "create") {
    if (selectedDays.length === 0) errors.dayOfWeek = "اختر يومًا واحدًا على الأقل.";
  } else {
    const dayValue = Number(values.dayOfWeek);
    if (!values.dayOfWeek.trim()) errors.dayOfWeek = "اختيار اليوم مطلوب.";
    else if (!Number.isInteger(dayValue) || dayValue < 0 || dayValue > 6)
      errors.dayOfWeek = "اليوم يجب أن يكون بين الأحد والسبت.";
  }

  if (!values.startTime.trim()) errors.startTime = "وقت البداية مطلوب.";
  if (!values.endTime.trim()) errors.endTime = "وقت النهاية مطلوب.";
  if (values.startTime && values.endTime && !isValidScheduleTimeRange(values.startTime, values.endTime)) {
    errors.endTime = "وقت النهاية يجب أن يكون أكبر من وقت البداية.";
  }

  return errors;
}

function dayListToArabicText(days: number[]) {
  if (days.length === 0) return "لا يوجد";
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((day) => getArabicDayName(day))
    .join("، ");
}

export default function DoctorSchedulesPage() {
  const [schedules, setSchedules] = useState<DoctorScheduleResponseDto[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchDoctorName, setSearchDoctorName] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [dayFilter, setDayFilter] = useState("all");

  const [viewTarget, setViewTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<DoctorScheduleFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<DoctorScheduleFormErrors>({});
  const [selectedDays, setSelectedDays] = useState<number[]>([]);

  const isFormOpen = formMode !== null;
  const hasActiveFilters =
    searchDoctorName.trim().length > 0 || doctorFilter !== "all" || dayFilter !== "all";

  const doctorOptions = useMemo(
    () =>
      doctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.fullName,
      })),
    [doctors],
  );

  const existingDaysForSelectedDoctor = useMemo(() => {
    if (!formValues.doctorId.trim()) return [] as number[];
    return schedules
      .filter((item) => item.doctorId === formValues.doctorId)
      .map((item) => item.dayOfWeek)
      .filter((day, index, source) => source.indexOf(day) === index)
      .sort((a, b) => a - b);
  }, [formValues.doctorId, schedules]);

  const availableDaysForSelectedDoctor = useMemo(
    () => allWeekDays.filter((day) => !existingDaysForSelectedDoctor.includes(day)),
    [existingDaysForSelectedDoctor],
  );

  const filteredSchedules = useMemo(() => {
    const normalizedName = searchDoctorName.trim().toLowerCase();
    return schedules.filter((item) => {
      if (doctorFilter !== "all" && item.doctorId !== doctorFilter) return false;
      if (dayFilter !== "all" && item.dayOfWeek !== Number(dayFilter)) return false;
      if (normalizedName && !item.doctorName.toLowerCase().includes(normalizedName)) return false;
      return true;
    });
  }, [schedules, searchDoctorName, doctorFilter, dayFilter]);

  const doctorsWithSchedulesCount = useMemo(
    () => new Set(schedules.map((item) => item.doctorId).filter(Boolean)).size,
    [schedules],
  );

  const shownDaysCount = useMemo(
    () => new Set(filteredSchedules.map((item) => item.dayOfWeek)).size,
    [filteredSchedules],
  );

  async function loadDoctors() {
    try {
      const result = await doctorsApi.getAll();
      setDoctors(result);
    } catch {
      setDoctors([]);
    }
  }

  async function loadSchedules() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await doctorSchedulesApi.getAll();
      setSchedules(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحميل جداول الدوام.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDoctors();
    void loadSchedules();
  }, []);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function resetFilters() {
    setSearchDoctorName("");
    setDoctorFilter("all");
    setDayFilter("all");
  }

  function openCreateModal() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
    setSelectedDays([]);
  }

  function openEditModal(schedule: DoctorScheduleResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(schedule);
    setFormValues(toForm(schedule));
    setFormErrors({});
    setSelectedDays([schedule.dayOfWeek]);
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
    setSelectedDays([]);
  }

  async function openViewModal(id: string) {
    try {
      const full = await doctorSchedulesApi.getById(id);
      setViewTarget(full);
    } catch {
      const fallback = schedules.find((item) => item.id === id) ?? null;
      setViewTarget(fallback);
    }
  }

  function toggleDay(day: number) {
    if (existingDaysForSelectedDoctor.includes(day)) return;
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  function selectAllDays() {
    setSelectedDays(availableDaysForSelectedDoctor);
  }

  function selectBusinessDays() {
    setSelectedDays(defaultBusinessDays.filter((day) => availableDaysForSelectedDoctor.includes(day)));
  }

  function clearSelectedDays() {
    setSelectedDays([]);
  }

  function findExistingDaysForDoctor(doctorId: string, days: number[]) {
    return days.filter((day) => schedules.some((item) => item.doctorId === doctorId && item.dayOfWeek === day));
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const errors = validateForm(formValues, formMode, selectedDays);
    const effectiveDays = formMode === "create" ? selectedDays : [Number(formValues.dayOfWeek)];

    const duplicateDays = findExistingDaysForDoctor(formValues.doctorId, effectiveDays);
    if (duplicateDays.length > 0) {
      errors.dayOfWeek = `يوجد دوام مسجل مسبقًا للأيام: ${dayListToArabicText(duplicateDays)}.`;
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
      const selectedDoctorName = doctorOptions.find((item) => item.id === formValues.doctorId)?.name ?? "طبيب";

      if (editTarget) {
        const payload = toPayload(formValues);
        const updated = await doctorSchedulesApi.update(editTarget.id, payload);
        const fallbackUpdated: DoctorScheduleResponseDto = {
          ...editTarget,
          ...payload,
          doctorName: selectedDoctorName,
        };
        setSchedules((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setSuccessMessage("تم تحديث جدول الدوام بنجاح.");
      } else {
        const requests = selectedDays.map(async (day) => {
          const payload: DoctorScheduleUpsertDto = {
            doctorId: formValues.doctorId,
            dayOfWeek: day,
            startTime: toTimeSpan(formValues.startTime),
            endTime: toTimeSpan(formValues.endTime),
          };
          const created = await doctorSchedulesApi.create(payload);
          const fallbackCreated: DoctorScheduleResponseDto = {
            id: `temp-${Date.now()}-${day}`,
            ...payload,
            doctorName: selectedDoctorName,
          };
          return created ?? fallbackCreated;
        });

        const results = await Promise.allSettled(requests);
        const createdItems = results
          .filter((result): result is PromiseFulfilledResult<DoctorScheduleResponseDto> => result.status === "fulfilled")
          .map((result) => result.value);
        const failedCount = results.length - createdItems.length;

        if (createdItems.length > 0) {
          setSchedules((prev) => [...createdItems, ...prev]);
        }

        if (createdItems.length > 0 && failedCount === 0) {
          setSuccessMessage(`تم إنشاء ${createdItems.length} جدول دوام بنجاح (سجل مستقل لكل يوم).`);
        } else if (createdItems.length > 0 && failedCount > 0) {
          setSuccessMessage(`تم إنشاء ${createdItems.length} جدول، وتعذر إنشاء ${failedCount} جدول.`);
        } else {
          throw new Error("تعذر إنشاء جداول الدوام للأيام المحددة.");
        }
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
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await doctorSchedulesApi.remove(deleteTarget.id);
      setSchedules((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف جدول الدوام بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف جدول الدوام.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page doctorSchedulesPage pageDataTable pageWide">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">جداول دوام الأطباء</div>
          <div className="pageHeaderSub">
            إدارة أوقات الدوام الأسبوعية وفق عقد API الحالي مع مرونة اختيار يوم واحد أو عدة أيام أثناء الإضافة.
          </div>
        </div>
        <div className="pageHeaderActions">
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة دوام
          </button>
        </div>
      </div>

      <div className={`toolbarCard ${hasActiveFilters ? "toolbarCardActive" : ""}`} aria-label="بحث وتصفية جداول الدوام">
        <div className="field" role="search">
          <div className="fieldIcon">🔎</div>
          <input
            className="textInput"
            placeholder="ابحث باسم الطبيب..."
            value={searchDoctorName}
            onChange={(event) => setSearchDoctorName(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon">👨‍⚕️</div>
          <select className="selectInput" value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)}>
            <option value="all">كل الأطباء</option>
            {doctorOptions.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="fieldIcon">📅</div>
          <select className="selectInput" value={dayFilter} onChange={(event) => setDayFilter(event.target.value)}>
            <option value="all">كل الأيام</option>
            {dayOfWeekOptions.map((day) => (
              <option key={day.value} value={day.value}>
                {day.label}
              </option>
            ))}
          </select>
        </div>

        <button
          className="button buttonSecondary"
          type="button"
          onClick={() => void loadSchedules()}
          disabled={isLoading}
        >
          {isLoading ? "جاري التحديث..." : "تحديث"}
        </button>

        {hasActiveFilters ? (
          <button className="button buttonSecondary" type="button" onClick={resetFilters}>
            إعادة ضبط الفلاتر
          </button>
        ) : null}
      </div>

      <div className="summaryRow" aria-label="ملخص جداول الدوام">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي الجداول</div>
            <div className="miniStatIcon">🗂️</div>
          </div>
          <div className="miniStatValue">{schedules.length}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">الأطباء الذين لديهم دوام</div>
            <div className="miniStatIcon">👨‍⚕️</div>
          </div>
          <div className="miniStatValue">{doctorsWithSchedulesCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">النتائج الحالية</div>
            <div className="miniStatIcon">📋</div>
          </div>
          <div className="miniStatValue">{filteredSchedules.length}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">الأيام المعروضة</div>
            <div className="miniStatIcon">🗓️</div>
          </div>
          <div className="miniStatValue">{shownDaysCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard doctorSchedulesPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة جداول الدوام</div>
            <div className="panelSub">كل صف يمثل يومًا واحدًا مستقلًا للطبيب (متوافق مع عقد الباك إند الحالي).</div>
          </div>
        </div>
        <div className="alert alertInfo recurringHint">
          معنى الدوام هنا أسبوعي متكرر: كل يوم يتم حفظه كسجل مستقل بنفس وقت البداية والنهاية.
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل جداول الدوام...</div>
        ) : filteredSchedules.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد جداول مطابقة للفلاتر الحالية.</div>
            <div className="emptyStateSub">يمكنك إضافة دوام جديد أو إعادة ضبط الفلاتر لعرض كل النتائج.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة دوام
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table doctorSchedulesTable">
            <div className="tableRow tableHead doctorSchedulesTableHead">
              <div>اسم الطبيب</div>
              <div>اليوم</div>
              <div>وقت البداية</div>
              <div>وقت النهاية</div>
              <div>مدة الدوام</div>
              <div>الإجراءات</div>
            </div>
            {filteredSchedules.map((item) => {
              const startTime = toInputTime(item.startTime);
              const endTime = toInputTime(item.endTime);
              return (
                <div className="tableRow doctorSchedulesTableRow" key={item.id}>
                  <div className="cellMain">{item.doctorName || "—"}</div>
                  <div className="cellMuted">{getArabicDayName(item.dayOfWeek)}</div>
                  <div className="cellMuted timeCell">{startTime || "—"}</div>
                  <div className="cellMuted timeCell">{endTime || "—"}</div>
                  <div className="cellMuted">{formatScheduleDuration(startTime, endTime)}</div>
                  <div className="actionsCell">
                    <ActionButtonsGroup>
                      <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(item.id)} />
                      <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(item)} />
                      <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(item)} />
                      <ActionIconLink action="profile" label="صفحة الطبيب" to={`/doctors/${item.doctorId}/schedule`} />
                    </ActionButtonsGroup>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج جدول الدوام">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل جدول الدوام" : "إضافة جدول دوام جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid doctorScheduleFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock fullWidth">
                <span>الطبيب</span>
                <select
                  value={formValues.doctorId}
                  onChange={(event) => {
                    setFormValues((prev) => ({ ...prev, doctorId: event.target.value }));
                    setSelectedDays([]);
                  }}
                >
                  <option value="">{doctorOptions.length > 0 ? "اختر الطبيب" : "لا يوجد أطباء متاحون"}</option>
                  {doctorOptions.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                    </option>
                  ))}
                </select>
                {formErrors.doctorId ? <small>{formErrors.doctorId}</small> : null}
              </label>

              {formMode === "create" ? (
                <div className="fieldBlock fullWidth">
                  <span>الأيام ({selectedDays.length}/7)</span>
                  <div className="dayQuickActions">
                    <button
                      className="button buttonSecondary"
                      type="button"
                      onClick={selectAllDays}
                      disabled={availableDaysForSelectedDoctor.length === 0}
                    >
                      تحديد الكل
                    </button>
                    <button
                      className="button buttonSecondary"
                      type="button"
                      onClick={selectBusinessDays}
                      disabled={availableDaysForSelectedDoctor.length === 0}
                    >
                      أيام العمل
                    </button>
                    <button className="button buttonSecondary" type="button" onClick={clearSelectedDays}>
                      مسح التحديد
                    </button>
                  </div>
                  <div className="daySelectorGrid">
                    {dayOfWeekOptions.map((day) => {
                      const isActive = selectedDays.includes(day.value);
                      const isBlocked = existingDaysForSelectedDoctor.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          className={`dayChip ${isActive ? "dayChipActive" : ""} ${isBlocked ? "dayChipBlocked" : ""}`}
                          onClick={() => toggleDay(day.value)}
                          disabled={isBlocked}
                          title={isBlocked ? "يوجد دوام مسجل لهذا اليوم بالفعل." : day.label}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="selectedDaysSummary">الأيام المحددة: {dayListToArabicText(selectedDays)}</div>
                  {existingDaysForSelectedDoctor.length > 0 ? (
                    <div className="selectedDaysHint">
                      الأيام المسجلة مسبقًا للطبيب: {dayListToArabicText(existingDaysForSelectedDoctor)}
                    </div>
                  ) : null}
                  <div className="selectedDaysHint">سيتم إنشاء سجل دوام مستقل لكل يوم تحدده.</div>
                  {formErrors.dayOfWeek ? <small>{formErrors.dayOfWeek}</small> : null}
                </div>
              ) : (
                <label className="fieldBlock fullWidth">
                  <span>اليوم</span>
                  <select
                    value={formValues.dayOfWeek}
                    onChange={(event) => setFormValues((prev) => ({ ...prev, dayOfWeek: event.target.value }))}
                  >
                    <option value="">اختر اليوم</option>
                    {dayOfWeekOptions.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.dayOfWeek ? <small>{formErrors.dayOfWeek}</small> : null}
                </label>
              )}

              <label className="fieldBlock">
                <span>وقت البداية</span>
                <input
                  type="time"
                  value={formValues.startTime}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, startTime: event.target.value }))}
                />
                {formErrors.startTime ? <small>{formErrors.startTime}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>وقت النهاية</span>
                <input
                  type="time"
                  value={formValues.endTime}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, endTime: event.target.value }))}
                />
                {formErrors.endTime ? <small>{formErrors.endTime}</small> : null}
              </label>

              <div className="alert alertInfo fullWidth durationPreview">
                مدة الدوام المتوقعة: {formatScheduleDuration(formValues.startTime, formValues.endTime)}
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
                  label={editTarget ? "حفظ التعديلات" : "إنشاء الدوام"}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewTarget && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل جدول الدوام">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل جدول الدوام</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div>
                <strong>اسم الطبيب:</strong> {viewTarget.doctorName}
              </div>
              <div>
                <strong>اليوم:</strong> {getArabicDayName(viewTarget.dayOfWeek)}
              </div>
              <div>
                <strong>وقت البداية:</strong> <span className="timeCell">{toInputTime(viewTarget.startTime)}</span>
              </div>
              <div>
                <strong>وقت النهاية:</strong> <span className="timeCell">{toInputTime(viewTarget.endTime)}</span>
              </div>
              <div>
                <strong>مدة الدوام:</strong>{" "}
                {formatScheduleDuration(toInputTime(viewTarget.startTime), toInputTime(viewTarget.endTime))}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف جدول الدوام">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف جدول الدوام</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف دوام الطبيب <strong>{deleteTarget.doctorName}</strong> ليوم{" "}
              <strong>{getArabicDayName(deleteTarget.dayOfWeek)}</strong>؟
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
