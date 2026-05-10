import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { appointmentsApi } from "../api/appointmentsApi";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { doctorSchedulesApi } from "../api/doctorSchedulesApi";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { getPreviewAppointmentById, getPreviewAvailableSlots } from "../data/appointmentsPreview";
import type { ClinicResponseDto } from "../types/clinic";
import type { DoctorResponseDto } from "../types/doctor";
import type { PatientResponseDto } from "../types/patient";
import type { AppointmentFormErrors, AppointmentFormState, AppointmentResponseDto } from "../types/appointment";
import {
  appointmentStatusOptions,
  appointmentValidationLimits,
  formatTimeDisplay,
  getStatusBadgeClass,
  getStatusLabel,
  isCompletedStatus,
  normalizeDateOnly,
  normalizeTimeOnly,
} from "../types/appointment";
import { ActionButtonsGroup, ActionIconButton, ActionTextButton } from "../ui/ActionButtons";

type OptionItem = { id: string; label: string };

function toFormState(item: AppointmentResponseDto): AppointmentFormState {
  return {
    doctorId: item.doctorId,
    patientId: item.patientId,
    clinicId: item.clinicId,
    appointmentDate: normalizeDateOnly(item.appointmentDate),
    startTime: normalizeTimeOnly(item.startTime),
    status: String(item.status),
    notes: item.notes ?? "",
  };
}

function getDayOfWeek(dateOnly: string): number | null {
  const normalized = normalizeDateOnly(dateOnly);
  if (!normalized) return null;
  const value = new Date(`${normalized}T00:00:00`).getDay();
  return Number.isNaN(value) ? null : value;
}

export default function AppointmentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const appointmentId = (id ?? "").trim();

  const [appointment, setAppointment] = useState<AppointmentResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [clinics, setClinics] = useState<OptionItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [patients, setPatients] = useState<OptionItem[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [isSlotLoading, setIsSlotLoading] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [formValues, setFormValues] = useState<AppointmentFormState | null>(null);
  const [formErrors, setFormErrors] = useState<AppointmentFormErrors>({});
  const [cancelReason, setCancelReason] = useState("");

  const locked = Boolean(appointment?.isLockedByVisit || (appointment && isCompletedStatus(appointment.status)));
  const selectableStatuses = appointmentStatusOptions.filter((item) => item.allowManualSelection);

  const doctorOptions = useMemo(() => {
    if (!formValues?.clinicId) return doctors;
    return doctors.filter((item) => item.clinicId === formValues.clinicId);
  }, [doctors, formValues?.clinicId]);

  async function loadOptions() {
    try {
      const [clinicResult, doctorResult, patientResult] = await Promise.all([
        clinicsApi.getAll(),
        doctorsApi.getAll(),
        patientsApi.getAll(),
      ]);
      setClinics(clinicResult.map((item: ClinicResponseDto) => ({ id: item.id, label: item.clinicName })));
      setDoctors(doctorResult);
      setPatients(patientResult.map((item: PatientResponseDto) => ({ id: item.id, label: item.fullName })));
    } catch {
      setClinics([]);
      setDoctors([]);
      setPatients([]);
    }
  }

  async function loadAppointment() {
    if (!appointmentId) {
      setErrorMessage("معرف الموعد غير متوفر.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setInfoMessage(null);
    try {
      const result = await appointmentsApi.getById(appointmentId);
      try {
        const visits = await patientVisitsApi.getAll();
        const linked = visits.some((visit) => visit.appointmentId === result.id);
        setAppointment({ ...result, isLockedByVisit: result.isLockedByVisit || linked });
      } catch {
        setAppointment(result);
      }
    } catch {
      const preview = getPreviewAppointmentById(appointmentId) ?? getPreviewAppointmentById("appt-preview-1");
      if (!preview) {
        setErrorMessage("تعذر تحميل تفاصيل الموعد.");
      } else {
        setAppointment(preview);
        setInfoMessage("تم عرض بيانات تجريبية لصفحة تفاصيل الموعد.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadOptions();
    void loadAppointment();
  }, [appointmentId]);

  async function loadSlots(doctorId: string, appointmentDate: string) {
    const normalizedDoctorId = doctorId.trim();
    const normalizedDate = normalizeDateOnly(appointmentDate);
    if (!normalizedDoctorId || !normalizedDate) {
      setSlots([]);
      return;
    }

    setIsSlotLoading(true);
    setInfoMessage(null);
    try {
      const serverSlots = await appointmentsApi.getAvailableSlots(normalizedDoctorId, normalizedDate);
      setSlots(serverSlots);
    } catch {
      try {
        const day = getDayOfWeek(normalizedDate);
        if (day === null) {
          setSlots([]);
          return;
        }
        const schedule = await doctorSchedulesApi.getByDoctorAndDay(normalizedDoctorId, day);
        if (!schedule) {
          setSlots(getPreviewAvailableSlots(normalizedDoctorId, normalizedDate));
          return;
        }
        const localSlots: string[] = [];
        let cursor = normalizeTimeOnly(schedule.startTime);
        const end = normalizeTimeOnly(schedule.endTime);
        while (cursor < end) {
          localSlots.push(cursor);
          const [h, m] = cursor.split(":").map(Number);
          const next = h * 60 + m + 30;
          cursor = `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}`;
        }
        setSlots(localSlots.length > 0 ? localSlots : getPreviewAvailableSlots(normalizedDoctorId, normalizedDate));
      } catch {
        setSlots(getPreviewAvailableSlots(normalizedDoctorId, normalizedDate));
      }
    } finally {
      setIsSlotLoading(false);
    }
  }

  function openEdit() {
    if (!appointment) return;
    if (locked) {
      setErrorMessage("هذا الموعد مقفل لأنه مرتبط بزيارة فعلية.");
      return;
    }
    const values = toFormState(appointment);
    setFormValues(values);
    setFormErrors({});
    setIsEditOpen(true);
    void loadSlots(values.doctorId, values.appointmentDate);
  }

  function validate(values: AppointmentFormState): AppointmentFormErrors {
    const errors: AppointmentFormErrors = {};
    if (!values.clinicId.trim()) errors.clinicId = "اختيار العيادة مطلوب.";
    if (!values.doctorId.trim()) errors.doctorId = "اختيار الطبيب مطلوب.";
    if (!values.patientId.trim()) errors.patientId = "اختيار المريض مطلوب.";
    if (!normalizeDateOnly(values.appointmentDate)) errors.appointmentDate = "تاريخ الموعد مطلوب.";
    if (!normalizeTimeOnly(values.startTime)) errors.startTime = "وقت البداية مطلوب.";
    if (slots.length > 0 && !slots.includes(normalizeTimeOnly(values.startTime))) {
      errors.startTime = "الوقت المختار غير موجود ضمن الخانات المتاحة.";
    }
    if (isCompletedStatus(values.status)) errors.status = "لا يمكن تعيين مكتمل يدوياً.";
    if (values.notes.trim().length > appointmentValidationLimits.notes) {
      errors.notes = `الحد الأقصى للملاحظات ${appointmentValidationLimits.notes} حرف.`;
    }
    return errors;
  }

  async function submitEdit(event: FormEvent) {
    event.preventDefault();
    if (!appointment || !formValues) return;

    const errors = validate(formValues);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await appointmentsApi.update(appointment.id, {
        doctorId: formValues.doctorId,
        patientId: formValues.patientId,
        clinicId: formValues.clinicId,
        appointmentDate: normalizeDateOnly(formValues.appointmentDate),
        startTime: normalizeTimeOnly(formValues.startTime),
        status: Number(formValues.status),
        notes: formValues.notes.trim() || null,
      });
      setSuccessMessage("تم تحديث الموعد.");
      setIsEditOpen(false);
      await loadAppointment();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحديث الموعد.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmCancel() {
    if (!appointment) return;
    if (!cancelReason.trim()) {
      setFormErrors({ cancellationReason: "سبب الإلغاء مطلوب." });
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await appointmentsApi.cancel(appointment.id, { cancellationReason: cancelReason.trim() });
      setSuccessMessage("تم إلغاء الموعد.");
      setIsCancelOpen(false);
      setCancelReason("");
      await loadAppointment();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إلغاء الموعد.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function printAppointment() {
    if (!appointment) return;
    const popup = window.open("", "_blank", "width=860,height=900");
    if (!popup) {
      setErrorMessage("تعذر فتح نافذة الطباعة.");
      return;
    }
    popup.document.open();
    popup.document.write(`
      <!doctype html>
      <html lang="ar" dir="rtl">
      <head><meta charset="utf-8"/><title>تفاصيل موعد</title></head>
      <body style="font-family:Arial,sans-serif;padding:24px;color:#0f172a">
        <h1>تفاصيل موعد</h1>
        <p>المريض: ${appointment.patientName}</p>
        <p>الطبيب: ${appointment.doctorName}</p>
        <p>العيادة: ${appointment.clinicName}</p>
        <p>تاريخ الموعد: ${appointment.appointmentDate}</p>
        <p>وقت البداية: ${appointment.startTime}</p>
        <p>الحالة: ${getStatusLabel(appointment.status)}</p>
        <p>الملاحظات: ${appointment.notes || "—"}</p>
        <p>سبب الإلغاء: ${appointment.cancellationReason || "—"}</p>
      </body>
      </html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل تفاصيل الموعد...</div>
        </div>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض بيانات الموعد."}</div>
        <Link className="button buttonSecondary" to="/appointments">
          العودة إلى المواعيد
        </Link>
      </div>
    );
  }

  return (
    <div className="page appointmentDetailsPage">
      <div className="pageHeader">
        <div>
          <h1 className="pageHeaderTitle">موعد: {appointment.patientName}</h1>
          <div className="pageHeaderSub">عرض مركّز لملخص الموعد مع إجراءات واضحة وآمنة حسب حالة الربط بالزيارة.</div>
        </div>
        <ActionButtonsGroup>
          <ActionIconButton action="edit" label="تعديل" disabled={locked} onClick={openEdit} />
          <ActionIconButton
            action="cancel"
            label="إلغاء الموعد"
            disabled={locked || getStatusLabel(appointment.status) === "ملغي"}
            onClick={() => {
              setIsCancelOpen(true);
              setFormErrors({});
            }}
          />
          <ActionIconButton action="print" label="طباعة ملخص الموعد" onClick={printAppointment} />
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/appointments")}>
            رجوع
          </button>
        </ActionButtonsGroup>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}
      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      {locked ? <div className="alert alertWarning">هذا الموعد مقفل لأنه مرتبط بسجل زيارة مريض، لذلك لا يمكن تعديل/إلغاء/حذف الموعد.</div> : null}

      <div className="detailsGrid">
        <section className="panelCard appointmentSummaryCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">ملخص الموعد</div>
              <div className="panelSub">تاريخ الموعد يعرض كتاريخ فقط، ووقت البداية كوقت فقط بدون أي تحويلات زمنية.</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>المريض:</strong> {appointment.patientName}
            </div>
            <div>
              <strong>الطبيب:</strong> {appointment.doctorName}
            </div>
            <div>
              <strong>العيادة:</strong> {appointment.clinicName}
            </div>
            <div>
              <strong>تاريخ الموعد:</strong> <span className="dateCell">{appointment.appointmentDate}</span>
            </div>
            <div>
              <strong>وقت البداية:</strong> <span className="timeCell">{formatTimeDisplay(appointment.startTime)}</span>
            </div>
            <div>
              <strong>الحالة:</strong>{" "}
              <span className={`badge statusBadge ${getStatusBadgeClass(appointment.status)}`}>{getStatusLabel(appointment.status)}</span>
            </div>
            <div>
              <strong>الملاحظات:</strong> {appointment.notes || "—"}
            </div>
            <div>
              <strong>سبب الإلغاء:</strong> {appointment.cancellationReason || "—"}
            </div>
          </div>
        </section>

        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">حالة التنفيذ</div>
              <div className="panelSub">معلومات تشغيلية مباشرة تساعد موظف الاستقبال على اتخاذ الإجراء الصحيح.</div>
            </div>
          </div>
          <div className="futureNotes">
            <div className="futureNoteItem">- هذا الموعد تابع للعيادة: {appointment.clinicName}.</div>
            <div className="futureNoteItem">- الإلغاء يتطلب سبباً واضحاً ويظهر في تفاصيل الموعد.</div>
            <div className="futureNoteItem">- عند ربط الموعد بزيارة مريض يصبح الموعد للقراءة فقط.</div>
          </div>
        </section>
      </div>

      {isEditOpen && formValues ? (
        <div className="modalBackdrop">
          <div className="modalCard appointmentFormModal" role="dialog" aria-modal="true" aria-label="تعديل الموعد">
            <div className="modalHeader">
              <div className="panelTitle">تعديل الموعد</div>
              <button className="button buttonSecondary" type="button" onClick={() => setIsEditOpen(false)}>
                إغلاق
              </button>
            </div>

            <div className="appointmentFormScroll">
              <form className="clinicFormGrid appointmentFormGrid" onSubmit={submitEdit}>
                <label className="fieldBlock">
                  <span>العيادة (نطاق الحساب)</span>
                  <input value={clinics.find((item) => item.id === formValues.clinicId)?.label ?? appointment.clinicName} readOnly />
                  {formErrors.clinicId ? <small>{formErrors.clinicId}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>الطبيب</span>
                  <select
                    value={formValues.doctorId}
                    onChange={(event) => {
                      const nextDoctor = event.target.value;
                      setFormValues((prev) => (prev ? { ...prev, doctorId: nextDoctor, startTime: "" } : prev));
                      void loadSlots(nextDoctor, formValues.appointmentDate);
                    }}
                  >
                    <option value="">اختر الطبيب</option>
                    {doctorOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.fullName}
                      </option>
                    ))}
                  </select>
                  {formErrors.doctorId ? <small>{formErrors.doctorId}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>المريض</span>
                  <select
                    value={formValues.patientId}
                    onChange={(event) => setFormValues((prev) => (prev ? { ...prev, patientId: event.target.value } : prev))}
                  >
                    <option value="">اختر المريض</option>
                    {patients.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.patientId ? <small>{formErrors.patientId}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>تاريخ الموعد</span>
                  <input
                    type="date"
                    value={formValues.appointmentDate}
                    onChange={(event) => {
                      const nextDate = event.target.value;
                      setFormValues((prev) => (prev ? { ...prev, appointmentDate: nextDate, startTime: "" } : prev));
                      void loadSlots(formValues.doctorId, nextDate);
                    }}
                  />
                  {formErrors.appointmentDate ? <small>{formErrors.appointmentDate}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>وقت البداية</span>
                  <select
                    value={formValues.startTime}
                    onChange={(event) => setFormValues((prev) => (prev ? { ...prev, startTime: event.target.value } : prev))}
                    disabled={isSlotLoading || !formValues.doctorId || !formValues.appointmentDate}
                  >
                    <option value="">
                      {isSlotLoading ? "جاري تحميل الخانات..." : slots.length > 0 ? "اختر وقت البداية" : "لا توجد خانات"}
                    </option>
                    {slots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  {formErrors.startTime ? <small>{formErrors.startTime}</small> : null}
                </label>

                {!isSlotLoading && formValues.doctorId && formValues.appointmentDate && slots.length === 0 ? (
                  <div className="alert alertWarning fullWidth">لا توجد خانات متاحة. غيّر الطبيب أو تاريخ الموعد.</div>
                ) : null}

                {!isSlotLoading && formValues.doctorId && formValues.appointmentDate && slots.length > 0 ? (
                  <div className="alert alertInfo fullWidth">الخانات المتاحة حالياً: {slots.length} خانة.</div>
                ) : null}

                <label className="fieldBlock">
                  <span>الحالة</span>
                  <select
                    value={formValues.status}
                    onChange={(event) => setFormValues((prev) => (prev ? { ...prev, status: event.target.value } : prev))}
                  >
                    {selectableStatuses.map((status) => (
                      <option key={status.value} value={String(status.value)}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.status ? <small>{formErrors.status}</small> : null}
                </label>

                <label className="fieldBlock fullWidth">
                  <span>ملاحظات</span>
                  <textarea
                    rows={4}
                    value={formValues.notes}
                    onChange={(event) => setFormValues((prev) => (prev ? { ...prev, notes: event.target.value } : prev))}
                  />
                  {formErrors.notes ? <small>{formErrors.notes}</small> : null}
                </label>

                <div className="formActions fullWidth appointmentDialogFooter">
                  <button className="button buttonSecondary" type="button" onClick={() => setIsEditOpen(false)}>
                    إلغاء
                  </button>
                  <ActionTextButton
                    action="update"
                    label="تحديث الموعد"
                    type="submit"
                    disabled={isSubmitting}
                    loading={isSubmitting}
                    loadingLabel="جاري التحديث..."
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {isCancelOpen ? (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="إلغاء الموعد">
            <div className="modalHeader">
              <div className="panelTitle">إلغاء الموعد</div>
            </div>
            <label className="fieldBlock">
              <span>سبب الإلغاء</span>
              <textarea rows={3} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
              {formErrors.cancellationReason ? <small>{formErrors.cancellationReason}</small> : null}
            </label>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setIsCancelOpen(false)}>
                إلغاء
              </button>
              <ActionTextButton
                action="cancel"
                label="تأكيد الإلغاء"
                onClick={() => void confirmCancel()}
                disabled={isSubmitting}
                loading={isSubmitting}
                loadingLabel="جاري الإلغاء..."
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
