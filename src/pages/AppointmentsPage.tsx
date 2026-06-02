import { type FormEvent, useEffect, useMemo, useState } from "react";
import { appointmentsApi } from "../api/appointmentsApi";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { doctorSchedulesApi } from "../api/doctorSchedulesApi";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { getPreviewAvailableSlots, previewAppointments } from "../data/appointmentsPreview";
import { previewPatientsMap } from "../data/patientVisitsPreview";
import type { ClinicResponseDto } from "../types/clinic";
import type { DoctorResponseDto } from "../types/doctor";
import type { PatientResponseDto } from "../types/patient";
import type {
  AppointmentCancelDto,
  AppointmentFilterRequest,
  AppointmentFormErrors,
  AppointmentFormState,
  AppointmentResponseDto,
  AppointmentUpsertDto,
} from "../types/appointment";
import {
  appointmentStatusOptions,
  appointmentValidationLimits,
  createDefaultAppointmentForm,
  formatTimeDisplay,
  getStatusBadgeClass,
  getStatusLabel,
  isCompletedStatus,
  normalizeDateOnly,
  normalizeTimeOnly,
} from "../types/appointment";
import { ActionButtonsGroup, ActionIconButton, ActionTextButton } from "../ui/ActionButtons";

type OptionItem = {
  id: string;
  label: string;
};

const pageSize = 12;

function getTodayDateOnly(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDayOfWeek(dateOnly: string): number | null {
  const normalized = normalizeDateOnly(dateOnly);
  if (!normalized) return null;
  const value = new Date(`${normalized}T00:00:00`).getDay();
  return Number.isNaN(value) ? null : value;
}

function parseStatusValue(value: string): number | string {
  const parsed = Number(value);
  if (Number.isFinite(parsed)) return parsed;
  return value;
}

function isCancelledStatus(value: number | string): boolean {
  return getStatusLabel(value) === "ملغي";
}

function uniqueById(items: OptionItem[]): OptionItem[] {
  const map = new Map<string, string>();
  items.forEach((item) => {
    if (!map.has(item.id)) map.set(item.id, item.label);
  });
  return [...map.entries()].map(([id, label]) => ({ id, label }));
}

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

function toCreatePayload(values: AppointmentFormState): AppointmentUpsertDto {
  return {
    doctorId: values.doctorId.trim(),
    patientId: values.patientId.trim(),
    clinicId: values.clinicId.trim(),
    appointmentDate: normalizeDateOnly(values.appointmentDate),
    startTime: normalizeTimeOnly(values.startTime),
    status: 1,
    notes: values.notes.trim() || null,
  };
}

function toUpdatePayload(values: AppointmentFormState): AppointmentUpsertDto {
  return {
    doctorId: values.doctorId.trim(),
    patientId: values.patientId.trim(),
    clinicId: values.clinicId.trim(),
    appointmentDate: normalizeDateOnly(values.appointmentDate),
    startTime: normalizeTimeOnly(values.startTime),
    status: parseStatusValue(values.status),
    notes: values.notes.trim() || null,
  };
}

export default function AppointmentsPage() {
  const userRole = String(import.meta.env.VITE_USER_ROLE ?? "clinic_staff").trim().toLowerCase();
  const isDoctorUser = userRole === "doctor";
  const currentDoctorIdFromEnv = String(import.meta.env.VITE_CURRENT_DOCTOR_ID ?? "").trim();
  const clinicScopeIdFromEnv = String(import.meta.env.VITE_CLINIC_SCOPE_ID ?? "").trim();
  const allowCrossClinicView = String(import.meta.env.VITE_ALLOW_MULTI_CLINIC_VIEW ?? "false").trim().toLowerCase() === "true";

  const [appointments, setAppointments] = useState<AppointmentResponseDto[]>([]);
  const [previewStore, setPreviewStore] = useState<AppointmentResponseDto[]>(previewAppointments);
  const [isUsingPreview, setIsUsingPreview] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);

  const [clinics, setClinics] = useState<OptionItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [patients, setPatients] = useState<OptionItem[]>([]);
  const [linkedVisitAppointmentIds, setLinkedVisitAppointmentIds] = useState<Set<string>>(new Set());

  const [currentClinicId, setCurrentClinicId] = useState("");
  const [currentClinicName, setCurrentClinicName] = useState("غير محددة");
  const [doctorScopedId, setDoctorScopedId] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlotLoading, setIsSlotLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [doctorFilter, setDoctorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [crossClinicFilter, setCrossClinicFilter] = useState("all");

  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<AppointmentFormState>(createDefaultAppointmentForm());
  const [formErrors, setFormErrors] = useState<AppointmentFormErrors>({});
  const [editTarget, setEditTarget] = useState<AppointmentResponseDto | null>(null);
  const [viewTarget, setViewTarget] = useState<AppointmentResponseDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentResponseDto | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AppointmentResponseDto | null>(null);

  const isFormOpen = formMode !== null;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const today = getTodayDateOnly();

  const effectiveClinicFilter = allowCrossClinicView ? crossClinicFilter : currentClinicId || "all";
  const effectiveDoctorFilter = isDoctorUser ? doctorScopedId || "all" : doctorFilter;

  const doctorsInScope = useMemo(() => {
    if (allowCrossClinicView && effectiveClinicFilter === "all") return doctors;
    if (!currentClinicId && effectiveClinicFilter === "all") return doctors;
    const targetClinicId = effectiveClinicFilter === "all" ? currentClinicId : effectiveClinicFilter;
    return doctors.filter((item) => item.clinicId === targetClinicId);
  }, [allowCrossClinicView, currentClinicId, effectiveClinicFilter, doctors]);

  const doctorOptions = useMemo(
    () => doctorsInScope.map((item) => ({ id: item.id, label: item.fullName })),
    [doctorsInScope],
  );

  const patientOptions = useMemo(() => {
    if (allowCrossClinicView || effectiveClinicFilter === "all") return patients;
    const scopedPatientIds = new Set(
      previewStore.filter((item) => item.clinicId === effectiveClinicFilter).map((item) => item.patientId),
    );
    const scoped = patients.filter((item) => scopedPatientIds.has(item.id));
    return scoped.length > 0 ? scoped : patients;
  }, [allowCrossClinicView, effectiveClinicFilter, patients, previewStore]);

  const filteredDoctorsForForm = useMemo(() => {
    const clinicId = formValues.clinicId || currentClinicId;
    if (!clinicId) return doctorOptions;
    const list = doctors.filter((item) => item.clinicId === clinicId);
    return list.map((item) => ({ id: item.id, label: item.fullName }));
  }, [currentClinicId, doctorOptions, doctors, formValues.clinicId]);

  const todayCount = useMemo(() => appointments.filter((item) => item.appointmentDate === today).length, [appointments, today]);
  const upcomingCount = useMemo(
    () => appointments.filter((item) => item.appointmentDate > today && !isCancelledStatus(item.status)).length,
    [appointments, today],
  );
  const cancelledCount = useMemo(() => appointments.filter((item) => isCancelledStatus(item.status)).length, [appointments]);
  const uniqueDoctorsCount = useMemo(() => new Set(appointments.map((item) => item.doctorId)).size, [appointments]);

  const manuallySelectableStatuses = appointmentStatusOptions.filter((item) => item.allowManualSelection);

  function clearMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setInfoMessage(null);
  }

  function mergeLockState(items: AppointmentResponseDto[]): AppointmentResponseDto[] {
    return items.map((item) => ({
      ...item,
      isLockedByVisit: item.isLockedByVisit || linkedVisitAppointmentIds.has(item.id),
    }));
  }

  function resolveScope(clinicOptions: OptionItem[], doctorOptionsList: DoctorResponseDto[]) {
    const resolvedClinicId =
      clinicScopeIdFromEnv ||
      (clinicOptions.length > 0 ? clinicOptions[0].id : previewStore.length > 0 ? previewStore[0].clinicId : "");
    const resolvedClinicName =
      clinicOptions.find((item) => item.id === resolvedClinicId)?.label ||
      previewStore.find((item) => item.clinicId === resolvedClinicId)?.clinicName ||
      "غير محددة";

    const resolvedDoctorId =
      currentDoctorIdFromEnv ||
      (isDoctorUser ? doctorOptionsList.find((item) => item.clinicId === resolvedClinicId)?.id ?? "" : "");

    setCurrentClinicId(resolvedClinicId);
    setCurrentClinicName(resolvedClinicName);
    setDoctorScopedId(resolvedDoctorId);

    if (!resolvedClinicId) {
      setInfoMessage("تعذر تحديد نطاق العيادة تلقائياً، سيتم عرض البيانات المتاحة فقط.");
    }
  }

  function buildFilterRequest(currentPage = pageNumber): AppointmentFilterRequest {
    const scopedClinicId =
      effectiveClinicFilter !== "all" ? effectiveClinicFilter : allowCrossClinicView ? undefined : currentClinicId || undefined;

    return {
      doctorId: effectiveDoctorFilter !== "all" ? effectiveDoctorFilter : undefined,
      clinicId: scopedClinicId,
      status: statusFilter !== "all" ? statusFilter : undefined,
      appointmentDate: dateFilter || undefined,
      search: searchFilter.trim() || undefined,
      pageNumber: currentPage,
      pageSize,
    };
  }

  function applyPreviewFilter(source: AppointmentResponseDto[], filter: AppointmentFilterRequest): AppointmentResponseDto[] {
    const normalizedSearch = filter.search?.trim().toLowerCase() ?? "";
    const normalizedDate = normalizeDateOnly(filter.appointmentDate);

    return source.filter((item) => {
      if (filter.doctorId && item.doctorId !== filter.doctorId) return false;
      if (filter.clinicId && item.clinicId !== filter.clinicId) return false;
      if (filter.status && String(item.status) !== filter.status) return false;
      if (normalizedDate && item.appointmentDate !== normalizedDate) return false;
      if (
        normalizedSearch &&
        !item.patientName.toLowerCase().includes(normalizedSearch) &&
        !item.doctorName.toLowerCase().includes(normalizedSearch) &&
        !item.clinicName.toLowerCase().includes(normalizedSearch)
      ) {
        return false;
      }
      return true;
    });
  }

  async function loadLookupData() {
    try {
      const [clinicResult, doctorResult, patientResult] = await Promise.all([
        clinicsApi.getAll(),
        doctorsApi.getAll(),
        patientsApi.getAll(),
      ]);

      const clinicOptions = clinicResult.map((item: ClinicResponseDto) => ({ id: item.id, label: item.clinicName }));
      const patientOptionsLocal = patientResult.map((item: PatientResponseDto) => ({ id: item.id, label: item.fullName }));

      setClinics(clinicOptions);
      setDoctors(doctorResult);
      setPatients(patientOptionsLocal);
      resolveScope(clinicOptions, doctorResult);
    } catch {
      const fallbackClinics = uniqueById(
        previewStore.map((item) => ({
          id: item.clinicId,
          label: item.clinicName,
        })),
      );
      const fallbackPatients = uniqueById(
        [
          ...previewStore.map((item) => ({ id: item.patientId, label: item.patientName })),
          ...Object.values(previewPatientsMap).map((item) => ({ id: item.id, label: item.fullName })),
        ],
      );

      setPatients(fallbackPatients);
      setClinics(fallbackClinics);
      const fakeDoctors: DoctorResponseDto[] = previewStore.map((item) => ({
        id: item.doctorId,
        fullName: item.doctorName,
        phoneNumber: "",
        experienceYears: 0,
        clinicId: item.clinicId,
        clinicName: item.clinicName,
        specialtyId: "",
        specialtyName: "",
      }));
      setDoctors(fakeDoctors);
      resolveScope(fallbackClinics, fakeDoctors);
    }
  }

  async function loadLinkedVisitLocks() {
    try {
      const visits = await patientVisitsApi.getAll();
      const ids = visits
        .map((visit) => visit.appointmentId)
        .filter((value): value is string => Boolean(value))
        .map((value) => value.trim())
        .filter((value) => value.length > 0);
      setLinkedVisitAppointmentIds(new Set(ids));
    } catch {
      setLinkedVisitAppointmentIds(new Set());
    }
  }

  async function loadAppointments(currentPage = pageNumber) {
    setIsLoading(true);
    clearMessages();
    const filter = buildFilterRequest(currentPage);
    try {
      const result = await appointmentsApi.getFilteredPaged(filter);
      const withLocks = mergeLockState(result.items);
      setAppointments(withLocks);
      setTotalCount(result.totalCount);
      setPageNumber(result.pageNumber);
      setIsUsingPreview(false);
    } catch (error) {
      const filtered = applyPreviewFilter(previewStore, filter);
      const start = (filter.pageNumber - 1) * filter.pageSize;
      const paged = filtered.slice(start, start + filter.pageSize);
      setAppointments(mergeLockState(paged));
      setTotalCount(filtered.length);
      setPageNumber(filter.pageNumber);
      setIsUsingPreview(true);
      const message = error instanceof Error ? error.message : "تعذر تحميل المواعيد.";
      setInfoMessage(`تعذر الوصول إلى الباك إند (${message})، تم تحميل بيانات تجريبية لعرض التصميم.`);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadLookupData();
    void loadLinkedVisitLocks();
  }, []);

  useEffect(() => {
    if (isDoctorUser && doctorScopedId && doctorFilter !== doctorScopedId) {
      setDoctorFilter(doctorScopedId);
    }
  }, [doctorScopedId, doctorFilter, isDoctorUser]);

  useEffect(() => {
    if (!allowCrossClinicView && currentClinicId && crossClinicFilter !== currentClinicId) {
      setCrossClinicFilter(currentClinicId);
    }
  }, [allowCrossClinicView, currentClinicId, crossClinicFilter]);

  useEffect(() => {
    void loadAppointments(1);
  }, [effectiveClinicFilter, effectiveDoctorFilter, statusFilter, dateFilter, searchFilter, linkedVisitAppointmentIds, currentClinicId]);

  async function fetchAvailableSlots(doctorId: string, appointmentDate: string, existingId?: string) {
    const normalizedDoctorId = doctorId.trim();
    const normalizedDate = normalizeDateOnly(appointmentDate);
    if (!normalizedDoctorId || !normalizedDate) {
      setAvailableSlots([]);
      return;
    }

    setIsSlotLoading(true);
    setInfoMessage(null);
    try {
      const slots = await appointmentsApi.getAvailableSlots(normalizedDoctorId, normalizedDate);
      setAvailableSlots(slots);
      if (slots.length === 0) setInfoMessage("لا توجد خانات متاحة لهذا الطبيب في التاريخ المحدد.");
      return;
    } catch {
      try {
        const dayOfWeek = getDayOfWeek(normalizedDate);
        if (dayOfWeek === null) {
          setAvailableSlots([]);
          return;
        }

        const schedule = await doctorSchedulesApi.getByDoctorAndDay(normalizedDoctorId, dayOfWeek);
        if (!schedule) {
          setAvailableSlots([]);
          setInfoMessage("لا يوجد دوام مسجل للطبيب في هذا اليوم.");
          return;
        }

        const start = normalizeTimeOnly(schedule.startTime);
        const end = normalizeTimeOnly(schedule.endTime);
        const taken = new Set(
          previewStore
            .filter(
              (item) =>
                item.id !== existingId &&
                item.doctorId === normalizedDoctorId &&
                item.appointmentDate === normalizedDate &&
                !isCancelledStatus(item.status),
            )
            .map((item) => normalizeTimeOnly(item.startTime)),
        );

        const slots: string[] = [];
        let cursor = start;
        while (cursor < end) {
          if (!taken.has(cursor)) slots.push(cursor);
          const [hours, minutes] = cursor.split(":").map(Number);
          const nextTotal = hours * 60 + minutes + 30;
          const next = `${String(Math.floor(nextTotal / 60)).padStart(2, "0")}:${String(nextTotal % 60).padStart(2, "0")}`;
          if (next <= cursor) break;
          cursor = next;
        }

        if (slots.length === 0) {
          const previewSlots = getPreviewAvailableSlots(normalizedDoctorId, normalizedDate);
          setAvailableSlots(previewSlots);
          if (previewSlots.length === 0) setInfoMessage("لا توجد خانات متاحة حالياً لهذا الطبيب في هذا التاريخ.");
        } else {
          setAvailableSlots(slots);
        }
      } catch {
        const previewSlots = getPreviewAvailableSlots(normalizedDoctorId, normalizedDate);
        setAvailableSlots(previewSlots);
        if (previewSlots.length === 0) setInfoMessage("تعذر تحميل الخانات المتاحة. اختر تاريخاً أو طبيباً آخر.");
      }
    } finally {
      setIsSlotLoading(false);
    }
  }

  function resetFilters() {
    if (!isDoctorUser) setDoctorFilter("all");
    if (allowCrossClinicView) setCrossClinicFilter("all");
    setStatusFilter("all");
    setDateFilter("");
    setSearchFilter("");
  }

  async function handleDoctorOrDateChange(nextDoctorId: string, nextDate: string, editingId?: string) {
    setFormValues((prev) => ({
      ...prev,
      doctorId: nextDoctorId,
      appointmentDate: nextDate,
      startTime: "",
    }));
    await fetchAvailableSlots(nextDoctorId, nextDate, editingId);
  }

  function openCreateModal() {
    clearMessages();
    const scopedClinicId = currentClinicId || (allowCrossClinicView && effectiveClinicFilter !== "all" ? effectiveClinicFilter : "");
    if (!scopedClinicId) {
      setErrorMessage("لا يمكن إنشاء موعد قبل تحديد نطاق العيادة.");
      return;
    }

    setFormMode("create");
    setEditTarget(null);
    setFormErrors({});
    setFormValues({
      ...createDefaultAppointmentForm(),
      clinicId: scopedClinicId,
      appointmentDate: today,
      status: "1",
    });
    setAvailableSlots([]);
    setInfoMessage("الموعد الجديد سيتم إنشاؤه داخل نطاق العيادة الحالية تلقائياً.");
  }

  async function openEditModal(item: AppointmentResponseDto) {
    if (item.isLockedByVisit || isCompletedStatus(item.status)) {
      setErrorMessage("لا يمكن تعديل هذا الموعد لأنه مرتبط بزيارة فعلية.");
      return;
    }
    clearMessages();
    setFormMode("edit");
    setEditTarget(item);
    setFormErrors({});
    const nextForm = toFormState(item);
    setFormValues(nextForm);
    await fetchAvailableSlots(nextForm.doctorId, nextForm.appointmentDate, item.id);
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormErrors({});
    setFormValues(createDefaultAppointmentForm());
    setAvailableSlots([]);
  }

  async function openViewModal(id: string) {
    try {
      const full = await appointmentsApi.getById(id);
      setViewTarget(mergeLockState([full])[0]);
    } catch {
      setViewTarget(appointments.find((item) => item.id === id) ?? previewStore.find((item) => item.id === id) ?? null);
    }
  }

  function validateForm(values: AppointmentFormState, slots: string[]): AppointmentFormErrors {
    const errors: AppointmentFormErrors = {};
    if (!values.clinicId.trim()) errors.clinicId = "تعذر تحديد نطاق العيادة.";
    if (!values.doctorId.trim()) errors.doctorId = "اختيار الطبيب مطلوب.";
    if (!values.patientId.trim()) errors.patientId = "اختيار المريض مطلوب.";
    if (!values.appointmentDate.trim()) errors.appointmentDate = "تاريخ الموعد مطلوب.";
    if (!normalizeDateOnly(values.appointmentDate)) errors.appointmentDate = "تاريخ الموعد غير صالح.";
    if (!values.startTime.trim()) errors.startTime = "وقت البداية مطلوب.";
    if (values.startTime.trim() && slots.length > 0 && !slots.includes(normalizeTimeOnly(values.startTime))) {
      errors.startTime = "يجب اختيار وقت من الخانات المتاحة.";
    }

    if (formMode === "edit") {
      const chosenStatus = parseStatusValue(values.status);
      if (isCompletedStatus(chosenStatus)) errors.status = "لا يمكن تعيين حالة مكتمل يدوياً من هذه الشاشة.";
    }

    if (values.notes.trim().length > appointmentValidationLimits.notes) {
      errors.notes = `الحد الأقصى للملاحظات ${appointmentValidationLimits.notes} حرف.`;
    }

    const doctor = doctors.find((item) => item.id === values.doctorId.trim());
    if (doctor && values.clinicId.trim() && doctor.clinicId !== values.clinicId.trim()) {
      errors.doctorId = "هذا الطبيب غير مرتبط بالعيادة الحالية.";
    }
    return errors;
  }

  function nextPreviewId() {
    return `appt-preview-${Date.now()}`;
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (!isFormOpen) return;

    const errors = validateForm(formValues, availableSlots);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (isSubmitting) return;

    setIsSubmitting(true);
    clearMessages();
    try {
      if (formMode === "create") {
        const payload = toCreatePayload(formValues);
        const created = await appointmentsApi.create(payload);
        setSuccessMessage("تم إنشاء الموعد بنجاح.");
        if (isUsingPreview) {
          const doctorLabel = doctors.find((item) => item.id === payload.doctorId)?.fullName ?? "غير محدد";
          const patientLabel = patients.find((item) => item.id === payload.patientId)?.label ?? "غير محدد";
          const clinicLabel = clinics.find((item) => item.id === payload.clinicId)?.label ?? "غير محدد";
          setPreviewStore((prev) => [
            {
              id: created?.id ?? nextPreviewId(),
              doctorId: payload.doctorId,
              doctorName: doctorLabel,
              patientId: payload.patientId,
              patientName: patientLabel,
              clinicId: payload.clinicId,
              clinicName: clinicLabel,
              appointmentDate: payload.appointmentDate,
              startTime: payload.startTime,
              status: 1,
              notes: payload.notes ?? "",
              cancellationReason: "",
              patientVisitId: null,
              isLockedByVisit: false,
            },
            ...prev,
          ]);
        }
      } else if (editTarget) {
        const payload = toUpdatePayload(formValues);
        await appointmentsApi.update(editTarget.id, payload);
        setSuccessMessage("تم تحديث الموعد بنجاح.");
        if (isUsingPreview) {
          setPreviewStore((prev) =>
            prev.map((item) =>
              item.id === editTarget.id
                ? {
                    ...item,
                    ...payload,
                    notes: payload.notes ?? "",
                  }
                : item,
            ),
          );
        }
      }

      closeFormModal();
      await loadAppointments(1);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حفظ الموعد.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    if (cancelTarget.isLockedByVisit || isCompletedStatus(cancelTarget.status)) {
      setErrorMessage("لا يمكن إلغاء موعد مرتبط بزيارة فعلية.");
      return;
    }
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelReasonError("سبب الإلغاء مطلوب.");
      return;
    }
    if (reason.length > appointmentValidationLimits.cancellationReason) {
      setCancelReasonError(`الحد الأقصى ${appointmentValidationLimits.cancellationReason} حرف.`);
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    setCancelReasonError("");
    clearMessages();
    try {
      const payload: AppointmentCancelDto = { cancellationReason: reason };
      await appointmentsApi.cancel(cancelTarget.id, payload);
      if (isUsingPreview) {
        setPreviewStore((prev) =>
          prev.map((item) =>
            item.id === cancelTarget.id
              ? {
                  ...item,
                  status: 4,
                  cancellationReason: reason,
                }
              : item,
          ),
        );
      }
      setCancelTarget(null);
      setCancelReason("");
      setSuccessMessage("تم إلغاء الموعد بنجاح.");
      await loadAppointments(1);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر إلغاء الموعد.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.isLockedByVisit || isCompletedStatus(deleteTarget.status)) {
      setErrorMessage("لا يمكن حذف موعد مرتبط بزيارة فعلية.");
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    clearMessages();
    try {
      await appointmentsApi.remove(deleteTarget.id);
      if (isUsingPreview) setPreviewStore((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف الموعد.");
      await loadAppointments(1);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الموعد.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function printAppointment(item: AppointmentResponseDto) {
    const printWindow = window.open("", "_blank", "width=860,height=900");
    if (!printWindow) {
      setErrorMessage("تعذر فتح نافذة الطباعة.");
      return;
    }

    const html = `
      <!doctype html>
      <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"/><title>ملخص موعد</title></head>
        <body style="font-family:Arial,sans-serif;margin:24px;color:#0b1526">
          <h1>ملخص موعد</h1>
          <p>المريض: ${item.patientName}</p>
          <p>الطبيب: ${item.doctorName}</p>
          <p>العيادة: ${item.clinicName}</p>
          <p>تاريخ الموعد: ${item.appointmentDate}</p>
          <p>وقت البداية: ${item.startTime}</p>
          <p>الحالة: ${getStatusLabel(item.status)}</p>
          <p>الملاحظات: ${item.notes || "—"}</p>
          <p>سبب الإلغاء: ${item.cancellationReason || "—"}</p>
        </body>
      </html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  return (
    <div className="page appointmentsPage pageDataTable pageWide w-full space-y-2 px-0.5 lg:px-1">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
      <div className="pageHeader !rounded-none !border-0 !bg-transparent !p-4 lg:!p-5 !shadow-none">
        <div>
          <h1 className="pageHeaderTitle">المواعيد</h1>
          <div className="pageHeaderSub">إدارة مواعيد العيادة ضمن نطاق المستخدم الحالي لضمان دقة التشغيل.</div>
        </div>
        <div className="pageHeaderActions">
          {!isDoctorUser ? (
            <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
              + إضافة موعد
            </button>
          ) : null}
        </div>
      </div>
      </section>

      <div className="alert alertInfo !mb-0 !rounded-xl !py-2.5">
        نطاق العمل الحالي: <strong>{currentClinicName}</strong>.{" "}
        {isDoctorUser ? "حساب الطبيب يعرض مواعيد الطبيب الحالي فقط." : "إنشاء الموعد يتم تلقائياً داخل هذه العيادة."}
        {isUsingPreview ? " (بيانات تجريبية)" : ""}
        <span className="mr-2 inline-flex rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700">
          العيادة الحالية: {currentClinicName}
        </span>
      </div>

     <div className="toolbarCard appointmentsToolbar !rounded-xl !border-slate-200 !bg-white !p-3 !shadow-[0_8px_18px_rgba(15,23,42,0.06)]">
  <div className="flex w-full flex-wrap items-end gap-2 xl:flex-nowrap">
    <label className="toolbarField flex-none basis-full md:basis-[calc(40%-0.25rem)] xl:basis-auto xl:w-[280px]">
      <span>بحث</span>
      <input
        className="!h-11 !w-full !rounded-xl !border !border-slate-300 !bg-white !text-slate-800 !shadow-sm !outline-none !placeholder:text-slate-500 hover:!border-slate-400 focus:!border-cyan-500 focus:!ring-2 focus:!ring-cyan-100"
        value={searchFilter}
        onChange={(event) => setSearchFilter(event.target.value)}
        placeholder="ابحث بالمريض أو الطبيب..."
      />
    </label>

    <label className="toolbarField mr-6 flex-none basis-full md:basis-[calc(50%-0.25rem)] xl:basis-auto xl:w-[240px]">
      <span>الطبيب</span>
      <select
        className="!h-11 !w-full !rounded-xl !border !border-slate-300 !bg-white !text-slate-800 !shadow-sm !outline-none hover:!border-slate-400 focus:!border-cyan-500 focus:!ring-2 focus:!ring-cyan-100"
        value={effectiveDoctorFilter}
        onChange={(event) => setDoctorFilter(event.target.value)}
        disabled={isDoctorUser}
      >
        <option value="all">كل الأطباء في العيادة</option>
        {doctorOptions.map((doctor) => (
          <option key={doctor.id} value={doctor.id}>
            {doctor.label}
          </option>
        ))}
      </select>
    </label>

    <label className="toolbarField flex-none basis-full md:basis-[calc(50%-0.25rem)] xl:basis-auto xl:w-[170px]">
      <span>الحالة</span>
      <select
        className="!h-11 !w-full !rounded-xl !border !border-slate-300 !bg-white !text-slate-800 !shadow-sm !outline-none hover:!border-slate-400 focus:!border-cyan-500 focus:!ring-2 focus:!ring-cyan-100"
        value={statusFilter}
        onChange={(event) => setStatusFilter(event.target.value)}
      >
        <option value="all">كل الحالات</option>
        {appointmentStatusOptions.map((status) => (
          <option key={status.value} value={String(status.value)}>
            {status.label}
          </option>
        ))}
      </select>
    </label>

    <label className="toolbarField flex-none basis-full md:basis-[calc(50%-0.25rem)] xl:basis-auto xl:w-[190px]">
      <span>التاريخ</span>
      <input
        className="!h-11 !w-full !rounded-xl !border !border-slate-300 !bg-white !text-slate-800 !shadow-sm !outline-none hover:!border-slate-400 focus:!border-cyan-500 focus:!ring-2 focus:!ring-cyan-100"
        type="date"
        value={dateFilter}
        onChange={(event) => setDateFilter(event.target.value)}
      />
    </label>

    {allowCrossClinicView ? (
      <label className="toolbarField flex-none basis-full md:basis-[calc(50%-0.25rem)] xl:basis-auto xl:w-[220px]">
        <span>تحويل النطاق (إداري)</span>
        <select
          className="!h-11 !w-full !rounded-xl !border !border-slate-300 !bg-white !text-slate-800 !shadow-sm !outline-none hover:!border-slate-400 focus:!border-cyan-500 focus:!ring-2 focus:!ring-cyan-100"
          value={crossClinicFilter}
          onChange={(event) => setCrossClinicFilter(event.target.value)}
        >
          <option value="all">كل العيادات</option>
          {clinics.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
    ) : null}

    <div className="flex flex-none basis-full items-end gap-2 md:basis-auto xl:ms-auto xl:self-end">
      <button
        className="button buttonSecondary !h-11 !min-w-[84px] !px-3"
        type="button"
        onClick={() => void loadAppointments(1)}
        disabled={isLoading}
      >
        تحديث
      </button>
      <button
        className="button buttonSecondary !h-11 !min-w-[104px] !px-3"
        type="button"
        onClick={resetFilters}
      >
        إعادة ضبط
      </button>
    </div>
  </div>
</div>

      <div className="summaryRow !gap-2.5">
        <div className="miniStat !min-h-[88px] !rounded-xl !border-slate-200 !bg-white !shadow-[0_6px_14px_rgba(15,23,42,0.05)]">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي المواعيد</div>
            <div className="miniStatIcon">📅</div>
          </div>
          <div className="miniStatValue">{totalCount}</div>
        </div>
        <div className="miniStat !min-h-[88px] !rounded-xl !border-slate-200 !bg-white !shadow-[0_6px_14px_rgba(15,23,42,0.05)]">
          <div className="miniStatTop">
            <div className="miniStatLabel">مواعيد اليوم</div>
            <div className="miniStatIcon">🕒</div>
          </div>
          <div className="miniStatValue">{todayCount}</div>
        </div>
        <div className="miniStat !min-h-[88px] !rounded-xl !border-slate-200 !bg-white !shadow-[0_6px_14px_rgba(15,23,42,0.05)]">
          <div className="miniStatTop">
            <div className="miniStatLabel">المواعيد القادمة</div>
            <div className="miniStatIcon">⏭️</div>
          </div>
          <div className="miniStatValue">{upcomingCount}</div>
        </div>
        <div className="miniStat !min-h-[88px] !rounded-xl !border-slate-200 !bg-white !shadow-[0_6px_14px_rgba(15,23,42,0.05)]">
          <div className="miniStatTop">
            <div className="miniStatLabel">المواعيد الملغاة</div>
            <div className="miniStatIcon">🚫</div>
          </div>
          <div className="miniStatValue">{cancelledCount}</div>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo !rounded-xl !py-2.5">{infoMessage}</div> : null}
      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard appointmentsPanelCard !rounded-2xl !border-slate-300 !shadow-[0_12px_30px_rgba(15,23,42,0.09)]">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة المواعيد</div>
            <div className="panelSub">تمت تصفية النتائج وفق نطاق العيادة الحالي لتجربة أكثر أماناً وسرعة.</div>
          </div>
          <div className="paginationBlock">
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber <= 1 || isLoading}
              onClick={() => void loadAppointments(pageNumber - 1)}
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
              onClick={() => void loadAppointments(pageNumber + 1)}
            >
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل المواعيد...</div>
        ) : appointments.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد مواعيد مطابقة للفلاتر الحالية.</div>
            <div className="emptyStateSub">يمكنك إضافة موعد جديد أو إعادة ضبط الفلاتر.</div>
            <div className="formActions">
              {!isDoctorUser ? (
                <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                  + إضافة موعد
                </button>
              ) : null}
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table appointmentsTable overflow-x-auto border-slate-300 bg-white p-1 shadow-[0_8px_16px_rgba(15,23,42,0.05)]">
            <div className="tableRow tableHead appointmentsTableHead !border-slate-400/60 !border-b-2 !bg-[#E2E8F0] !text-slate-900 !font-extrabold shadow-none">
              <div>المريض</div>
              <div>الطبيب</div>
              <div>العيادة</div>
              <div>تاريخ الموعد</div>
              <div>وقت البداية</div>
              <div>الحالة</div>
              <div>الملاحظات</div>
              <div>الإجراءات</div>
            </div>
            {appointments.map((item) => {
              const locked = item.isLockedByVisit || isCompletedStatus(item.status);
              return (
                <div className="tableRow appointmentsTableRow" key={item.id}>
                  <div className="cellMain">{item.patientName}</div>
                  <div className="cellMuted">{item.doctorName}</div>
                  <div className="cellMuted">{item.clinicName}</div>
                  <div className="cellMuted dateCell">{item.appointmentDate}</div>
                  <div className="cellMuted timeCell">{formatTimeDisplay(item.startTime)}</div>
                  <div className="statusCell">
                    <span className={`badge statusBadge ${getStatusBadgeClass(item.status)}`}>{getStatusLabel(item.status)}</span>
                  </div>
                  <div className="cellMuted lineClamp2">{item.notes || "—"}</div>
                  <div className="actionsCell">
                    <ActionButtonsGroup>
                      <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(item.id)} />
                      <ActionIconButton action="edit" label="تعديل" disabled={locked || isDoctorUser} onClick={() => void openEditModal(item)} />
                      <ActionIconButton
                        action="cancel"
                        label="إلغاء الموعد"
                        disabled={locked || isCancelledStatus(item.status) || isDoctorUser}
                        onClick={() => {
                          setCancelTarget(item);
                          setCancelReason("");
                          setCancelReasonError("");
                        }}
                      />
                      <ActionIconButton action="delete" label="حذف" disabled={locked || isDoctorUser} onClick={() => setDeleteTarget(item)} />
                    </ActionButtonsGroup>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isFormOpen ? (
        <div className="modalBackdrop">
          <div className="modalCard appointmentFormModal" role="dialog" aria-modal="true" aria-label="نموذج الموعد">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل الموعد" : "إضافة موعد جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <div className="appointmentFormScroll">
              <form className="clinicFormGrid appointmentFormGrid" onSubmit={submitForm}>
                <label className="fieldBlock">
                  <span>العيادة (نطاق الحساب)</span>
                  <input value={clinics.find((item) => item.id === formValues.clinicId)?.label ?? currentClinicName} readOnly />
                  {formErrors.clinicId ? <small>{formErrors.clinicId}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>الطبيب</span>
                  <select
                    value={formValues.doctorId}
                    onChange={(event) => void handleDoctorOrDateChange(event.target.value, formValues.appointmentDate, editTarget?.id)}
                  >
                    <option value="">اختر الطبيب</option>
                    {filteredDoctorsForForm.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.doctorId ? <small>{formErrors.doctorId}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>المريض</span>
                  <select value={formValues.patientId} onChange={(event) => setFormValues((prev) => ({ ...prev, patientId: event.target.value }))}>
                    <option value="">اختر المريض</option>
                    {patientOptions.map((item) => (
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
                    onChange={(event) => void handleDoctorOrDateChange(formValues.doctorId, event.target.value, editTarget?.id)}
                  />
                  {formErrors.appointmentDate ? <small>{formErrors.appointmentDate}</small> : null}
                </label>

                <label className="fieldBlock">
                  <span>وقت البداية (من الخانات المتاحة)</span>
                  <select
                    value={formValues.startTime}
                    onChange={(event) => setFormValues((prev) => ({ ...prev, startTime: event.target.value }))}
                    disabled={isSlotLoading || !formValues.doctorId || !formValues.appointmentDate}
                  >
                    <option value="">
                      {isSlotLoading ? "جاري تحميل الخانات..." : availableSlots.length > 0 ? "اختر وقت البداية" : "لا توجد خانات متاحة"}
                    </option>
                    {availableSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  {formErrors.startTime ? <small>{formErrors.startTime}</small> : null}
                </label>

                {!isSlotLoading && formValues.doctorId && formValues.appointmentDate && availableSlots.length === 0 ? (
                  <div className="alert alertWarning fullWidth">
                    لا توجد خانات متاحة حالياً. جرّب تغيير الطبيب أو تاريخ الموعد.
                  </div>
                ) : null}

                {!isSlotLoading && formValues.doctorId && formValues.appointmentDate && availableSlots.length > 0 ? (
                  <div className="alert alertInfo fullWidth">الخانات المتاحة حالياً: {availableSlots.length} خانة.</div>
                ) : null}

                {formMode === "edit" ? (
                  <label className="fieldBlock">
                    <span>الحالة</span>
                    <select value={formValues.status} onChange={(event) => setFormValues((prev) => ({ ...prev, status: event.target.value }))}>
                      {manuallySelectableStatuses.map((status) => (
                        <option key={status.value} value={String(status.value)}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                    {formErrors.status ? <small>{formErrors.status}</small> : null}
                  </label>
                ) : null}

                <label className="fieldBlock fullWidth">
                  <span>ملاحظات</span>
                  <textarea
                    rows={4}
                    value={formValues.notes}
                    onChange={(event) => setFormValues((prev) => ({ ...prev, notes: event.target.value }))}
                  />
                  {formErrors.notes ? <small>{formErrors.notes}</small> : null}
                </label>

                {formMode === "create" ? (
                  <div className="alert alertInfo fullWidth">حالة الموعد تُضبط تلقائياً عند الإنشاء وفق إعدادات النظام (Pending/مجدول).</div>
                ) : null}

                <div className="alert alertInfo fullWidth">
                  يتم عرض الخانات الزمنية اعتماداً على دوام الطبيب داخل نفس العيادة وبفواصل 30 دقيقة.
                </div>

                <div className="formActions fullWidth appointmentDialogFooter">
                  <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                    إلغاء
                  </button>
                  <ActionTextButton
                    action={formMode === "edit" ? "update" : "save"}
                    type="submit"
                    disabled={isSubmitting}
                    loading={isSubmitting}
                    loadingLabel="جاري الحفظ..."
                    label={formMode === "edit" ? "تحديث الموعد" : "إنشاء الموعد"}
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {viewTarget ? (
        <div className="modalBackdrop">
          <div className="modalCard appointmentViewModal" role="dialog" aria-modal="true" aria-label="تفاصيل الموعد">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل الموعد</div>
              <div className="appointmentDetailsHeaderActions">
                <ActionTextButton action="print" label="طباعة" onClick={() => printAppointment(viewTarget)} />
                <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                  إغلاق
                </button>
              </div>
            </div>

            <div className="detailsList">
              <div>
                <strong>المريض:</strong> {viewTarget.patientName}
              </div>
              <div>
                <strong>الطبيب:</strong> {viewTarget.doctorName}
              </div>
              <div>
                <strong>العيادة:</strong> {viewTarget.clinicName}
              </div>
              <div>
                <strong>تاريخ الموعد:</strong> <span className="dateCell">{viewTarget.appointmentDate}</span>
              </div>
              <div>
                <strong>وقت البداية:</strong> <span className="timeCell">{formatTimeDisplay(viewTarget.startTime)}</span>
              </div>
              <div>
                <strong>الحالة:</strong> <span className={`badge ${getStatusBadgeClass(viewTarget.status)}`}>{getStatusLabel(viewTarget.status)}</span>
              </div>
              <div>
                <strong>ملاحظات:</strong> {viewTarget.notes || "—"}
              </div>
              <div>
                <strong>سبب الإلغاء:</strong> {viewTarget.cancellationReason || "—"}
              </div>
              {viewTarget.isLockedByVisit ? (
                <div className="alert alertWarning">هذا الموعد مرتبط بزيارة مريض فعلية، لذلك تم قفل التعديل/الإلغاء/الحذف.</div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {cancelTarget ? (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="إلغاء الموعد">
            <div className="modalHeader">
              <div className="panelTitle">إلغاء الموعد</div>
            </div>
            <div className="pageHeaderSub">
              لإلغاء موعد <strong>{cancelTarget.patientName}</strong> يجب إدخال سبب واضح.
            </div>
            <label className="fieldBlock">
              <span>سبب الإلغاء</span>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(event) => {
                  setCancelReason(event.target.value);
                  if (cancelReasonError) setCancelReasonError("");
                }}
              />
              {cancelReasonError ? <small>{cancelReasonError}</small> : null}
            </label>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setCancelTarget(null)}>
                إلغاء
              </button>
              <ActionTextButton
                action="cancel"
                label="تأكيد إلغاء الموعد"
                disabled={isSubmitting}
                loading={isSubmitting}
                loadingLabel="جاري الإلغاء..."
                onClick={() => void confirmCancel()}
              />
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="حذف الموعد">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف الموعد</div>
            </div>
            <div className="pageHeaderSub">
              سيتم حذف موعد المريض <strong>{deleteTarget.patientName}</strong> بتاريخ{" "}
              <strong className="dateCell">{deleteTarget.appointmentDate}</strong>.
            </div>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setDeleteTarget(null)}>
                إلغاء
              </button>
              <ActionTextButton
                action="delete"
                label="تأكيد الحذف"
                disabled={isSubmitting}
                loading={isSubmitting}
                loadingLabel="جاري الحذف..."
                onClick={() => void confirmDelete()}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="badge badgeNeutral">عدد الأطباء الظاهرين ضمن النطاق الحالي: {uniqueDoctorsCount}</div>
    </div>
  );
}
