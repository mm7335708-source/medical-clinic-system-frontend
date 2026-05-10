import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { buildLastDaysSeries, filterAppointments, groupAppointmentsByStatus, groupByClinic, groupByDoctor } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import { ActionTextButton } from "../ui/ActionButtons";

export default function ReportsAppointmentsPage() {
  const { appointments, doctors, clinics, scope, sourceNotice, isLoading } = useReportsDataset();
  const [fromDate, setFromDate] = useState(daysAgoDateOnly(30));
  const [toDate, setToDate] = useState(getTodayDateOnly());
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [status, setStatus] = useState("");

  const effectiveClinicId = scope.isLocked ? scope.clinicId : clinicId;

  const filtered = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate,
        toDate,
        doctorId: doctorId || undefined,
        clinicId: effectiveClinicId || undefined,
        status: status || undefined,
      }),
    [appointments, fromDate, toDate, doctorId, effectiveClinicId, status],
  );

  const statusBreakdown = useMemo(() => groupAppointmentsByStatus(filtered), [filtered]);
  const byDoctor = useMemo(() => groupByDoctor(filtered).slice(0, 6), [filtered]);
  const byClinic = useMemo(() => groupByClinic(filtered), [filtered]);
  const dailySeries = useMemo(() => buildLastDaysSeries(filtered, 7, (item) => item.appointmentDate), [filtered]);

  const completedCount = statusBreakdown.find((item) => item.id === "completed")?.count ?? 0;
  const cancelledCount = statusBreakdown.find((item) => item.id === "cancelled")?.count ?? 0;
  const noShowCount = statusBreakdown.find((item) => item.id === "no_show")?.count ?? 0;
  const upcomingCount = filtered.filter((item) => item.appointmentDate >= getTodayDateOnly()).length;
  const completionRate = filtered.length > 0 ? Math.round((completedCount / filtered.length) * 100) : 0;

  const maxDaily = Math.max(1, ...dailySeries.map((item) => item.count));
  const maxDoctor = Math.max(1, ...byDoctor.map((item) => item.count));

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير المواعيد...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقارير المواعيد</div>
          <div className="pageHeaderSub">مؤشرات الحجز والحضور والإلغاء ضمن نطاق التشغيل الداخلي للعيادة.</div>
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
        <label className="field">
          <span className="fieldIcon">🧾</span>
          <select className="selectInput" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">كل الحالات</option>
            <option value="scheduled">مجدول</option>
            <option value="confirmed">مؤكد</option>
            <option value="completed">مكتمل</option>
            <option value="cancelled">ملغي</option>
            <option value="no_show">لم يحضر</option>
          </select>
        </label>
      </div>

      <section className="reportsKpiGrid">
        <ReportsKpiCard title="إجمالي المواعيد" value={filtered.length} tone="info" />
        <ReportsKpiCard title="مواعيد قادمة" value={upcomingCount} />
        <ReportsKpiCard title="مواعيد ملغاة" value={cancelledCount} tone="danger" />
        <ReportsKpiCard title="عدم حضور" value={noShowCount} tone="warning" />
        <ReportsKpiCard title="نسبة الإنجاز" value={`${completionRate}%`} tone="success" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">المواعيد خلال آخر 7 أيام</div>
              <div className="panelSub">قراءة سريعة لكثافة الحجز اليومية.</div>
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
              <div className="panelTitle">توزيع الحالات</div>
              <div className="panelSub">يُستخدم لتقييم جودة المتابعة والتنفيذ.</div>
            </div>
          </div>
          <div className="reportsSimpleList">
            {statusBreakdown.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الأطباء الأكثر نشاطًا في المواعيد</div>
              <div className="panelSub">يساعد الإدارة في توزيع الأحمال ووقت الاستقبال.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {byDoctor.length === 0 ? (
              <div className="emptyState">لا توجد بيانات مواعيد ضمن الفلاتر الحالية.</div>
            ) : (
              byDoctor.map((item) => (
                <ReportsProgressRow key={item.id} label={item.label} value={item.count} maxValue={maxDoctor} subtitle="موعد" />
              ))
            )}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">المواعيد حسب العيادة</div>
              <div className="panelSub">مفيد للمؤسسات متعددة الفروع أو للمراجعة التشغيلية العامة.</div>
            </div>
          </div>
          <div className="reportsSimpleList">
            {byClinic.length === 0 ? (
              <div className="emptyState">لا توجد بيانات عيادات مطابقة للفترة.</div>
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

      <section className="panelCard noPrint">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تقارير تشغيلية مرتبطة</div>
            <div className="panelSub">يمكن فتح تقارير عدم الحضور أو الاستقبال اليومي مباشرة.</div>
          </div>
        </div>
        <div className="reportsSimpleList">
          <div className="reportsSimpleItem">
            <span>تقرير عدم الحضور</span>
            <Link className="button buttonSecondary" to="/reports/appointments/no-show">
              فتح التقرير
            </Link>
          </div>
          <div className="reportsSimpleItem">
            <span>تقرير الاستقبال اليومي</span>
            <Link className="button buttonSecondary" to="/reports/reception/daily">
              فتح التقرير
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
