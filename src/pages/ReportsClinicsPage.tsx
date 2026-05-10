import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { filterAppointments, filterVisits } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

type ClinicActivityItem = {
  id: string;
  name: string;
  appointmentsCount: number;
  visitsCount: number;
  doctorsCount: number;
  monthlyChange: number;
};

export default function ReportsClinicsPage() {
  const { clinics, doctors, appointments, visits, scope, sourceNotice, isLoading } = useReportsDataset();
  const [fromDate, setFromDate] = useState(daysAgoDateOnly(30));
  const [toDate, setToDate] = useState(getTodayDateOnly());

  const previousFrom = daysAgoDateOnly(60);
  const previousTo = daysAgoDateOnly(31);

  const currentAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate,
        toDate,
      }),
    [appointments, fromDate, toDate],
  );
  const currentVisits = useMemo(
    () =>
      filterVisits(visits, {
        fromDate,
        toDate,
      }),
    [visits, fromDate, toDate],
  );

  const previousAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate: previousFrom,
        toDate: previousTo,
      }),
    [appointments, previousFrom, previousTo],
  );
  const previousVisits = useMemo(
    () =>
      filterVisits(visits, {
        fromDate: previousFrom,
        toDate: previousTo,
      }),
    [visits, previousFrom, previousTo],
  );

  const activity = useMemo<ClinicActivityItem[]>(() => {
    return clinics.map((clinic) => {
      const appointmentsCount = currentAppointments.filter((item) => item.clinicId === clinic.id).length;
      const visitsCount = currentVisits.filter((item) => item.clinicId === clinic.id).length;
      const doctorsCount = doctors.filter((item) => item.clinicId === clinic.id).length;

      const previousTotal =
        previousAppointments.filter((item) => item.clinicId === clinic.id).length +
        previousVisits.filter((item) => item.clinicId === clinic.id).length;
      const currentTotal = appointmentsCount + visitsCount;
      const monthlyChange = previousTotal > 0 ? Math.round(((currentTotal - previousTotal) / previousTotal) * 100) : currentTotal > 0 ? 100 : 0;

      return {
        id: clinic.id,
        name: clinic.clinicName,
        appointmentsCount,
        visitsCount,
        doctorsCount,
        monthlyChange,
      };
    });
  }, [clinics, doctors, currentAppointments, currentVisits, previousAppointments, previousVisits]);

  const ranking = useMemo(
    () =>
      [...activity].sort((a, b) => {
        const totalA = a.appointmentsCount + a.visitsCount;
        const totalB = b.appointmentsCount + b.visitsCount;
        return totalB === totalA ? b.monthlyChange - a.monthlyChange : totalB - totalA;
      }),
    [activity],
  );

  const busiest = ranking[0] ?? null;
  const maxActivity = Math.max(1, ...ranking.map((item) => item.appointmentsCount + item.visitsCount));
  const totals = ranking.reduce(
    (acc, item) => {
      acc.appointments += item.appointmentsCount;
      acc.visits += item.visitsCount;
      return acc;
    },
    { appointments: 0, visits: 0 },
  );

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير العيادات...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقارير العيادات</div>
          <div className="pageHeaderSub">قياس النشاط التشغيلي للعيادات وترتيب الفروع الأكثر ضغطًا.</div>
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

      <div className="toolbarCard toolbarCardActive noPrint reportsFiltersBar">
        <label className="field">
          <span className="fieldIcon">📅</span>
          <input className="textInput" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label className="field">
          <span className="fieldIcon">📅</span>
          <input className="textInput" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </label>
        {scope.isLocked ? <span className="toolbarTag">النطاق الأساسي: {scope.clinicName}</span> : <span className="toolbarTag">مقارنة على مستوى العيادات</span>}
      </div>

      <section className="reportsKpiGrid">
        <ReportsKpiCard title="إجمالي العيادات" value={clinics.length} tone="info" />
        <ReportsKpiCard title="إجمالي مواعيد العيادات" value={totals.appointments} />
        <ReportsKpiCard title="إجمالي زيارات العيادات" value={totals.visits} />
        <ReportsKpiCard title="العيادة الأكثر نشاطًا" value={busiest?.name ?? "—"} subtitle={busiest ? `التغير الشهري: ${busiest.monthlyChange}%` : undefined} tone="success" />
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">ترتيب نشاط العيادات</div>
            <div className="panelSub">الترتيب يعتمد على مجموع المواعيد والزيارات ضمن الفترة.</div>
          </div>
        </div>
        <div className="reportsProgressList">
          {ranking.length === 0 ? (
            <div className="emptyState">لا توجد بيانات عيادات مطابقة للفترة.</div>
          ) : (
            ranking.map((item) => (
              <div key={item.id} className={`reportsClinicRow ${scope.clinicId === item.id ? "reportsClinicRowScope" : ""}`}>
                <ReportsProgressRow
                  label={item.name}
                  value={item.appointmentsCount + item.visitsCount}
                  maxValue={maxActivity}
                  subtitle={`مواعيد ${item.appointmentsCount} | زيارات ${item.visitsCount}`}
                />
                <div className="reportsDoctorStats">
                  <span>عدد الأطباء: {item.doctorsCount}</span>
                  <span>التغير الشهري: {item.monthlyChange}%</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تقارير العيادات القابلة للطباعة</div>
            <div className="panelSub">ملخص جاهز للطباعة لكل عيادة.</div>
          </div>
        </div>
        <div className="reportsSimpleList">
          {ranking.map((item) => (
            <div key={item.id} className="reportsSimpleItem">
              <span>{item.name}</span>
              <div className="reportsItemActions">
                <small>نشاط: {item.appointmentsCount + item.visitsCount}</small>
                <Link className="button buttonSecondary" to={`/reports/clinics/${item.id}/print`}>
                  تقرير العيادة
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
