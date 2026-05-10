import type { PatientVisitResponseDto } from "../../types/patientVisit";
import { normalizeDateOnly } from "../../types/patientVisit";

type DashboardVisitRowProps = {
  item: PatientVisitResponseDto;
};

export default function DashboardVisitRow({ item }: DashboardVisitRowProps) {
  return (
    <div className="dashboardAppointmentRow">
      <div className="dashboardAppointmentMain">
        <div className="dashboardAppointmentPatient">{item.patientName}</div>
        <div className="dashboardAppointmentMeta">
          {item.doctorName} - {item.clinicName}
        </div>
      </div>
      <div className="dashboardAppointmentSide">
        <div className="dashboardAppointmentTime dateCell">زيارة: {normalizeDateOnly(item.visitDate) || "-"}</div>
        <div className="dashboardAppointmentTime dateCell">متابعة: {normalizeDateOnly(item.followUpDate) || "-"}</div>
      </div>
    </div>
  );
}
