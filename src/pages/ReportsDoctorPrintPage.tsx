import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doctorSchedulesApi } from "../api/doctorSchedulesApi";
import { ActionTextButton } from "../ui/ActionButtons";
import { groupByClinic, groupAppointmentsByStatus, summarizeAppointmentsVsVisits } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, resolveAppointmentStatusKey, useReportsDataset } from "../reports/useReportsDataset";
import type { DoctorScheduleResponseDto } from "../types/doctorSchedule";
import { getArabicDayName } from "../types/doctorSchedule";
import { BRANDING } from "../config/branding";

function buildDefaultSchedule(doctorId: string, doctorName: string): DoctorScheduleResponseDto[] {
  return [
    { id: `${doctorId}-s1`, doctorId, doctorName, dayOfWeek: 0, startTime: "09:00:00", endTime: "15:00:00" },
    { id: `${doctorId}-s2`, doctorId, doctorName, dayOfWeek: 1, startTime: "09:00:00", endTime: "15:00:00" },
    { id: `${doctorId}-s3`, doctorId, doctorName, dayOfWeek: 2, startTime: "09:00:00", endTime: "15:00:00" },
    { id: `${doctorId}-s4`, doctorId, doctorName, dayOfWeek: 3, startTime: "09:00:00", endTime: "15:00:00" },
    { id: `${doctorId}-s5`, doctorId, doctorName, dayOfWeek: 4, startTime: "09:00:00", endTime: "15:00:00" },
  ];
}

function getStatusLabel(status: string): string {
  if (status === "confirmed") return "مؤكد";
  if (status === "completed") return "مكتمل";
  if (status === "cancelled") return "ملغي";
  if (status === "no_show") return "لم يحضر";
  return "مجدول";
}

export default function ReportsDoctorPrintPage() {
  const { id } = useParams<{ id: string }>();
  const { doctors, appointments, visits, sourceNotice, isLoading } = useReportsDataset();
  const [schedules, setSchedules] = useState<DoctorScheduleResponseDto[]>([]);
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);
  const doctorId = (id ?? "").trim();
  const today = getTodayDateOnly();
  const weekStart = daysAgoDateOnly(6);

  const doctor = useMemo(() => doctors.find((item) => item.id === doctorId) ?? doctors[0] ?? null, [doctors, doctorId]);

  useEffect(() => {
    let active = true;
    async function loadSchedules() {
      if (!doctor) return;
      try {
        const rows = await doctorSchedulesApi.getByDoctor(doctor.id);
        if (!active) return;
        if (rows.length > 0) {
          setSchedules(rows);
          setScheduleNotice(null);
        } else {
          setSchedules(buildDefaultSchedule(doctor.id, doctor.fullName));
          setScheduleNotice("تم عرض جدول دوام تجريبي لعدم توفر جدول فعلي للطبيب.");
        }
      } catch {
        if (!active) return;
        setSchedules(buildDefaultSchedule(doctor.id, doctor.fullName));
        setScheduleNotice("تم عرض جدول دوام تجريبي لأن بيانات الجدول غير متاحة حالياً.");
      }
    }
    void loadSchedules();
    return () => {
      active = false;
    };
  }, [doctor]);

  const doctorAppointments = useMemo(
    () => appointments.filter((item) => item.doctorId === doctor?.id).sort((a, b) => (a.appointmentDate > b.appointmentDate ? -1 : 1)),
    [appointments, doctor],
  );
  const doctorVisits = useMemo(() => visits.filter((item) => item.doctorId === doctor?.id), [visits, doctor]);
  const todayAppointments = doctorAppointments.filter((item) => item.appointmentDate === today);
  const thisWeekAppointments = doctorAppointments.filter((item) => item.appointmentDate >= weekStart && item.appointmentDate <= today);
  const statusSummary = groupAppointmentsByStatus(thisWeekAppointments);
  const visitsSummary = summarizeAppointmentsVsVisits(thisWeekAppointments, doctorVisits.filter((item) => item.visitDate >= weekStart && item.visitDate <= today));
  const workloadByClinic = groupByClinic(thisWeekAppointments);

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تجهيز تقرير الطبيب...</div>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="page reportsPage">
        <div className="alert alertError">تعذر العثور على بيانات الطبيب.</div>
        <Link className="button buttonSecondary" to="/reports/doctors">
          العودة إلى تقارير الأطباء
        </Link>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader noPrint">
        <div>
          <div className="pageHeaderTitle">تقرير الطبيب القابل للطباعة</div>
          <div className="pageHeaderSub">تقرير أسبوعي تشغيلي يتضمن الدوام والمواعيد والأداء.</div>
        </div>
        <div className="pageHeaderActions">
          <ActionTextButton action="print" label="طباعة التقرير" onClick={() => window.print()} />
          <Link className="button buttonSecondary" to="/reports/doctors">
            العودة
          </Link>
        </div>
      </div>

      {sourceNotice ? <div className="alert alertWarning noPrint">{sourceNotice}</div> : null}
      {scheduleNotice ? <div className="alert alertWarning noPrint">{scheduleNotice}</div> : null}

      <section className="panelCard reportSheet">
        <div className="reportHeader">
          <div>
            <h1>تقرير الطبيب</h1>
            <p>{`تقرير تشغيلي أسبوعي - ${BRANDING.productNameAr}`}</p>
          </div>
          <div className="reportMeta">
            <div>تاريخ الإصدار: {today}</div>
            <div>معرف الطبيب: {doctor.id}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>ملف الطبيب</h2>
          <div className="reportInfoGrid">
            <div><strong>الاسم:</strong> {doctor.fullName}</div>
            <div><strong>الاختصاص:</strong> {doctor.specialtyName || "—"}</div>
            <div><strong>العيادة الأساسية:</strong> {doctor.clinicName || "—"}</div>
            <div><strong>سنوات الخبرة:</strong> {doctor.experienceYears}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>جدول الدوام الأسبوعي</h2>
          <div className="reportTableWrap">
            <table className="reportTable">
              <thead>
                <tr>
                  <th>اليوم</th>
                  <th>وقت البداية</th>
                  <th>وقت النهاية</th>
                </tr>
              </thead>
              <tbody>
                {schedules
                  .slice()
                  .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
                  .map((item) => (
                    <tr key={item.id}>
                      <td>{getArabicDayName(item.dayOfWeek)}</td>
                      <td>{item.startTime || "—"}</td>
                      <td>{item.endTime || "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="reportSection">
          <h2>ملخص المواعيد والزيارات</h2>
          <div className="reportStatsGrid">
            <div className="reportStatCard">
              <span>مواعيد اليوم</span>
              <strong>{todayAppointments.length}</strong>
            </div>
            <div className="reportStatCard">
              <span>مواعيد هذا الأسبوع</span>
              <strong>{thisWeekAppointments.length}</strong>
            </div>
            <div className="reportStatCard">
              <span>معدل الإنجاز الأسبوعي</span>
              <strong>{visitsSummary.completionRate}%</strong>
            </div>
            <div className="reportStatCard">
              <span>زيارات مرتبطة</span>
              <strong>{doctorVisits.length}</strong>
            </div>
          </div>
        </div>

        <div className="reportSection">
          <h2>ملخص الحالات (هذا الأسبوع)</h2>
          <div className="reportsSimpleList">
            {statusSummary.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="reportSection">
          <h2>مواعيد اليوم</h2>
          {todayAppointments.length === 0 ? (
            <div className="emptyState">لا توجد مواعيد اليوم لهذا الطبيب.</div>
          ) : (
            <div className="reportTableWrap">
              <table className="reportTable">
                <thead>
                  <tr>
                    <th>الوقت</th>
                    <th>المريض</th>
                    <th>العيادة</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAppointments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.startTime}</td>
                      <td>{item.patientName}</td>
                      <td>{item.clinicName}</td>
                      <td>{getStatusLabel(resolveAppointmentStatusKey(item.status))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="reportSection">
          <h2>عبء العمل حسب العيادة</h2>
          <div className="reportsSimpleList">
            {workloadByClinic.length === 0 ? (
              <div className="emptyState">لا توجد بيانات عبء عمل حسب العيادة.</div>
            ) : (
              workloadByClinic.map((item) => (
                <div key={item.id} className="reportsSimpleItem">
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
