import { useMemo } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import { groupAppointmentsByStatus } from "../reports/metrics";
import { getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ReportsDailyReceptionPage() {
  const { appointments, scope, sourceNotice, isLoading } = useReportsDataset();
  const today = getTodayDateOnly();

  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((item) => item.appointmentDate === today)
        .sort((a, b) => (a.startTime > b.startTime ? 1 : -1)),
    [appointments, today],
  );

  const statusSummary = useMemo(() => groupAppointmentsByStatus(todayAppointments), [todayAppointments]);

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقرير الاستقبال اليومي...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقرير الاستقبال اليومي</div>
          <div className="pageHeaderSub">جدول تشغيل يومي لفريق الاستقبال مع أولوية التنفيذ.</div>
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
        <ReportsKpiCard title="العيادة الحالية" value={scope.clinicName} tone="info" />
        <ReportsKpiCard title="إجمالي مواعيد اليوم" value={todayAppointments.length} />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">ملخص الحالات لليوم</div>
            </div>
          </div>
          <div className="reportsSimpleList">
            {statusSummary.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">جدول الاستقبال اليومي</div>
            </div>
          </div>
          {todayAppointments.length === 0 ? (
            <div className="emptyState">لا توجد مواعيد لهذا اليوم.</div>
          ) : (
            <div className="reportTableWrap">
              <table className="reportTable">
                <thead>
                  <tr>
                    <th>الوقت</th>
                    <th>المريض</th>
                    <th>الطبيب</th>
                    <th>العيادة</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAppointments.map((item) => (
                    <tr key={item.id}>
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
        </article>
      </section>
    </div>
  );
}
