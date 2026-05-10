import { useMemo } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import { daysAgoDateOnly, getTodayDateOnly, resolveAppointmentStatusKey, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ReportsNoShowPage() {
  const { appointments, sourceNotice, isLoading } = useReportsDataset();
  const today = getTodayDateOnly();

  const noShowAppointments = useMemo(
    () =>
      appointments
        .filter((item) => resolveAppointmentStatusKey(item.status) === "no_show")
        .sort((a, b) => (a.appointmentDate > b.appointmentDate ? -1 : 1)),
    [appointments],
  );
  const thisWeekNoShow = noShowAppointments.filter((item) => item.appointmentDate >= daysAgoDateOnly(6));
  const todayNoShow = noShowAppointments.filter((item) => item.appointmentDate === today).length;

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقرير عدم الحضور...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقرير عدم الحضور</div>
          <div className="pageHeaderSub">متابعة حالات عدم حضور المرضى لتقليل الهدر التشغيلي.</div>
        </div>
        <div className="pageHeaderActions noPrint">
          <ActionTextButton action="print" label="طباعة التقرير" onClick={() => window.print()} />
          <Link className="button buttonSecondary" to="/reports">
            العودة لمركز التقارير
          </Link>
        </div>
      </div>

      <ReportsAreaNav />
      {sourceNotice ? <div className="alert alertWarning">{sourceNotice}</div> : null}

      <section className="reportsKpiGrid">
        <ReportsKpiCard title="عدم حضور اليوم" value={todayNoShow} tone="danger" />
        <ReportsKpiCard title="عدم حضور هذا الأسبوع" value={thisWeekNoShow.length} tone="warning" />
        <ReportsKpiCard title="إجمالي حالات عدم الحضور" value={noShowAppointments.length} />
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تفاصيل الحالات</div>
          </div>
        </div>
        {noShowAppointments.length === 0 ? (
          <div className="emptyState">لا توجد حالات عدم حضور حالياً.</div>
        ) : (
          <div className="reportTableWrap">
            <table className="reportTable">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الوقت</th>
                  <th>المريض</th>
                  <th>الطبيب</th>
                  <th>العيادة</th>
                </tr>
              </thead>
              <tbody>
                {noShowAppointments.slice(0, 80).map((item) => (
                  <tr key={item.id}>
                    <td>{item.appointmentDate}</td>
                    <td>{item.startTime}</td>
                    <td>{item.patientName}</td>
                    <td>{item.doctorName}</td>
                    <td>{item.clinicName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
