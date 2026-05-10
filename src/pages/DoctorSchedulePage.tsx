import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doctorSchedulesApi } from "../api/doctorSchedulesApi";
import { doctorsApi } from "../api/doctorsApi";
import { ActionButtonsGroup, ActionIconButton, ActionTextButton } from "../ui/ActionButtons";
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
  if (!values.doctorId.trim()) errors.doctorId = "تعذر تحديد الطبيب.";

  if (formMode === "create") {
    if (selectedDays.length === 0) errors.dayOfWeek = "اختر يومًا واحدًا على الأقل.";
  } else {
    const dayValue = Number(values.dayOfWeek);
    if (!values.dayOfWeek.trim()) errors.dayOfWeek = "اختيار اليوم مطلوب.";
    else if (!Number.isInteger(dayValue) || dayValue < 0 || dayValue > 6)
      errors.dayOfWeek = "اليوم خارج النطاق المعتمد.";
  }

  if (!values.startTime.trim()) errors.startTime = "وقت البداية مطلوب.";
  if (!values.endTime.trim()) errors.endTime = "وقت النهاية مطلوب.";
  if (values.startTime && values.endTime && !isValidScheduleTimeRange(values.startTime, values.endTime)) {
    errors.endTime = "وقت النهاية يجب أن يكون أكبر من البداية.";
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

export default function DoctorSchedulePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isPreviewMode = id === "preview";

  const [doctor, setDoctor] = useState<DoctorResponseDto | null>(null);
  const [schedules, setSchedules] = useState<DoctorScheduleResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [viewTarget, setViewTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<DoctorScheduleResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<DoctorScheduleFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<DoctorScheduleFormErrors>({});
  const [selectedDays, setSelectedDays] = useState<number[]>([]);

  const isFormOpen = formMode !== null;

  const schedulesByDay = useMemo(() => {
    const map = new Map<number, DoctorScheduleResponseDto>();
    for (const schedule of schedules) {
      map.set(schedule.dayOfWeek, schedule);
    }
    return map;
  }, [schedules]);

  const existingDays = useMemo(
    () =>
      schedules
        .map((item) => item.dayOfWeek)
        .filter((day, index, source) => source.indexOf(day) === index)
        .sort((a, b) => a - b),
    [schedules],
  );

  const availableDays = useMemo(
    () => allWeekDays.filter((day) => !existingDays.includes(day)),
    [existingDays],
  );

  useEffect(() => {
    async function loadDoctorSchedule() {
      if (!id) {
        setErrorMessage("لم يتم تحديد معرف الطبيب.");
        setIsLoading(false);
        return;
      }

      if (isPreviewMode) {
        const previewDoctor: DoctorResponseDto = {
          id: "preview",
          fullName: "د. سارة الربيعي",
          phoneNumber: "07704567890",
          experienceYears: 9,
          clinicId: "clinic-preview",
          clinicName: "عيادة الشفاء",
          specialtyId: "specialty-preview",
          specialtyName: "قلب",
        };

        const previewSchedules: DoctorScheduleResponseDto[] = [
          {
            id: "sch-preview-1",
            doctorId: "preview",
            doctorName: "د. سارة الربيعي",
            dayOfWeek: 1,
            startTime: "09:00:00",
            endTime: "14:00:00",
          },
          {
            id: "sch-preview-2",
            doctorId: "preview",
            doctorName: "د. سارة الربيعي",
            dayOfWeek: 3,
            startTime: "10:00:00",
            endTime: "15:00:00",
          },
        ];

        setDoctor(previewDoctor);
        setSchedules(previewSchedules);
        setInfoMessage("وضع المعاينة مفعل: بيانات تجريبية لعرض التصميم قبل الربط الكامل.");
        setErrorMessage(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setInfoMessage(null);
      try {
        const [doctorResult, schedulesResult] = await Promise.all([
          doctorsApi.getById(id),
          doctorSchedulesApi.getByDoctor(id),
        ]);
        setDoctor(doctorResult);
        setSchedules(schedulesResult);
      } catch (error) {
        const message = error instanceof Error ? error.message : "تعذر تحميل جدول الطبيب.";
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    }

    void loadDoctorSchedule();
  }, [id, isPreviewMode]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function openCreateModal(dayOfWeek?: number) {
    if (!doctor) return;
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues({
      doctorId: doctor.id,
      dayOfWeek: "",
      startTime: "",
      endTime: "",
    });
    setFormErrors({});
    setSelectedDays(dayOfWeek === undefined ? [] : [dayOfWeek]);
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
    setFormErrors({});
    setSelectedDays([]);
    if (doctor) {
      setFormValues({
        ...initialForm,
        doctorId: doctor.id,
      });
    } else {
      setFormValues(initialForm);
    }
  }

  function toggleDay(day: number) {
    if (existingDays.includes(day)) return;
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  function selectAllDays() {
    setSelectedDays(availableDays);
  }

  function selectBusinessDays() {
    setSelectedDays(defaultBusinessDays.filter((day) => availableDays.includes(day)));
  }

  function clearSelectedDays() {
    setSelectedDays([]);
  }

  function findExistingDays(days: number[]) {
    return days.filter((day) => schedules.some((item) => item.dayOfWeek === day));
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const errors = validateForm(formValues, formMode, selectedDays);
    const effectiveDays = formMode === "create" ? selectedDays : [Number(formValues.dayOfWeek)];

    const duplicateDays = findExistingDays(effectiveDays);
    if (duplicateDays.length > 0) {
      errors.dayOfWeek = `الأيام التالية لها دوام بالفعل: ${dayListToArabicText(duplicateDays)}.`;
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
      const doctorName = doctor?.fullName ?? "";
      if (editTarget) {
        const payload = toPayload(formValues);
        const updated = await doctorSchedulesApi.update(editTarget.id, payload);
        const fallbackUpdated: DoctorScheduleResponseDto = {
          ...editTarget,
          ...payload,
          doctorName,
        };
        setSchedules((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setSuccessMessage("تم تحديث الدوام بنجاح.");
      } else {
        const requests = selectedDays.map(async (day) => {
          const payload: DoctorScheduleUpsertDto = {
            doctorId: doctor?.id ?? "",
            dayOfWeek: day,
            startTime: toTimeSpan(formValues.startTime),
            endTime: toTimeSpan(formValues.endTime),
          };
          const created = await doctorSchedulesApi.create(payload);
          const fallbackCreated: DoctorScheduleResponseDto = {
            id: `temp-${Date.now()}-${day}`,
            ...payload,
            doctorName,
          };
          return created ?? fallbackCreated;
        });

        const results = await Promise.allSettled(requests);
        const createdItems = results
          .filter((result): result is PromiseFulfilledResult<DoctorScheduleResponseDto> => result.status === "fulfilled")
          .map((result) => result.value);
        const failedCount = results.length - createdItems.length;

        if (createdItems.length > 0) {
          setSchedules((prev) => [...prev, ...createdItems]);
        }

        if (createdItems.length > 0 && failedCount === 0) {
          setSuccessMessage(`تم إنشاء ${createdItems.length} سجل دوام للطبيب (سجل منفصل لكل يوم).`);
        } else if (createdItems.length > 0 && failedCount > 0) {
          setSuccessMessage(`تم إنشاء ${createdItems.length} سجل، وتعذر إنشاء ${failedCount} سجل.`);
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
      setSuccessMessage("تم حذف الدوام بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الدوام.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل جدول الطبيب...</div>
        </div>
      </div>
    );
  }

  if (!doctor || errorMessage) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر تحميل جدول الطبيب."}</div>
        <Link className="button buttonSecondary" to="/doctors">
          العودة إلى الأطباء
        </Link>
      </div>
    );
  }

  return (
    <div className="page doctorSchedulePage">
      <div className="pageHeader doctorDetailsHeader">
        <div>
          <div className="pageHeaderTitle">دوام الطبيب: {doctor.fullName}</div>
          <div className="pageHeaderSub">
            عرض أسبوعي لدوام الطبيب مع إمكانية إضافة يوم واحد أو عدة أيام بنفس وقت العمل.
          </div>
        </div>
        <div className="doctorDetailsActions">
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/doctors")}>
            رجوع
          </button>
          <button className="button buttonPrimary" type="button" onClick={() => openCreateModal()}>
            + إضافة دوام
          </button>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="detailsGrid">
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">معلومات الطبيب الأساسية</div>
              <div className="panelSub">مرتبطة ببيانات DoctorResponseDto المتوفرة حاليًا.</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>الاسم:</strong> {doctor.fullName}
            </div>
            <div>
              <strong>الهاتف:</strong> {doctor.phoneNumber}
            </div>
            <div>
              <strong>العيادة:</strong> {doctor.clinicName || doctor.clinicId}
            </div>
            <div>
              <strong>الاختصاص:</strong> {doctor.specialtyName || doctor.specialtyId}
            </div>
          </div>
        </section>

        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">جاهزية مستقبلية</div>
              <div className="panelSub">أقسام سيتم تفعيلها لاحقًا بعد توسيع عقد API.</div>
            </div>
          </div>
          <div className="futureInsights">
            <div className="futureItem">
              <span>المواعيد المرتبطة بالدوام</span>
              <span className="badge badgeNeutral">قريبًا</span>
            </div>
            <div className="futureItem">
              <span>زيارات المرضى</span>
              <span className="badge badgeNeutral">قريبًا</span>
            </div>
            <div className="futureItem">
              <span>حالة الطبيب</span>
              <span className="badge badgeWarn">Placeholder</span>
            </div>
            <div className="futureItem">
              <span>نشاط الطبيب</span>
              <span className="badge badgeNeutral">قريبًا</span>
            </div>
          </div>
        </section>
      </div>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">الدوام الأسبوعي</div>
            <div className="panelSub">كل يوم يمثل سجلًا منفصلًا؛ ويمكن الإضافة لعدة أيام دفعة واحدة.</div>
          </div>
        </div>
        <div className="alert alertInfo recurringHint">
          كل اختيار لعدة أيام يعني إنشاء سجل أسبوعي متكرر مستقل لكل يوم، مع نفس وقت البداية والنهاية.
        </div>

        {schedules.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا يوجد دوام مسجل لهذا الطبيب.</div>
            <div className="emptyStateSub">ابدأ بإضافة أول فترة دوام أسبوعية.</div>
            <button className="button buttonPrimary" type="button" onClick={() => openCreateModal()}>
              + إضافة دوام
            </button>
          </div>
        ) : (
          <div className="weeklyGrid">
            {dayOfWeekOptions.map((day) => {
              const schedule = schedulesByDay.get(day.value);
              return (
                <article key={day.value} className={`weekDayCard ${schedule ? "weekDayCardFilled" : ""}`}>
                  <div className="weekDayHeader">
                    <div className="weekDayName">{day.label}</div>
                    {schedule ? <span className="badge badgeOk">مسجل</span> : <span className="badge badgeNeutral">فارغ</span>}
                  </div>

                  {schedule ? (
                    <div className="weekDayBody">
                      <div className="weekDayTime">
                        <span>البداية:</span> <span className="timeCell">{toInputTime(schedule.startTime)}</span>
                      </div>
                      <div className="weekDayTime">
                        <span>النهاية:</span> <span className="timeCell">{toInputTime(schedule.endTime)}</span>
                      </div>
                      <div className="weekDayTime">
                        <span>المدة:</span>{" "}
                        {formatScheduleDuration(toInputTime(schedule.startTime), toInputTime(schedule.endTime))}
                      </div>
                      <div className="formActions weekDayActions">
                        <ActionButtonsGroup>
                          <ActionIconButton action="view" label="عرض" onClick={() => setViewTarget(schedule)} />
                          <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(schedule)} />
                          <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(schedule)} />
                        </ActionButtonsGroup>
                      </div>
                    </div>
                  ) : (
                    <div className="weekDayEmpty">
                      <p>لا يوجد دوام لهذا اليوم.</p>
                      <button className="button buttonSecondary" type="button" onClick={() => openCreateModal(day.value)}>
                        إضافة دوام
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج دوام الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل دوام الطبيب" : "إضافة دوام جديد للطبيب"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid doctorScheduleFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock fullWidth">
                <span>الطبيب</span>
                <input value={doctor.fullName} disabled />
              </label>

              {formMode === "create" ? (
                <div className="fieldBlock fullWidth">
                  <span>الأيام ({selectedDays.length}/7)</span>
                  <div className="dayQuickActions">
                    <button
                      className="button buttonSecondary"
                      type="button"
                      onClick={selectAllDays}
                      disabled={availableDays.length === 0}
                    >
                      تحديد الكل
                    </button>
                    <button
                      className="button buttonSecondary"
                      type="button"
                      onClick={selectBusinessDays}
                      disabled={availableDays.length === 0}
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
                      const isBlocked = existingDays.includes(day.value);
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
                  {existingDays.length > 0 ? (
                    <div className="selectedDaysHint">الأيام المسجلة مسبقًا: {dayListToArabicText(existingDays)}</div>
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
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="عرض دوام الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">عرض دوام الطبيب</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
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
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف دوام الطبيب">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف دوام الطبيب</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف دوام <strong>{doctor.fullName}</strong> ليوم{" "}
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
