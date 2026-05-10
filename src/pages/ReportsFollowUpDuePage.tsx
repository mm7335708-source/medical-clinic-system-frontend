import { useMemo } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import { getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

function plusDays(dateOnly: string, days: number): string {
  const date = new Date(dateOnly);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function ReportsFollowUpDuePage() {
  const { visits, sourceNotice, isLoading } = useReportsDataset();
  const today = getTodayDateOnly();
  const nextWeek = plusDays(today, 7);

  const dueToday = useMemo(() => visits.filter((item) => item.followUpDate && item.followUpDate === today), [visits, today]);
  const dueThisWeek = useMemo(
    () => visits.filter((item) => item.followUpDate && item.followUpDate >= today && item.followUpDate <= nextWeek),
    [visits, today, nextWeek],
  );

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقرير المتابعات...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقرير المتابعات المستحقة</div>
          <div className="pageHeaderSub">يساعد فريق العيادة في إدارة المراجعات والمتابعات الطبية القادمة.</div>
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
        <ReportsKpiCard title="متابعات اليوم" value={dueToday.length} tone="warning" />
        <ReportsKpiCard title="متابعات خلال 7 أيام" value={dueThisWeek.length} tone="info" />
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة المتابعات المستحقة</div>
          </div>
        </div>
        {dueThisWeek.length === 0 ? (
          <div className="emptyState">لا توجد متابعات مستحقة ضمن الأسبوع القادم.</div>
        ) : (
          <div className="reportTableWrap">
            <table className="reportTable">
              <thead>
                <tr>
                  <th>تاريخ المتابعة</th>
                  <th>المريض</th>
                  <th>الطبيب</th>
                  <th>العيادة</th>
                  <th>آخر تشخيص</th>
                </tr>
              </thead>
              <tbody>
                {dueThisWeek.slice(0, 100).map((item) => (
                  <tr key={item.id}>
                    <td>{item.followUpDate || "—"}</td>
                    <td>{item.patientName}</td>
                    <td>{item.doctorName}</td>
                    <td>{item.clinicName}</td>
                    <td>{item.diagnosis || "—"}</td>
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
