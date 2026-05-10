import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";

export const previewPatientsMap: Record<string, PatientResponseDto> = {
  preview: {
    id: "preview",
    fullName: "محمد علي",
    phoneNumber: "07701234567",
    gender: 1,
    dateOfBirth: "1993-04-12",
    address: "بغداد - المنصور - شارع 14",
  },
  "preview-2": {
    id: "preview-2",
    fullName: "سارة حسن",
    phoneNumber: "07809876543",
    gender: 2,
    dateOfBirth: "1989-11-03",
    address: "بغداد - الكرادة - شارع الزيتون",
  },
};

export const previewPatientVisits: PatientVisitResponseDto[] = [
  {
    id: "pv-1",
    patientId: "preview",
    patientName: "محمد علي",
    doctorId: "doctor-preview-1",
    doctorName: "د. أحمد نور",
    clinicId: "clinic-preview-1",
    clinicName: "عيادة الشفاء",
    appointmentId: null,
    visitDate: "2026-04-10",
    chiefComplaint: "صداع متكرر وارتفاع ضغط بسيط.",
    diagnosis: "ارتفاع ضغط دم خفيف",
    treatmentPlan: "متابعة أسبوعية وتقليل الملح.",
    prescription: "دواء ضغط يومي بجرعة منخفضة.",
    notes: "تحسن ملحوظ بعد أول أسبوع.",
    followUpDate: "2026-04-24",
  },
  {
    id: "pv-2",
    patientId: "preview",
    patientName: "محمد علي",
    doctorId: "doctor-preview-2",
    doctorName: "د. سيف سالم",
    clinicId: "clinic-preview-2",
    clinicName: "عيادة الرحمة",
    appointmentId: null,
    visitDate: "2026-03-20",
    chiefComplaint: "ألم عام وإرهاق.",
    diagnosis: "إجهاد عام",
    treatmentPlan: "راحة وسوائل وفحوصات دورية.",
    prescription: "فيتامينات ومضاد التهاب خفيف.",
    notes: "تم طلب مراجعة بعد 3 أسابيع.",
    followUpDate: "2026-04-10",
  },
  {
    id: "pv-3",
    patientId: "preview-2",
    patientName: "سارة حسن",
    doctorId: "doctor-preview-3",
    doctorName: "د. لينا كريم",
    clinicId: "clinic-preview-3",
    clinicName: "عيادة النخبة",
    appointmentId: null,
    visitDate: "2026-04-05",
    chiefComplaint: "دوخة وخمول.",
    diagnosis: "فقر دم",
    treatmentPlan: "خطة غذائية + مكملات.",
    prescription: "مكملات حديد.",
    notes: "تحتاج متابعة مخبرية.",
    followUpDate: "2026-04-28",
  },
  {
    id: "pv-4",
    patientId: "preview-2",
    patientName: "سارة حسن",
    doctorId: "doctor-preview-3",
    doctorName: "د. لينا كريم",
    clinicId: "clinic-preview-3",
    clinicName: "عيادة النخبة",
    appointmentId: null,
    visitDate: "2026-03-01",
    chiefComplaint: "ضعف عام.",
    diagnosis: "نقص فيتامينات",
    treatmentPlan: "مراجعة بعد شهر.",
    prescription: "مكملات متعددة.",
    notes: "استجابة جيدة للعلاج.",
    followUpDate: "",
  },
];

export function getPreviewPatientById(id: string): PatientResponseDto {
  return previewPatientsMap[id] ?? previewPatientsMap.preview;
}

export function getPreviewVisitsByPatientId(patientId: string): PatientVisitResponseDto[] {
  return previewPatientVisits.filter((visit) => visit.patientId === patientId);
}
