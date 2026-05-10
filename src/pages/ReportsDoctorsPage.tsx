import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { filterAppointments, filterVisits } from "../reports/metrics";
import {
  daysAgoDateOnly,
  getTodayDateOnly,
  isCancelledAppointment,
  isCompletedAppointment,
  useReportsDataset,
} from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

type DoctorPerformanceItem = {
  id: string;
  name: string;
  appointmentsCount: number;
  visitsCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;
};

export default function ReportsDoctorsPage() {
  const { doctors, appointments, visits, clinics, scope, sourceNotice, isLoading } = useReportsDataset();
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

  const doctorPerformance = useMemo<DoctorPerformanceItem[]>(() => {
    return doctors
      .filter((doctor) => (!effectiveClinicId ? true : doctor.clinicId === effectiveClinicId))
      .map((doctor) => {
        const doctorAppointments = filteredAppointments.filter((item) => item.doctorId === doctor.id);
        const doctorVisits = filteredVisits.filter((item) => item.doctorId === doctor.id);
        const completed = doctorAppointments.filter((item) => isCompletedAppointment(item.status)).length;
        const cancelled = doctorAppointments.filter((item) => isCancelledAppointment(item.status)).length;
        const completionRate = doctorAppointments.length > 0 ? Math.round((completed / doctorAppointments.length) * 100) : 0;

        return {
          id: doctor.id,
          name: doctor.fullName,
          appointmentsCount: doctorAppointments.length,
          visitsCount: doctorVisits.length,
          completedCount: completed,
          cancelledCount: cancelled,
          completionRate: Math.max(0, Math.min(100, completionRate)),
        };
      })
      .sort((a, b) => (b.appointmentsCount === a.appointmentsCount ? b.visitsCount - a.visitsCount : b.appointmentsCount - a.appointmentsCount));
  }, [doctors, filteredAppointments, filteredVisits, effectiveClinicId]);

  const activeDoctors = doctorPerformance.filter((item) => item.appointmentsCount > 0 || item.visitsCount > 0);
  const topDoctors = activeDoctors.slice(0, 8);
  const maxAppointments = Math.max(1, ...topDoctors.map((item) => item.appointmentsCount));
  const avgCompletion =
    activeDoctors.length > 0 ? Math.round(activeDoctors.reduce((sum, item) => sum + item.completionRate, 0) / activeDoctors.length) : 0;

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير الأطباء...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقارير أداء الأطباء</div>
          <div className="pageHeaderSub">متابعة الضغط التشغيلي والإنجاز والإلغاء لكل طبيب.</div>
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
        <ReportsKpiCard title="الأطباء النشطون" value={activeDoctors.length} tone="info" />
        <ReportsKpiCard title="إجمالي مواعيد الأطباء" value={filteredAppointments.length} />
        <ReportsKpiCard title="إجمالي زيارات الأطباء" value={filteredVisits.length} />
        <ReportsKpiCard title="متوسط الإنجاز" value={`${avgCompletion}%`} tone="success" />
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">ترتيب نشاط الأطباء</div>
            <div className="panelSub">الترتيب مبني على حجم المواعيد مع إظهار زيارات وإنجاز وإلغاء كل طبيب.</div>
          </div>
        </div>
        <div className="reportsProgressList">
          {topDoctors.length === 0 ? (
            <div className="emptyState">لا توجد بيانات أطباء ضمن الفترة الحالية.</div>
          ) : (
            topDoctors.map((item) => (
              <div key={item.id} className="reportsDoctorCard">
                <ReportsProgressRow label={item.name} value={item.appointmentsCount} maxValue={maxAppointments} subtitle="موعد" />
                <div className="reportsDoctorStats">
                  <span>زيارات: {item.visitsCount}</span>
                  <span>إنجاز: {item.completionRate}%</span>
                  <span>إلغاء: {item.cancelledCount}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تقارير الأطباء القابلة للطباعة</div>
            <div className="panelSub">تقرير أسبوعي مفصل لكل طبيب مع جدول الدوام والحمل التشغيلي.</div>
          </div>
        </div>
        <div className="reportsSimpleList">
          {topDoctors.length === 0 ? (
            <div className="emptyState">لا توجد بيانات أطباء نشطين للطباعة.</div>
          ) : (
            topDoctors.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.name}</span>
                <div className="reportsItemActions">
                  <small>{item.appointmentsCount} موعد</small>
                  <Link className="button buttonSecondary" to={`/reports/doctors/${item.id}/print`}>
                    تقرير الطبيب
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
