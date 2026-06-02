import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { previewPatientVisits, previewPatientsMap } from "../data/patientVisitsPreview";
import AttachmentDraftField from "../components/common/AttachmentDraftField";
import AttachmentSection, { type AttachmentSeedItem } from "../components/common/AttachmentSection";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";
import type { AttachmentItem } from "../types/attachment";
import type { ClinicResponseDto } from "../types/clinic";
import type { DoctorResponseDto } from "../types/doctor";
import type { PatientResponseDto } from "../types/patient";
import type {
  PatientVisitFilterRequest,
  PatientVisitFormErrors,
  PatientVisitFormState,
  PatientVisitResponseDto,
  PatientVisitUpsertDto,
} from "../types/patientVisit";
import {
  emptyPatientVisitForm,
  getLatestVisit,
  getNearestFollowUpDate,
  isFollowUpDateValid,
  normalizeDateOnly,
  patientVisitValidationLimits,
  toBackendDateStart,
} from "../types/patientVisit";
import { getEntityAttachments, removeEntityAttachments, setEntityAttachments } from "../utils/attachmentStore";

const pageSize = 15;

type OptionItem = {
  id: string;
  label: string;
};

function getTodayDateOnly(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildVisitAttachmentSeed(visit: PatientVisitResponseDto | null): AttachmentSeedItem[] {
  if (!visit) return [];
  return [
    {
      id: `${visit.id}-att-1`,
      fileName: "وصفة-طبية.pdf",
      fileType: "pdf",
      fileSize: "390 KB",
      uploadedAt: visit.visitDate || getTodayDateOnly(),
      uploadedBy: "الطبيب المعالج",
      description: "وصفة دوائية مرتبطة بزيارة المريض.",
      source: "demo",
    },
    {
      id: `${visit.id}-att-2`,
      fileName: "نتيجة-مختبر.png",
      fileType: "image",
      fileSize: "520 KB",
      uploadedAt: visit.visitDate || getTodayDateOnly(),
      uploadedBy: "قسم المختبر",
      description: "نتائج فحوصات مخبرية بعد الزيارة.",
      source: "demo",
    },
    {
      id: `${visit.id}-att-3`,
      fileName: "أشعة-صدر.jpg",
      fileType: "image",
      fileSize: "810 KB",
      uploadedAt: visit.visitDate || getTodayDateOnly(),
      uploadedBy: "قسم الأشعة",
      description: "صورة أشعة مرتبطة بخطة التشخيص.",
      source: "demo",
    },
    {
      id: `${visit.id}-att-4`,
      fileName: "متابعة-بعد-الزيارة.pdf",
      fileType: "pdf",
      fileSize: "280 KB",
      uploadedAt: getTodayDateOnly(),
      uploadedBy: "الاستقبال",
      description: "مستند متابعة لاحقة للمريض.",
      source: "demo",
    },
  ];
}

function cleanOptionalText(value: string): string {
  return value.trim();
}

function toFormState(visit: PatientVisitResponseDto): PatientVisitFormState {
  return {
    patientId: visit.patientId,
    doctorId: visit.doctorId,
    clinicId: visit.clinicId,
    appointmentId: visit.appointmentId ?? "",
    visitDate: normalizeDateOnly(visit.visitDate),
    chiefComplaint: visit.chiefComplaint,
    diagnosis: visit.diagnosis,
    treatmentPlan: visit.treatmentPlan,
    prescription: visit.prescription,
    notes: visit.notes,
    followUpDate: normalizeDateOnly(visit.followUpDate),
  };
}

function toPayload(values: PatientVisitFormState): PatientVisitUpsertDto {
  return {
    patientId: values.patientId.trim(),
    doctorId: values.doctorId.trim(),
    clinicId: values.clinicId.trim(),
    appointmentId: values.appointmentId.trim() ? values.appointmentId.trim() : null,
    visitDate: toBackendDateStart(values.visitDate),
    chiefComplaint: values.chiefComplaint.trim(),
    diagnosis: cleanOptionalText(values.diagnosis) || null,
    treatmentPlan: cleanOptionalText(values.treatmentPlan) || null,
    prescription: cleanOptionalText(values.prescription) || null,
    notes: cleanOptionalText(values.notes) || null,
    followUpDate: values.followUpDate.trim() ? toBackendDateStart(values.followUpDate) : null,
  };
}

function validateForm(values: PatientVisitFormState): PatientVisitFormErrors {
  const errors: PatientVisitFormErrors = {};
  const today = getTodayDateOnly();

  if (!values.patientId.trim()) errors.patientId = "اختيار المريض مطلوب.";
  if (!values.doctorId.trim()) errors.doctorId = "اختيار الطبيب مطلوب.";
  if (!values.clinicId.trim()) errors.clinicId = "اختيار العيادة مطلوب.";

  if (!values.visitDate.trim()) errors.visitDate = "تاريخ الزيارة مطلوب.";
  else if (!normalizeDateOnly(values.visitDate)) errors.visitDate = "تاريخ الزيارة غير صالح.";
  else if (values.visitDate > today) errors.visitDate = "لا يمكن أن يكون تاريخ الزيارة في المستقبل.";

  if (!values.chiefComplaint.trim()) errors.chiefComplaint = "الأعراض الحالية مطلوبة.";
  else if (values.chiefComplaint.trim().length > patientVisitValidationLimits.chiefComplaint)
    errors.chiefComplaint = `الحد الأقصى ${patientVisitValidationLimits.chiefComplaint} حرف.`;

  if (values.diagnosis.trim().length > patientVisitValidationLimits.diagnosis)
    errors.diagnosis = `الحد الأقصى ${patientVisitValidationLimits.diagnosis} حرف.`;

  if (values.treatmentPlan.trim().length > patientVisitValidationLimits.treatmentPlan)
    errors.treatmentPlan = `الحد الأقصى ${patientVisitValidationLimits.treatmentPlan} حرف.`;

  if (values.prescription.trim().length > patientVisitValidationLimits.prescription)
    errors.prescription = `الحد الأقصى ${patientVisitValidationLimits.prescription} حرف.`;

  if (values.notes.trim().length > patientVisitValidationLimits.notes)
    errors.notes = `الحد الأقصى ${patientVisitValidationLimits.notes} حرف.`;

  if (values.followUpDate.trim() && !normalizeDateOnly(values.followUpDate))
    errors.followUpDate = "تاريخ المراجعة القادمة غير صالح.";
  else if (values.followUpDate.trim() && !isFollowUpDateValid(values.visitDate, values.followUpDate))
    errors.followUpDate = "يجب أن يكون تاريخ المراجعة القادمة بعد أو يساوي تاريخ الزيارة.";

  return errors;
}

function uniqueOptionsFromVisits(
  visits: PatientVisitResponseDto[],
  idField: "patientId" | "doctorId" | "clinicId",
  labelField: "patientName" | "doctorName" | "clinicName",
): OptionItem[] {
  const map = new Map<string, string>();
  visits.forEach((visit) => {
    const id = visit[idField];
    const label = visit[labelField];
    if (id && label && !map.has(id)) map.set(id, label);
  });
  return [...map.entries()].map(([id, label]) => ({ id, label }));
}

export default function PatientVisitsPage() {
  const [searchParams] = useSearchParams();
  const patientIdFromRoute = searchParams.get("patientId")?.trim() ?? "";

  const [patients, setPatients] = useState<OptionItem[]>([]);
  const [doctors, setDoctors] = useState<OptionItem[]>([]);
  const [clinics, setClinics] = useState<OptionItem[]>([]);

  const [visits, setVisits] = useState<PatientVisitResponseDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [usingPreview, setUsingPreview] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [attachmentRefreshKey, setAttachmentRefreshKey] = useState(0);

  const [patientFilter, setPatientFilter] = useState(patientIdFromRoute || "all");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [clinicFilter, setClinicFilter] = useState("all");
  const [fromDateFilter, setFromDateFilter] = useState("");
  const [toDateFilter, setToDateFilter] = useState("");
  const [complaintFilter, setComplaintFilter] = useState("");
  const [diagnosisFilter, setDiagnosisFilter] = useState("");

  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<PatientVisitFormState>(emptyPatientVisitForm());
  const [formErrors, setFormErrors] = useState<PatientVisitFormErrors>({});
  const [formAttachments, setFormAttachments] = useState<AttachmentItem[]>([]);
  const [editTarget, setEditTarget] = useState<PatientVisitResponseDto | null>(null);
  const [viewTarget, setViewTarget] = useState<PatientVisitResponseDto | null>(null);
  const [inlineAttachmentVisit, setInlineAttachmentVisit] = useState<PatientVisitResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PatientVisitResponseDto | null>(null);

  const isFormOpen = formMode !== null;
  const hasActiveFilters =
    patientFilter !== "all" ||
    doctorFilter !== "all" ||
    clinicFilter !== "all" ||
    fromDateFilter.trim().length > 0 ||
    toDateFilter.trim().length > 0 ||
    complaintFilter.trim().length > 0 ||
    diagnosisFilter.trim().length > 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const latestVisit = useMemo(() => getLatestVisit(visits), [visits]);
  const nearestFollowUpDate = useMemo(() => getNearestFollowUpDate(visits, getTodayDateOnly()), [visits]);
  const uniquePatientsCount = useMemo(() => new Set(visits.map((visit) => visit.patientId)).size, [visits]);
  const upcomingFollowUps = useMemo(
    () => visits.filter((visit) => visit.followUpDate && visit.followUpDate >= getTodayDateOnly()).length,
    [visits],
  );
  const visitAttachmentSeed = useMemo<AttachmentSeedItem[]>(() => {
    if (!viewTarget) return [];
    const stored = getEntityAttachments("visit", viewTarget.id);
    if (stored.length > 0) return stored;
    return buildVisitAttachmentSeed(viewTarget);
  }, [viewTarget, attachmentRefreshKey]);
  const inlineVisitAttachmentSeed = useMemo<AttachmentSeedItem[]>(() => {
    if (!inlineAttachmentVisit) return [];
    const stored = getEntityAttachments("visit", inlineAttachmentVisit.id);
    if (stored.length > 0) return stored;
    return buildVisitAttachmentSeed(inlineAttachmentVisit);
  }, [inlineAttachmentVisit, attachmentRefreshKey]);

  const patientOptions = useMemo(() => {
    const fromVisits = uniqueOptionsFromVisits(visits, "patientId", "patientName");
    const map = new Map<string, string>();
    [...patients, ...fromVisits].forEach((option) => {
      if (!map.has(option.id)) map.set(option.id, option.label);
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [patients, visits]);

  const doctorOptions = useMemo(() => {
    const fromVisits = uniqueOptionsFromVisits(visits, "doctorId", "doctorName");
    const map = new Map<string, string>();
    [...doctors, ...fromVisits].forEach((option) => {
      if (!map.has(option.id)) map.set(option.id, option.label);
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [doctors, visits]);

  const clinicOptions = useMemo(() => {
    const fromVisits = uniqueOptionsFromVisits(visits, "clinicId", "clinicName");
    const map = new Map<string, string>();
    [...clinics, ...fromVisits].forEach((option) => {
      if (!map.has(option.id)) map.set(option.id, option.label);
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [clinics, visits]);

  function toFilterRequest(currentPage = pageNumber): PatientVisitFilterRequest | null {
    if (fromDateFilter && toDateFilter && fromDateFilter > toDateFilter) {
      setErrorMessage("تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية.");
      return null;
    }

    return {
      patientId: patientFilter !== "all" ? patientFilter : undefined,
      doctorId: doctorFilter !== "all" ? doctorFilter : undefined,
      clinicId: clinicFilter !== "all" ? clinicFilter : undefined,
      fromDate: fromDateFilter || undefined,
      toDate: toDateFilter || undefined,
      chiefComplaint: complaintFilter.trim() || undefined,
      diagnosis: diagnosisFilter.trim() || undefined,
      pageNumber: currentPage,
      pageSize,
    };
  }

  function applyPreviewFilter(items: PatientVisitResponseDto[], filter: PatientVisitFilterRequest): PatientVisitResponseDto[] {
    const normalizedComplaint = (filter.chiefComplaint ?? "").toLowerCase();
    const normalizedDiagnosis = (filter.diagnosis ?? "").toLowerCase();
    return items.filter((visit) => {
      if (filter.patientId && visit.patientId !== filter.patientId) return false;
      if (filter.doctorId && visit.doctorId !== filter.doctorId) return false;
      if (filter.clinicId && visit.clinicId !== filter.clinicId) return false;
      if (filter.fromDate && visit.visitDate < filter.fromDate) return false;
      if (filter.toDate && visit.visitDate > filter.toDate) return false;
      if (normalizedComplaint && !visit.chiefComplaint.toLowerCase().includes(normalizedComplaint)) return false;
      if (normalizedDiagnosis && !visit.diagnosis.toLowerCase().includes(normalizedDiagnosis)) return false;
      return true;
    });
  }

  async function loadOptions() {
    try {
      const [patientsResult, doctorsResult, clinicsResult] = await Promise.all([
        patientsApi.getAll(),
        doctorsApi.getAll(),
        clinicsApi.getAll(),
      ]);

      setPatients(
        patientsResult.map((patient: PatientResponseDto) => ({
          id: patient.id,
          label: patient.fullName,
        })),
      );
      setDoctors(
        doctorsResult.map((doctor: DoctorResponseDto) => ({
          id: doctor.id,
          label: doctor.fullName,
        })),
      );
      setClinics(
        clinicsResult.map((clinic: ClinicResponseDto) => ({
          id: clinic.id,
          label: clinic.clinicName,
        })),
      );
    } catch {
      setPatients(Object.values(previewPatientsMap).map((patient) => ({ id: patient.id, label: patient.fullName })));
      setDoctors(uniqueOptionsFromVisits(previewPatientVisits, "doctorId", "doctorName"));
      setClinics(uniqueOptionsFromVisits(previewPatientVisits, "clinicId", "clinicName"));
    }
  }

  async function loadVisits(currentPage = pageNumber) {
    setIsLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);

    const filter = toFilterRequest(currentPage);
    if (!filter) {
      setIsLoading(false);
      return;
    }

    try {
      const result = await patientVisitsApi.getFilteredPaged(filter);
      setVisits(result.items);
      setTotalCount(result.totalCount);
      setPageNumber(result.pageNumber);
      setUsingPreview(false);
      if (patientIdFromRoute) {
        const selectedPatient = patientOptions.find((item) => item.id === patientIdFromRoute)?.label ?? "المريض المحدد";
        setInfoMessage(`تم تطبيق فلتر المريض تلقائيًا: ${selectedPatient}`);
      }
    } catch (error) {
      const fallbackItems = applyPreviewFilter(previewPatientVisits, filter);
      const start = (filter.pageNumber - 1) * filter.pageSize;
      const paged = fallbackItems.slice(start, start + filter.pageSize);
      setVisits(paged);
      setTotalCount(fallbackItems.length);
      setPageNumber(filter.pageNumber);
      setUsingPreview(true);
      const message = error instanceof Error ? error.message : "تعذر تحميل زيارات المرضى.";
      setInfoMessage(`تعذر الوصول للباك إند (${message})، تم تحميل بيانات تجريبية لعرض التصميم.`);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadOptions();
  }, []);

  useEffect(() => {
    void loadVisits(1);
  }, [patientFilter, doctorFilter, clinicFilter, fromDateFilter, toDateFilter, complaintFilter, diagnosisFilter]);

  useEffect(() => {
    if (visits.length === 0) {
      setInlineAttachmentVisit(null);
      return;
    }
    if (!inlineAttachmentVisit || !visits.some((item) => item.id === inlineAttachmentVisit.id)) {
      setInlineAttachmentVisit(visits[0]);
    }
  }, [visits, inlineAttachmentVisit]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setInfoMessage(null);
  }

  function resetFilters() {
    setPatientFilter(patientIdFromRoute || "all");
    setDoctorFilter("all");
    setClinicFilter("all");
    setFromDateFilter("");
    setToDateFilter("");
    setComplaintFilter("");
    setDiagnosisFilter("");
  }

  function openCreateModal() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues({
      ...emptyPatientVisitForm(),
      patientId: patientFilter !== "all" ? patientFilter : "",
      visitDate: getTodayDateOnly(),
    });
    setFormErrors({});
    setFormAttachments([]);
  }

  function openEditModal(visit: PatientVisitResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(visit);
    setFormValues(toFormState(visit));
    setFormErrors({});
    setFormAttachments(getEntityAttachments("visit", visit.id));
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(emptyPatientVisitForm());
    setFormErrors({});
    setFormAttachments([]);
  }

  async function openViewModal(id: string) {
    try {
      const full = await patientVisitsApi.getById(id);
      setViewTarget(full);
    } catch {
      const fallback = visits.find((item) => item.id === id) ?? previewPatientVisits.find((item) => item.id === id) ?? null;
      setViewTarget(fallback);
    }
  }

  function escapeHtml(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function printVisitSummary(visit: PatientVisitResponseDto) {
    const content = `
      <!doctype html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>ملخص زيارة مريض</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 24px; color: #0b1526; }
            h1 { margin: 0 0 6px; font-size: 24px; }
            .sub { margin-bottom: 18px; color: #5e6f86; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; margin-bottom: 18px; }
            .card { border: 1px solid #dbe6f1; border-radius: 10px; padding: 12px; margin-bottom: 10px; }
            .label { font-weight: 700; margin-bottom: 6px; display: block; color: #0f3b67; }
            .date { direction: ltr; unicode-bidi: plaintext; font-weight: 700; }
          </style>
        </head>
        <body>
          <h1>ملخص زيارة مريض</h1>
          <div class="sub">نظام العيادة الطبية - مستند طباعة</div>
          <div class="grid">
            <div><strong>المريض:</strong> ${escapeHtml(visit.patientName)}</div>
            <div><strong>الطبيب:</strong> ${escapeHtml(visit.doctorName)}</div>
            <div><strong>العيادة:</strong> ${escapeHtml(visit.clinicName)}</div>
            <div><strong>تاريخ الزيارة:</strong> <span class="date">${escapeHtml(visit.visitDate || "—")}</span></div>
            <div><strong>تاريخ المراجعة القادمة:</strong> <span class="date">${escapeHtml(visit.followUpDate || "—")}</span></div>
          </div>
          <div class="card"><span class="label">الأعراض الحالية</span>${escapeHtml(visit.chiefComplaint || "—")}</div>
          <div class="card"><span class="label">التشخيص</span>${escapeHtml(visit.diagnosis || "—")}</div>
          <div class="card"><span class="label">الخطة العلاجية</span>${escapeHtml(visit.treatmentPlan || "—")}</div>
          <div class="card"><span class="label">الوصفة الطبية</span>${escapeHtml(visit.prescription || "—")}</div>
          <div class="card"><span class="label">الملاحظات</span>${escapeHtml(visit.notes || "—")}</div>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=860,height=960");
    if (!printWindow) {
      setErrorMessage("تعذر فتح نافذة الطباعة. تأكد من السماح بالنوافذ المنبثقة.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(content);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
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
      const selectedPatient = patientOptions.find((item) => item.id === payload.patientId)?.label ?? "مريض";
      const selectedDoctor = doctorOptions.find((item) => item.id === payload.doctorId)?.label ?? "طبيب";
      const selectedClinic = clinicOptions.find((item) => item.id === payload.clinicId)?.label ?? "عيادة";

      if (editTarget) {
        const updated = await patientVisitsApi.update(editTarget.id, payload);
        const fallbackUpdated: PatientVisitResponseDto = {
          ...editTarget,
          ...payload,
          patientName: selectedPatient,
          doctorName: selectedDoctor,
          clinicName: selectedClinic,
          appointmentId: payload.appointmentId ?? null,
          visitDate: normalizeDateOnly(payload.visitDate),
          followUpDate: normalizeDateOnly(payload.followUpDate ?? ""),
          diagnosis: payload.diagnosis ?? "",
          treatmentPlan: payload.treatmentPlan ?? "",
          prescription: payload.prescription ?? "",
          notes: payload.notes ?? "",
        };
        setVisits((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setEntityAttachments("visit", editTarget.id, formAttachments);
        setAttachmentRefreshKey((prev) => prev + 1);
        setSuccessMessage("تم تحديث الزيارة بنجاح.");
      } else {
        const created = await patientVisitsApi.create(payload);
        const fallbackCreated: PatientVisitResponseDto = {
          id: `temp-${Date.now()}`,
          ...payload,
          patientName: selectedPatient,
          doctorName: selectedDoctor,
          clinicName: selectedClinic,
          appointmentId: payload.appointmentId ?? null,
          visitDate: normalizeDateOnly(payload.visitDate),
          followUpDate: normalizeDateOnly(payload.followUpDate ?? ""),
          diagnosis: payload.diagnosis ?? "",
          treatmentPlan: payload.treatmentPlan ?? "",
          prescription: payload.prescription ?? "",
          notes: payload.notes ?? "",
        };
        const inserted = created ?? fallbackCreated;
        setVisits((prev) => [inserted, ...prev]);
        setEntityAttachments("visit", inserted.id, formAttachments);
        setAttachmentRefreshKey((prev) => prev + 1);
        setTotalCount((prev) => prev + 1);
        setSuccessMessage("تمت إضافة زيارة المريض بنجاح.");
      }
      closeFormModal();
    } catch (error) {
      if (usingPreview) {
        const payload = toPayload(formValues);
        const selectedPatient = patientOptions.find((item) => item.id === payload.patientId)?.label ?? "مريض";
        const selectedDoctor = doctorOptions.find((item) => item.id === payload.doctorId)?.label ?? "طبيب";
        const selectedClinic = clinicOptions.find((item) => item.id === payload.clinicId)?.label ?? "عيادة";
        const localItem: PatientVisitResponseDto = {
          id: editTarget?.id ?? `local-${Date.now()}`,
          patientId: payload.patientId,
          patientName: selectedPatient,
          doctorId: payload.doctorId,
          doctorName: selectedDoctor,
          clinicId: payload.clinicId,
          clinicName: selectedClinic,
          appointmentId: payload.appointmentId ?? null,
          visitDate: normalizeDateOnly(payload.visitDate),
          chiefComplaint: payload.chiefComplaint,
          diagnosis: payload.diagnosis ?? "",
          treatmentPlan: payload.treatmentPlan ?? "",
          prescription: payload.prescription ?? "",
          notes: payload.notes ?? "",
          followUpDate: normalizeDateOnly(payload.followUpDate ?? ""),
        };

        if (editTarget) {
          setVisits((prev) => prev.map((item) => (item.id === editTarget.id ? localItem : item)));
          setEntityAttachments("visit", editTarget.id, formAttachments);
          setAttachmentRefreshKey((prev) => prev + 1);
          setSuccessMessage("تم تحديث الزيارة محليًا (وضع تجريبي).");
        } else {
          setVisits((prev) => [localItem, ...prev]);
          setEntityAttachments("visit", localItem.id, formAttachments);
          setAttachmentRefreshKey((prev) => prev + 1);
          setTotalCount((prev) => prev + 1);
          setSuccessMessage("تمت إضافة زيارة محليًا (وضع تجريبي).");
        }
        closeFormModal();
      } else {
        const message = error instanceof Error ? error.message : "فشل تنفيذ العملية.";
        setErrorMessage(message);
      }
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
      await patientVisitsApi.remove(deleteTarget.id);
      setVisits((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      removeEntityAttachments("visit", deleteTarget.id);
      setAttachmentRefreshKey((prev) => prev + 1);
      setTotalCount((prev) => Math.max(0, prev - 1));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف الزيارة بنجاح.");
    } catch (error) {
      if (usingPreview) {
        setVisits((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        removeEntityAttachments("visit", deleteTarget.id);
        setAttachmentRefreshKey((prev) => prev + 1);
        setTotalCount((prev) => Math.max(0, prev - 1));
        setDeleteTarget(null);
        setSuccessMessage("تم حذف الزيارة محليًا (وضع تجريبي).");
      } else {
        const message = error instanceof Error ? error.message : "تعذر حذف الزيارة.";
        setErrorMessage(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function openDemoVisitAttachments() {
    const demoVisit = visits[0] ?? previewPatientVisits[0] ?? null;
    if (!demoVisit) {
      setInfoMessage("لا تتوفر زيارة تجريبية حالياً لعرض المرفقات.");
      return;
    }
    setInlineAttachmentVisit(demoVisit);
    setInfoMessage("تم فتح زيارة تجريبية مع مرفقات جاهزة للمعاينة.");
  }

  return (
    <div className="page patientVisitsPage pageDataTable pageWide">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">زيارات المرضى</div>
          <div className="pageHeaderSub">
            إدارة سجل الزيارات الطبية مع فصل واضح بين تاريخ الزيارة الفعلي وتاريخ المراجعة القادمة.
          </div>
        </div>
        <div className="pageHeaderActions">
          <button className="button buttonSecondary" type="button" onClick={openDemoVisitAttachments}>
            معاينة مرفقات الزيارة
          </button>
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة زيارة
          </button>
        </div>
      </div>

      <div className={`toolbarCard ${hasActiveFilters ? "toolbarCardActive" : ""}`} aria-label="فلاتر زيارات المرضى">
        <div className="field">
          <div className="fieldIcon">🧑</div>
          <select className="selectInput" value={patientFilter} onChange={(event) => setPatientFilter(event.target.value)}>
            <option value="all">كل المرضى</option>
            {patientOptions.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="fieldIcon">👨‍⚕️</div>
          <select className="selectInput" value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)}>
            <option value="all">كل الأطباء</option>
            {doctorOptions.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="fieldIcon">🏥</div>
          <select className="selectInput" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)}>
            <option value="all">كل العيادات</option>
            {clinicOptions.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="fieldIcon">📅</div>
          <input className="textInput" type="date" value={fromDateFilter} onChange={(event) => setFromDateFilter(event.target.value)} />
        </div>

        <div className="field">
          <div className="fieldIcon">📅</div>
          <input className="textInput" type="date" value={toDateFilter} onChange={(event) => setToDateFilter(event.target.value)} />
        </div>

        <div className="field">
          <div className="fieldIcon">🩺</div>
          <input
            className="textInput"
            placeholder="بحث في الأعراض الحالية..."
            value={complaintFilter}
            onChange={(event) => setComplaintFilter(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon">🧾</div>
          <input
            className="textInput"
            placeholder="بحث في التشخيص..."
            value={diagnosisFilter}
            onChange={(event) => setDiagnosisFilter(event.target.value)}
          />
        </div>

        <button className="button buttonSecondary" type="button" onClick={() => void loadVisits(1)} disabled={isLoading}>
          {isLoading ? "جاري التحديث..." : "تحديث"}
        </button>
        {hasActiveFilters ? (
          <button className="button buttonSecondary" type="button" onClick={resetFilters}>
            إعادة ضبط الفلاتر
          </button>
        ) : null}
      </div>

      <div className="summaryRow">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي الزيارات</div>
            <div className="miniStatIcon">🗂️</div>
          </div>
          <div className="miniStatValue">{totalCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">النتائج الحالية</div>
            <div className="miniStatIcon">📋</div>
          </div>
          <div className="miniStatValue">{visits.length}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">المرضى المعروضون</div>
            <div className="miniStatIcon">👥</div>
          </div>
          <div className="miniStatValue">{uniquePatientsCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">مراجعات قادمة</div>
            <div className="miniStatIcon">⏭️</div>
          </div>
          <div className="miniStatValue">{upcomingFollowUps}</div>
        </div>
      </div>

      <div className="patientVisitsHighlights">
        <div className="highlightCard">
          <div className="highlightLabel">آخر زيارة (تاريخ الزيارة)</div>
          <div className="highlightValue dateCell">{latestVisit?.visitDate ?? "—"}</div>
          <div className="highlightSub">{latestVisit ? `${latestVisit.patientName} - ${latestVisit.doctorName}` : "لا توجد بيانات"}</div>
        </div>
        <div className="highlightCard">
          <div className="highlightLabel">أقرب مراجعة (تاريخ المراجعة القادمة)</div>
          <div className="highlightValue dateCell">{nearestFollowUpDate || "—"}</div>
          <div className="highlightSub">يعرض أقرب موعد متابعة قادم.</div>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard patientVisitsPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة زيارات المرضى</div>
            <div className="panelSub">كل صف يمثل زيارة واحدة فعلية للمريض مع تفاصيل التشخيص والمتابعة.</div>
          </div>
          <div className="paginationBlock">
            <button
              className="button buttonSecondary"
              type="button"
              disabled={pageNumber <= 1 || isLoading}
              onClick={() => void loadVisits(pageNumber - 1)}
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
              onClick={() => void loadVisits(pageNumber + 1)}
            >
              التالي
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل زيارات المرضى...</div>
        ) : visits.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد زيارات مطابقة للفلاتر الحالية.</div>
            <div className="emptyStateSub">يمكنك إضافة زيارة جديدة أو إعادة ضبط الفلاتر.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة زيارة
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table patientVisitsTableWide">
            <div className="tableRow tableHead patientVisitsTableHead">
              <div>المريض</div>
              <div>الطبيب</div>
              <div>العيادة</div>
              <div>تاريخ الزيارة</div>
              <div>تاريخ المراجعة القادمة</div>
              <div>الأعراض الحالية</div>
              <div>التشخيص</div>
              <div>الإجراءات</div>
            </div>
            {visits.map((visit) => (
              <div className="tableRow patientVisitsTableRow" key={visit.id}>
                <div className="cellMain">
                  {visit.patientName}
                  <div className="rowSubActions">
                    <ActionIconLink action="profile" label="ملف المريض" to={`/patients/${visit.patientId}`} />
                    <ActionIconLink action="history" label="سجل المريض" to={`/patients/${visit.patientId}/visits`} />
                  </div>
                </div>
                <div className="cellMuted">{visit.doctorName}</div>
                <div className="cellMuted">{visit.clinicName}</div>
                <div className="cellMuted dateCell">{visit.visitDate || "—"}</div>
                <div className="cellMuted dateCell">{visit.followUpDate || "—"}</div>
                <div className="cellMuted lineClamp2">{visit.chiefComplaint}</div>
                <div className="cellMuted lineClamp2">{visit.diagnosis || "—"}</div>
                <div className="actionsCell patientVisitActions">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(visit.id)} />
                    <ActionIconButton action="history" label="مرفقات" title="عرض مرفقات هذه الزيارة" onClick={() => setInlineAttachmentVisit(visit)} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(visit)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(visit)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {inlineAttachmentVisit ? (
        <AttachmentSection
          title={`مرفقات الزيارة المحددة - ${inlineAttachmentVisit.patientName}`}
          subtitle={`ملفات مرتبطة بزيارة بتاريخ ${inlineAttachmentVisit.visitDate || "—"} في ${inlineAttachmentVisit.clinicName || "العيادة"}.`}
          initialItems={inlineVisitAttachmentSeed}
          onItemsChange={(items) => {
            setEntityAttachments("visit", inlineAttachmentVisit.id, items);
            setAttachmentRefreshKey((prev) => prev + 1);
          }}
          emptyLabel="لا توجد مرفقات لهذه الزيارة."
          entityLabel="الزيارة المحددة"
          acceptedTypesText="PDF, JPG, PNG"
          uploadHint="يمكنك إضافة ملف تجريبي للزيارة المحددة الآن لمعاينة التصميم."
          futureHint="هذا القسم جاهز للربط مع API المرفقات لكل زيارة بشكل منفصل."
        />
      ) : null}

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard patientVisitFormModal" role="dialog" aria-modal="true" aria-label="نموذج زيارة مريض">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل زيارة مريض" : "إضافة زيارة مريض"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>
            <div className="patientVisitFormScroll">
              <form className="clinicFormGrid patientVisitFormGrid" onSubmit={submitForm}>
                <div className="visitFormSectionTitle fullWidth">البيانات الأساسية</div>
              <label className="fieldBlock">
                <span>المريض</span>
                <select
                  value={formValues.patientId}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, patientId: event.target.value }))}
                >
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
                <span>الطبيب</span>
                <select
                  value={formValues.doctorId}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, doctorId: event.target.value }))}
                >
                  <option value="">اختر الطبيب</option>
                  {doctorOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {formErrors.doctorId ? <small>{formErrors.doctorId}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>العيادة</span>
                <select
                  value={formValues.clinicId}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, clinicId: event.target.value }))}
                >
                  <option value="">اختر العيادة</option>
                  {clinicOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {formErrors.clinicId ? <small>{formErrors.clinicId}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>تاريخ الزيارة</span>
                <input
                  type="date"
                  value={formValues.visitDate}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, visitDate: event.target.value }))}
                />
                {formErrors.visitDate ? <small>{formErrors.visitDate}</small> : null}
              </label>

                <div className="visitFormSectionTitle fullWidth">الأعراض الحالية</div>

              <label className="fieldBlock fullWidth">
                <span>الأعراض الحالية</span>
                <textarea
                  rows={3}
                  value={formValues.chiefComplaint}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, chiefComplaint: event.target.value }))}
                />
                {formErrors.chiefComplaint ? <small>{formErrors.chiefComplaint}</small> : null}
              </label>

                <div className="visitFormSectionTitle fullWidth">التشخيص</div>

              <label className="fieldBlock">
                <span>التشخيص</span>
                <textarea
                  rows={3}
                  value={formValues.diagnosis}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, diagnosis: event.target.value }))}
                />
                {formErrors.diagnosis ? <small>{formErrors.diagnosis}</small> : null}
              </label>

                <div className="visitFormSectionTitle fullWidth">الخطة العلاجية والمتابعة</div>

              <label className="fieldBlock">
                <span>الخطة العلاجية</span>
                <textarea
                  rows={3}
                  value={formValues.treatmentPlan}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, treatmentPlan: event.target.value }))}
                />
                {formErrors.treatmentPlan ? <small>{formErrors.treatmentPlan}</small> : null}
              </label>

                <div className="visitFormSectionTitle fullWidth">الوصفة الطبية</div>

              <label className="fieldBlock">
                <span>الوصفة الطبية</span>
                <textarea
                  rows={3}
                  value={formValues.prescription}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, prescription: event.target.value }))}
                />
                {formErrors.prescription ? <small>{formErrors.prescription}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>تاريخ المراجعة القادمة</span>
                <input
                  type="date"
                  value={formValues.followUpDate}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, followUpDate: event.target.value }))}
                />
                {formErrors.followUpDate ? <small>{formErrors.followUpDate}</small> : null}
              </label>

                <div className="visitFormSectionTitle fullWidth">ملاحظات إضافية</div>

              <label className="fieldBlock fullWidth">
                <span>ملاحظات إضافية</span>
                <textarea
                  rows={4}
                  value={formValues.notes}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, notes: event.target.value }))}
                />
                {formErrors.notes ? <small>{formErrors.notes}</small> : null}
              </label>

                <AttachmentDraftField
                  title="مرفقات الزيارة"
                  subtitle="أضف ملفات مرتبطة بالزيارة أثناء الإنشاء/التعديل (واجهة أمامية حالياً)."
                  items={formAttachments}
                  onChange={setFormAttachments}
                />

              <div className="alert alertInfo fullWidth">
                توضيح مهم: تاريخ الزيارة يمثل تاريخ الحضور الفعلي، بينما تاريخ المراجعة القادمة يمثل موعد المتابعة التالي.
              </div>

              <div className="formActions fullWidth visitDialogFooter">
                <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                  إلغاء
                </button>
                <ActionTextButton
                  action={editTarget ? "update" : "save"}
                  type="submit"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  loadingLabel="جاري الحفظ..."
                  label={editTarget ? "تحديث الزيارة" : "إنشاء الزيارة"}
                />
              </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {viewTarget && (
        <div className="modalBackdrop">
          <div className="modalCard patientVisitDetailsModal" role="dialog" aria-modal="true" aria-label="تفاصيل زيارة المريض">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل زيارة المريض</div>
              <div className="visitDetailsHeaderActions">
                <ActionTextButton action="print" label="طباعة" onClick={() => printVisitSummary(viewTarget)} className="visitPrintButton" />
                <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                  إغلاق
                </button>
              </div>
            </div>
            <div className="patientVisitDetailsScroll">
              <div className="visitDetailsMetaGrid">
                <div className="visitMetaItem">
                  <span>المريض</span>
                  <strong>{viewTarget.patientName}</strong>
                </div>
                <div className="visitMetaItem">
                  <span>الطبيب</span>
                  <strong>{viewTarget.doctorName}</strong>
                </div>
                <div className="visitMetaItem">
                  <span>العيادة</span>
                  <strong>{viewTarget.clinicName}</strong>
                </div>
                <div className="visitMetaItem">
                  <span>تاريخ الزيارة</span>
                  <strong className="dateCell">{viewTarget.visitDate || "—"}</strong>
                </div>
                <div className="visitMetaItem visitMetaItemWide">
                  <span>تاريخ المراجعة القادمة</span>
                  <strong className="dateCell">{viewTarget.followUpDate || "—"}</strong>
                </div>
              </div>

              <div className="visitMedicalSections">
                <div className="visitMedicalCard">
                  <div className="visitMedicalTitle">الأعراض الحالية</div>
                  <div className="visitMedicalText">{viewTarget.chiefComplaint || "—"}</div>
                </div>
                <div className="visitMedicalCard">
                  <div className="visitMedicalTitle">التشخيص</div>
                  <div className="visitMedicalText">{viewTarget.diagnosis || "—"}</div>
                </div>
                <div className="visitMedicalCard">
                  <div className="visitMedicalTitle">الخطة العلاجية</div>
                  <div className="visitMedicalText">{viewTarget.treatmentPlan || "—"}</div>
                </div>
                <div className="visitMedicalCard">
                  <div className="visitMedicalTitle">الوصفة الطبية</div>
                  <div className="visitMedicalText">{viewTarget.prescription || "—"}</div>
                </div>
                <div className="visitMedicalCard visitMedicalCardWide">
                  <div className="visitMedicalTitle">ملاحظات إضافية</div>
                  <div className="visitMedicalText">{viewTarget.notes || "—"}</div>
                </div>
              </div>

              <AttachmentSection
                title="مرفقات الزيارة"
                subtitle="ملفات الزيارة مثل الوصفة، نتائج المختبر، الأشعة، ومستندات المتابعة."
                initialItems={visitAttachmentSeed}
                onItemsChange={(items) => {
                  setEntityAttachments("visit", viewTarget.id, items);
                  setAttachmentRefreshKey((prev) => prev + 1);
                }}
                emptyLabel="لا توجد مرفقات لهذه الزيارة."
                entityLabel="الزيارة الحالية"
                acceptedTypesText="PDF, JPG, PNG"
                uploadHint="يمكن إضافة ملف مرتبط بالزيارة الآن بصيغة تجريبية، والربط الفعلي سيتم عند تفعيل API المرفقات."
                futureHint="قسم المرفقات في الزيارة جاهز للربط مع الرفع/التنزيل/المعاينة في الخلفية."
              />
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف الزيارة">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف الزيارة</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف زيارة المريض <strong>{deleteTarget.patientName}</strong> بتاريخ{" "}
              <strong className="dateCell">{deleteTarget.visitDate}</strong>؟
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
