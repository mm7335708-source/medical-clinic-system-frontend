import type { AppointmentResponseDto } from "../types/appointment";

export const previewAppointments: AppointmentResponseDto[] = [
  {
    id: "appt-preview-1",
    doctorId: "doctor-preview-1",
    doctorName: "د. أحمد نور",
    patientId: "preview",
    patientName: "محمد علي",
    clinicId: "clinic-preview-1",
    clinicName: "عيادة الشفاء",
    appointmentDate: "2026-04-22",
    startTime: "09:00",
    status: 2,
    notes: "متابعة ضغط الدم بعد تعديل الجرعة.",
    cancellationReason: "",
    patientVisitId: null,
    isLockedByVisit: false,
  },
  {
    id: "appt-preview-2",
    doctorId: "doctor-preview-2",
    doctorName: "د. سيف سالم",
    patientId: "preview-2",
    patientName: "سارة حسن",
    clinicId: "clinic-preview-2",
    clinicName: "عيادة الرحمة",
    appointmentDate: "2026-04-22",
    startTime: "10:30",
    status: 1,
    notes: "مراجعة نتائج التحاليل الدورية.",
    cancellationReason: "",
    patientVisitId: null,
    isLockedByVisit: false,
  },
  {
    id: "appt-preview-3",
    doctorId: "doctor-preview-3",
    doctorName: "د. لينا كريم",
    patientId: "preview-2",
    patientName: "سارة حسن",
    clinicId: "clinic-preview-3",
    clinicName: "عيادة النخبة",
    appointmentDate: "2026-04-21",
    startTime: "12:00",
    status: 4,
    notes: "تمت إعادة الجدولة بطلب من المريضة.",
    cancellationReason: "طارئ عائلي للمريضة.",
    patientVisitId: null,
    isLockedByVisit: false,
  },
  {
    id: "appt-preview-4",
    doctorId: "doctor-preview-1",
    doctorName: "د. أحمد نور",
    patientId: "preview",
    patientName: "محمد علي",
    clinicId: "clinic-preview-1",
    clinicName: "عيادة الشفاء",
    appointmentDate: "2026-04-20",
    startTime: "11:00",
    status: 3,
    notes: "زيارة مكتملة وتم تسجيلها في ملف الزيارة.",
    cancellationReason: "",
    patientVisitId: "pv-1",
    isLockedByVisit: true,
  },
];

export function getPreviewAppointmentById(id: string): AppointmentResponseDto | null {
  return previewAppointments.find((item) => item.id === id) ?? null;
}

export function getPreviewAvailableSlots(doctorId: string, appointmentDate: string): string[] {
  const key = `${doctorId}|${appointmentDate}`;
  const map: Record<string, string[]> = {
    "doctor-preview-1|2026-04-22": ["09:00", "09:30", "10:00", "11:00", "11:30"],
    "doctor-preview-2|2026-04-22": ["10:30", "11:00", "11:30", "12:00"],
    "doctor-preview-3|2026-04-21": ["12:00", "12:30", "13:00"],
  };
  return map[key] ?? [];
}
