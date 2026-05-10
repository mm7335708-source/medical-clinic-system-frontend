import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ActionTextButton } from "../ui/ActionButtons";
import { useReportsDataset } from "../reports/useReportsDataset";
import { groupByClinic } from "../reports/metrics";
import { resolveAppointmentStatusKey } from "../reports/useReportsDataset";
import { BRANDING } from "../config/branding";

function getStatusLabel(status: string): string {
  if (status === "confirmed") return "مؤكد";
  if (status === "completed") return "مكتمل";
  if (status === "cancelled") return "ملغي";
  if (status === "no_show") return "لم يحضر";
  return "مجدول";
}

export default function ReportsPatientPrintPage() {
  const { id } = useParams<{ id: string }>();
  const { patients, appointments, visits, sourceNotice, isLoading } = useReportsDataset();
  const patientId = (id ?? "").trim();

  const patient = useMemo(() => patients.find((item) => item.id === patientId) ?? patients[0] ?? null, [patients, patientId]);

  const patientAppointments = useMemo(
    () =>
      appointments
        .filter((item) => item.patientId === patient?.id)
        .sort((a, b) => (a.appointmentDate === b.appointmentDate ? (a.startTime > b.startTime ? 1 : -1) : a.appointmentDate > b.appointmentDate ? -1 : 1)),
    [appointments, patient],
  );

  const patientVisits = useMemo(
    () => visits.filter((item) => item.patientId === patient?.id).sort((a, b) => (a.visitDate > b.visitDate ? -1 : 1)),
    [visits, patient],
  );

  const visitsByClinic = useMemo(() => groupByClinic(patientVisits), [patientVisits]);
  const visitedClinicsCount = visitsByClinic.filter((item) => item.count > 0).length;
  const lastVisit = patientVisits[0]?.visitDate || "—";

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تجهيز تقرير المريض...</div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="page reportsPage">
        <div className="alert alertError">تعذر العثور على بيانات المريض.</div>
        <Link className="button buttonSecondary" to="/reports/patients">
          العودة إلى تقارير المرضى
        </Link>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader noPrint">
        <div>
          <div className="pageHeaderTitle">تقرير المريض القابل للطباعة</div>
          <div className="pageHeaderSub">ملف تشغيلي شامل للمواعيد والزيارات والمتابعات بصيغة مناسبة للطباعة A4.</div>
        </div>
        <div className="pageHeaderActions">
          <ActionTextButton action="print" label="طباعة التقرير" onClick={() => window.print()} />
          <Link className="button buttonSecondary" to="/reports/patients">
            العودة
          </Link>
        </div>
      </div>

      {sourceNotice ? <div className="alert alertWarning noPrint">{sourceNotice}</div> : null}

      <section className="panelCard reportSheet">
        <div className="reportHeader">
          <div>
            <h1>تقرير المريض</h1>
            <p>{`${BRANDING.productNameAr} - ${BRANDING.productNameEn} - تقرير مطبوع`}</p>
          </div>
          <div className="reportMeta">
            <div>تاريخ الإصدار: {new Date().toISOString().slice(0, 10)}</div>
            <div>المعرف: {patient.id}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>بيانات المريض الأساسية</h2>
          <div className="reportInfoGrid">
            <div><strong>الاسم:</strong> {patient.fullName}</div>
            <div><strong>رقم الهاتف:</strong> {patient.phoneNumber || "—"}</div>
            <div><strong>تاريخ الميلاد:</strong> {patient.dateOfBirth || "—"}</div>
            <div><strong>العنوان:</strong> {patient.address || "—"}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>ملخص المريض</h2>
          <div className="reportStatsGrid">
            <div className="reportStatCard">
              <span>إجمالي المواعيد</span>
              <strong>{patientAppointments.length}</strong>
            </div>
            <div className="reportStatCard">
              <span>إجمالي الزيارات</span>
              <strong>{patientVisits.length}</strong>
            </div>
            <div className="reportStatCard">
              <span>آخر زيارة</span>
              <strong>{lastVisit}</strong>
            </div>
            <div className="reportStatCard">
              <span>عدد العيادات المزارة</span>
              <strong>{visitedClinicsCount}</strong>
            </div>
          </div>
        </div>

        <div className="reportSection">
          <h2>سجل المواعيد</h2>
          {patientAppointments.length === 0 ? (
            <div className="emptyState">لا توجد مواعيد مسجلة لهذا المريض.</div>
          ) : (
            <div className="reportTableWrap">
              <table className="reportTable">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>الوقت</th>
                    <th>العيادة</th>
                    <th>الطبيب</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {patientAppointments.slice(0, 40).map((item) => (
                    <tr key={item.id}>
                      <td>{item.appointmentDate}</td>
                      <td>{item.startTime}</td>
                      <td>{item.clinicName}</td>
                      <td>{item.doctorName}</td>
                      <td>{getStatusLabel(resolveAppointmentStatusKey(item.status))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="reportSection">
          <h2>سجل الزيارات</h2>
          {patientVisits.length === 0 ? (
            <div className="emptyState">لا توجد زيارات مسجلة لهذا المريض.</div>
          ) : (
            <div className="reportTableWrap">
              <table className="reportTable">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>العيادة</th>
                    <th>الطبيب</th>
                    <th>الشكوى</th>
                    <th>التشخيص</th>
                    <th>الملاحظات</th>
                  </tr>
                </thead>
                <tbody>
                  {patientVisits.slice(0, 60).map((item) => (
                    <tr key={item.id}>
                      <td>{item.visitDate || "—"}</td>
                      <td>{item.clinicName || "—"}</td>
                      <td>{item.doctorName || "—"}</td>
                      <td>{item.chiefComplaint || "—"}</td>
                      <td>{item.diagnosis || "—"}</td>
                      <td>{item.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="reportSection">
          <h2>تجميع الزيارات حسب العيادة</h2>
          <div className="reportsSimpleList">
            {visitsByClinic.length === 0 ? (
              <div className="emptyState">لا توجد زيارات لعرض التجميع.</div>
            ) : (
              visitsByClinic.map((item) => (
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
