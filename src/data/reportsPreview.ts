import type { AppointmentResponseDto, AppointmentStatusValue } from "../types/appointment";
import type { ClinicResponseDto } from "../types/clinic";
import type { DoctorResponseDto } from "../types/doctor";
import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";

export type ReportsPreviewDataset = {
  clinics: ClinicResponseDto[];
  doctors: DoctorResponseDto[];
  patients: PatientResponseDto[];
  appointments: AppointmentResponseDto[];
  visits: PatientVisitResponseDto[];
};

function dateOnlyFrom(base: Date, offsetDays: number): string {
  const date = new Date(base);
  date.setDate(date.getDate() + offsetDays);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function yearsAgoIso(base: Date, years: number, dayOffset = 0): string {
  const date = new Date(base);
  date.setFullYear(date.getFullYear() - years);
  date.setDate(date.getDate() + dayOffset);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildPatients(today: Date): PatientResponseDto[] {
  const names = [
    "أحمد العلي",
    "سارة محمود",
    "محمد الجبوري",
    "هبة علي",
    "عمر حسن",
    "نور حيدر",
    "ياسر سعد",
    "مريم قاسم",
    "سيف حسين",
    "أسماء كريم",
    "رائد محمد",
    "رنا سالم",
    "حسين خالد",
    "دينا أحمد",
    "فارس جبار",
    "لين داود",
    "عبدالله شاكر",
    "هدى شاكر",
    "علي طارق",
    "فرح سمير",
    "مازن عبد",
    "عبير عادل",
    "كرار يونس",
    "بتول مهدي",
    "يزن حامد",
    "نغم وسام",
    "زيد عادل",
    "ميس عبدالرزاق",
    "حوراء كامل",
    "رامي فهد",
  ];

  return names.map((fullName, index) => {
    const age = 18 + ((index * 3) % 46);
    const dayOffset = (index % 25) - 12;
    return {
      id: `demo-patient-${index + 1}`,
      fullName,
      phoneNumber: `0770-${String(1000000 + index * 137).slice(0, 7)}`,
      gender: index % 2 === 0 ? 1 : 2,
      dateOfBirth: yearsAgoIso(today, age, dayOffset),
      address: `حي ${index % 5 === 0 ? "الخضراء" : index % 3 === 0 ? "اليرموك" : "المنصور"} - بغداد`,
    };
  });
}

const previewClinics: ClinicResponseDto[] = [
  {
    id: "demo-clinic-1",
    clinicName: "عيادة بغداد المركزية",
    address: "المنصور - شارع 14",
    city: "بغداد",
    phoneNumber: "0770-123-4501",
    latitude: 33.3128,
    longitude: 44.3615,
  },
  {
    id: "demo-clinic-2",
    clinicName: "عيادة الكرخ التخصصية",
    address: "الكرخ - قرب مجمع اليرموك",
    city: "بغداد",
    phoneNumber: "0770-123-4502",
    latitude: 33.2936,
    longitude: 44.3272,
  },
  {
    id: "demo-clinic-3",
    clinicName: "عيادة الرصافة العائلية",
    address: "الكرادة - شارع 52",
    city: "بغداد",
    phoneNumber: "0770-123-4503",
    latitude: 33.3024,
    longitude: 44.4235,
  },
];

const previewDoctors: DoctorResponseDto[] = [
  {
    id: "demo-doctor-1",
    fullName: "د. علي عبدالإمام",
    phoneNumber: "0771-111-1101",
    experienceYears: 11,
    clinicId: "demo-clinic-1",
    clinicName: "عيادة بغداد المركزية",
    specialtyId: "sp-1",
    specialtyName: "طب الأسرة",
  },
  {
    id: "demo-doctor-2",
    fullName: "د. سارة طلال",
    phoneNumber: "0771-111-1102",
    experienceYears: 9,
    clinicId: "demo-clinic-1",
    clinicName: "عيادة بغداد المركزية",
    specialtyId: "sp-2",
    specialtyName: "النسائية والتوليد",
  },
  {
    id: "demo-doctor-3",
    fullName: "د. حسام نائل",
    phoneNumber: "0771-111-1103",
    experienceYears: 13,
    clinicId: "demo-clinic-1",
    clinicName: "عيادة بغداد المركزية",
    specialtyId: "sp-3",
    specialtyName: "الباطنية",
  },
  {
    id: "demo-doctor-4",
    fullName: "د. هناء سامي",
    phoneNumber: "0771-111-1104",
    experienceYears: 8,
    clinicId: "demo-clinic-2",
    clinicName: "عيادة الكرخ التخصصية",
    specialtyId: "sp-4",
    specialtyName: "الأطفال",
  },
  {
    id: "demo-doctor-5",
    fullName: "د. يحيى فاضل",
    phoneNumber: "0771-111-1105",
    experienceYears: 15,
    clinicId: "demo-clinic-2",
    clinicName: "عيادة الكرخ التخصصية",
    specialtyId: "sp-5",
    specialtyName: "القلبية",
  },
  {
    id: "demo-doctor-6",
    fullName: "د. نسرين كريم",
    phoneNumber: "0771-111-1106",
    experienceYears: 7,
    clinicId: "demo-clinic-3",
    clinicName: "عيادة الرصافة العائلية",
    specialtyId: "sp-1",
    specialtyName: "طب الأسرة",
  },
  {
    id: "demo-doctor-7",
    fullName: "د. مصطفى عدنان",
    phoneNumber: "0771-111-1107",
    experienceYears: 12,
    clinicId: "demo-clinic-3",
    clinicName: "عيادة الرصافة العائلية",
    specialtyId: "sp-6",
    specialtyName: "الجلدية",
  },
];

function chooseStatus(index: number): AppointmentStatusValue {
  if (index % 13 === 0) return 4;
  if (index % 9 === 0) return 5;
  if (index % 3 === 0) return 2;
  if (index % 4 === 0) return 3;
  return 1;
}

function buildAppointments(today: Date, patients: PatientResponseDto[]): AppointmentResponseDto[] {
  const slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "13:00", "14:00", "15:00"];
  const items: AppointmentResponseDto[] = [];
  let counter = 1;

  for (let dayOffset = -20; dayOffset <= 10; dayOffset += 1) {
    const date = dateOnlyFrom(today, dayOffset);
    const dailyCount = dayOffset >= 0 ? 7 : 5;

    for (let i = 0; i < dailyCount; i += 1) {
      const doctor = previewDoctors[(counter + i) % previewDoctors.length];
      const patient = patients[(counter * 2 + i) % patients.length];
      const status = dayOffset > 0 ? (i % 4 === 0 ? 2 : 1) : chooseStatus(counter + i);
      const completed = status === 3;

      items.push({
        id: `demo-appointment-${counter}`,
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        patientId: patient.id,
        patientName: patient.fullName,
        clinicId: doctor.clinicId,
        clinicName: doctor.clinicName,
        appointmentDate: date,
        startTime: slots[(counter + i) % slots.length],
        status,
        notes: i % 2 === 0 ? "مراجعة دورية" : "متابعة أعراض حديثة",
        cancellationReason: status === 4 ? "إلغاء من المريض" : "",
        patientVisitId: completed ? `demo-visit-link-${counter}` : null,
        isLockedByVisit: completed,
      });
      counter += 1;
    }
  }
  return items;
}

function buildVisits(today: Date, appointments: AppointmentResponseDto[]): PatientVisitResponseDto[] {
  const completedAppointments = appointments.filter((item) => Number(item.status) === 3 || item.patientVisitId);
  return completedAppointments.slice(0, 85).map((appointment, index) => {
    const baseDay = dateOnlyFrom(today, -((index % 26) + 1));
    const followUp = index % 3 === 0 ? dateOnlyFrom(today, index % 9) : "";

    return {
      id: `demo-visit-${index + 1}`,
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      doctorId: appointment.doctorId,
      doctorName: appointment.doctorName,
      clinicId: appointment.clinicId,
      clinicName: appointment.clinicName,
      appointmentId: appointment.id,
      visitDate: baseDay,
      chiefComplaint: index % 4 === 0 ? "صداع متكرر" : index % 3 === 0 ? "آلام مفاصل" : "فحص دوري",
      diagnosis: index % 4 === 0 ? "التهاب جيوب أنفية" : index % 3 === 0 ? "نقص فيتامين د" : "متابعة روتينية",
      treatmentPlan: "خطة علاجية ومتابعة بعد أسبوعين.",
      prescription: "مسكن بسيط + مكملات حسب الحاجة.",
      notes: index % 5 === 0 ? "ينصح بتحسين نمط النوم والتغذية." : "",
      followUpDate: followUp,
    };
  });
}

export function getReportsPreviewDataset(): ReportsPreviewDataset {
  const today = new Date();
  const patients = buildPatients(today);
  const appointments = buildAppointments(today, patients);
  const visits = buildVisits(today, appointments);

  return {
    clinics: previewClinics,
    doctors: previewDoctors,
    patients,
    appointments,
    visits,
  };
}
