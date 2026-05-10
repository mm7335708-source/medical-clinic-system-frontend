import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { buildLastDaysSeries, filterAppointments, filterVisits, groupByClinic, groupByDoctor } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ReportsVisitsPage() {
  const { visits, appointments, doctors, clinics, scope, sourceNotice, isLoading } = useReportsDataset();
  const [fromDate, setFromDate] = useState(daysAgoDateOnly(30));
  const [toDate, setToDate] = useState(getTodayDateOnly());
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");

  const effectiveClinicId = scope.isLocked ? scope.clinicId : clinicId;

  const filteredVisits = useMemo(
    () =>
      filterVisits(visits, {
        fromDate,
        toDate,
        doctorId: doctorId || undefined,
        clinicId: effectiveClinicId || undefined,
      }),
    [visits, fromDate, toDate, doctorId, effectiveClinicId],
  );

  const filteredAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate,
        toDate,
        doctorId: doctorId || undefined,
        clinicId: effectiveClinicId || undefined,
      }),
    [appointments, fromDate, toDate, doctorId, effectiveClinicId],
  );

  const byDoctor = useMemo(() => groupByDoctor(filteredVisits).slice(0, 6), [filteredVisits]);
  const byClinic = useMemo(() => groupByClinic(filteredVisits), [filteredVisits]);
  const dailySeries = useMemo(() => buildLastDaysSeries(filteredVisits, 7, (item) => item.visitDate), [filteredVisits]);

  const today = getTodayDateOnly();
  const weekStart = daysAgoDateOnly(6);
  const monthStart = daysAgoDateOnly(29);

  const todayVisits = filteredVisits.filter((item) => item.visitDate === today).length;
  const thisWeekVisits = filteredVisits.filter((item) => item.visitDate >= weekStart && item.visitDate <= today).length;
  const thisMonthVisits = filteredVisits.filter((item) => item.visitDate >= monthStart && item.visitDate <= today).length;
  const followUps = filteredVisits.filter((item) => item.followUpDate && item.followUpDate >= today).length;
  const conversionRate = filteredAppointments.length > 0 ? Math.round((filteredVisits.length / filteredAppointments.length) * 100) : 0;

  const maxDaily = Math.max(1, ...dailySeries.map((item) => item.count));
  const maxDoctor = Math.max(1, ...byDoctor.map((item) => item.count));

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير الزيارات...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقارير زيارات المرضى</div>
          <div className="pageHeaderSub">تحليل اتجاه الزيارات، المتابعات، وتحويل الموعد إلى زيارة فعليّة.</div>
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
        <label className="field">
          <span className="fieldIcon">🩺</span>
          <select className="selectInput" value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
            <option value="">كل الأطباء</option>
            {doctors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </select>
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
        <ReportsKpiCard title="إجمالي الزيارات" value={filteredVisits.length} tone="info" />
        <ReportsKpiCard title="زيارات اليوم" value={todayVisits} />
        <ReportsKpiCard title="زيارات هذا الأسبوع" value={thisWeekVisits} />
        <ReportsKpiCard title="زيارات هذا الشهر" value={thisMonthVisits} />
        <ReportsKpiCard title="متابعات قادمة" value={followUps} tone="warning" />
        <ReportsKpiCard title="تحويل موعد ← زيارة" value={`${Math.max(0, Math.min(100, conversionRate))}%`} tone="success" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">اتجاه الزيارات خلال آخر 7 أيام</div>
              <div className="panelSub">يظهر التغير اليومي في ضغط العمل داخل العيادة.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {dailySeries.map((item) => (
              <ReportsProgressRow key={item.date} label={item.date} value={item.count} maxValue={maxDaily} />
            ))}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الزيارات حسب العيادة</div>
              <div className="panelSub">يدعم مراقبة التفاوت التشغيلي بين الفروع.</div>
            </div>
          </div>
          <div className="reportsSimpleList">
            {byClinic.length === 0 ? (
              <div className="emptyState">لا توجد زيارات مطابقة للفترة.</div>
            ) : (
              byClinic.map((item) => (
                <div key={item.id} className="reportsSimpleItem">
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))
            )}
          </div>
        </article>
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">ترتيب الأطباء حسب الزيارات</div>
            <div className="panelSub">مفيد في قراءة الحمل الفعلي على الكادر الطبي.</div>
          </div>
        </div>
        <div className="reportsProgressList">
          {byDoctor.length === 0 ? (
            <div className="emptyState">لا توجد بيانات أطباء في هذه الفلاتر.</div>
          ) : (
            byDoctor.map((item) => (
              <ReportsProgressRow key={item.id} label={item.label} value={item.count} maxValue={maxDoctor} subtitle="زيارة" />
            ))
          )}
        </div>
      </section>

      <section className="panelCard noPrint">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تقارير تشغيلية مرتبطة</div>
            <div className="panelSub">الوصول السريع إلى تقرير المتابعات المستحقة.</div>
          </div>
        </div>
        <div className="reportsSimpleItem">
          <span>تقرير المتابعات المستحقة</span>
          <Link className="button buttonSecondary" to="/reports/visits/follow-up">
            فتح التقرير
          </Link>
        </div>
      </section>
    </div>
  );
}
