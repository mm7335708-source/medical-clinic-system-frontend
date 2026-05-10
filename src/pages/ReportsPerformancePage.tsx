import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { buildLastDaysSeries, filterAppointments, filterVisits, summarizeAppointmentsVsVisits } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ReportsPerformancePage() {
  const { appointments, visits, clinics, scope, sourceNotice, isLoading } = useReportsDataset();
  const [fromDate, setFromDate] = useState(daysAgoDateOnly(30));
  const [toDate, setToDate] = useState(getTodayDateOnly());
  const [clinicId, setClinicId] = useState("");

  const effectiveClinicId = scope.isLocked ? scope.clinicId : clinicId;

  const filteredAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate,
        toDate,
        clinicId: effectiveClinicId || undefined,
      }),
    [appointments, fromDate, toDate, effectiveClinicId],
  );
  const filteredVisits = useMemo(
    () =>
      filterVisits(visits, {
        fromDate,
        toDate,
        clinicId: effectiveClinicId || undefined,
      }),
    [visits, fromDate, toDate, effectiveClinicId],
  );

  const summary = useMemo(() => summarizeAppointmentsVsVisits(filteredAppointments, filteredVisits), [filteredAppointments, filteredVisits]);
  const appointmentSeries = useMemo(() => buildLastDaysSeries(filteredAppointments, 7, (item) => item.appointmentDate), [filteredAppointments]);
  const visitSeries = useMemo(() => buildLastDaysSeries(filteredVisits, 7, (item) => item.visitDate), [filteredVisits]);

  const maxSeries = Math.max(1, ...appointmentSeries.map((item) => item.count), ...visitSeries.map((item) => item.count));
  const weekStart = daysAgoDateOnly(6);
  const today = getTodayDateOnly();

  const weekAppointments = filteredAppointments.filter((item) => item.appointmentDate >= weekStart && item.appointmentDate <= today).length;
  const weekVisits = filteredVisits.filter((item) => item.visitDate >= weekStart && item.visitDate <= today).length;

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير الأداء...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">الأداء التشغيلي</div>
          <div className="pageHeaderSub">ملخص تنفيذي لمؤشرات الإنجاز والتحويل والإلغاء وعدم الحضور.</div>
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
        {!scope.isLocked ? (
          <label className="field">
            <span className="fieldIcon">🏥</span>
            <select className="selectInput" value={clinicId} onChange={(event) => setClinicId(event.target.value)}>
              <option value="">كل العيادات</option>
              {clinics.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.clinicName}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="toolbarTag">نطاق العيادة: {scope.clinicName}</span>
        )}
      </div>

      <section className="reportsKpiGrid">
        <ReportsKpiCard title="معدل الإنجاز" value={`${summary.completionRate}%`} tone="success" />
        <ReportsKpiCard title="معدل التحويل لزيارة" value={`${summary.conversionRate}%`} tone="info" />
        <ReportsKpiCard title="إلغاء المواعيد" value={summary.cancelledCount} tone="danger" />
        <ReportsKpiCard title="عدم الحضور" value={summary.noShowCount} tone="warning" />
        <ReportsKpiCard title="مواعيد غير منجزة" value={summary.unattendedCount} />
        <ReportsKpiCard title="أداء الأسبوع الحالي" value={`${weekVisits}/${weekAppointments}`} subtitle="زيارات مقابل مواعيد" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">اتجاه المواعيد (آخر 7 أيام)</div>
              <div className="panelSub">قراءة يومية لثبات تشغيل الاستقبال.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {appointmentSeries.map((item) => (
              <ReportsProgressRow key={item.date} label={item.date} value={item.count} maxValue={maxSeries} />
            ))}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">اتجاه الزيارات (آخر 7 أيام)</div>
              <div className="panelSub">يساعد في تقييم استجابة الفريق على أرض الواقع.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {visitSeries.map((item) => (
              <ReportsProgressRow key={item.date} label={item.date} value={item.count} maxValue={maxSeries} />
            ))}
          </div>
        </article>
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">ملاحظات تشغيلية مقترحة</div>
            <div className="panelSub">ملخص إداري سريع لدعم القرار اليومي.</div>
          </div>
        </div>
        <div className="reportsInsightList">
          <div className="reportsInsightItem">
            <strong>التركيز على المواعيد غير المنجزة</strong>
            <span>{summary.unattendedCount} حالة تحتاج متابعة</span>
          </div>
          <div className="reportsInsightItem">
            <strong>تحسين تحويل الموعد إلى زيارة</strong>
            <span>النسبة الحالية {summary.conversionRate}%</span>
          </div>
          <div className="reportsInsightItem">
            <strong>تقليل الإلغاء وعدم الحضور</strong>
            <span>{summary.cancelledCount + summary.noShowCount} حالة ضمن الفترة</span>
          </div>
        </div>
      </section>
    </div>
  );
}
