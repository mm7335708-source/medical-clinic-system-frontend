import type { AppointmentResponseDto } from "../../types/appointment";
import { formatTimeDisplay, getStatusBadgeClass, getStatusMeta } from "../../types/appointment";

type DashboardAppointmentRowProps = {
  item: AppointmentResponseDto;
};

export default function DashboardAppointmentRow({ item }: DashboardAppointmentRowProps) {
  return (
    <div className="dashboardAppointmentRow">
      <div className="dashboardAppointmentMain">
        <div className="dashboardAppointmentPatient">{item.patientName}</div>
        <div className="dashboardAppointmentMeta">
          {item.doctorName} - {item.clinicName}
        </div>
      </div>
      <div className="dashboardAppointmentSide">
        <div className="dashboardAppointmentTime dateCell">{item.appointmentDate}</div>
        <div className="dashboardAppointmentTime timeCell">{formatTimeDisplay(item.startTime)}</div>
        <span className={`badge statusBadge ${getStatusBadgeClass(item.status)}`}>{getStatusMeta(item.status).label}</span>
      </div>
    </div>
  );
}
