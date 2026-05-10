import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ActionTextButton } from "../ui/ActionButtons";
import { groupAppointmentsByStatus, summarizeAppointmentsVsVisits } from "../reports/metrics";
import { useReportsDataset } from "../reports/useReportsDataset";
import { BRANDING } from "../config/branding";

export default function ReportsClinicPrintPage() {
  const { id } = useParams<{ id: string }>();
  const { clinics, doctors, appointments, visits, sourceNotice, isLoading } = useReportsDataset();
  const clinicId = (id ?? "").trim();

  const clinic = useMemo(() => clinics.find((item) => item.id === clinicId) ?? clinics[0] ?? null, [clinics, clinicId]);
  const clinicDoctors = useMemo(() => doctors.filter((item) => item.clinicId === clinic?.id), [doctors, clinic]);
  const clinicAppointments = useMemo(() => appointments.filter((item) => item.clinicId === clinic?.id), [appointments, clinic]);
  const clinicVisits = useMemo(() => visits.filter((item) => item.clinicId === clinic?.id), [visits, clinic]);
  const summary = summarizeAppointmentsVsVisits(clinicAppointments, clinicVisits);
  const statusSummary = groupAppointmentsByStatus(clinicAppointments);

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تجهيز تقرير العيادة...</div>
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="page reportsPage">
        <div className="alert alertError">تعذر العثور على بيانات العيادة.</div>
        <Link className="button buttonSecondary" to="/reports/clinics">
          العودة إلى تقارير العيادات
        </Link>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader noPrint">
        <div>
          <div className="pageHeaderTitle">ملخص العيادة القابل للطباعة</div>
          <div className="pageHeaderSub">تقرير تشغيلي مختصر عن نشاط العيادة يمكن طباعته للإدارة.</div>
        </div>
        <div className="pageHeaderActions">
          <ActionTextButton action="print" label="طباعة التقرير" onClick={() => window.print()} />
          <Link className="button buttonSecondary" to="/reports/clinics">
            العودة
          </Link>
        </div>
      </div>

      {sourceNotice ? <div className="alert alertWarning noPrint">{sourceNotice}</div> : null}

      <section className="panelCard reportSheet">
        <div className="reportHeader">
          <div>
            <h1>ملخص العيادة</h1>
            <p>{`تقرير تشغيلي - ${BRANDING.productNameAr}`}</p>
          </div>
          <div className="reportMeta">
            <div>العيادة: {clinic.clinicName}</div>
            <div>التاريخ: {new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>بيانات أساسية</h2>
          <div className="reportInfoGrid">
            <div><strong>الاسم:</strong> {clinic.clinicName}</div>
            <div><strong>المدينة:</strong> {clinic.city || "—"}</div>
            <div><strong>الهاتف:</strong> {clinic.phoneNumber || "—"}</div>
            <div><strong>العنوان:</strong> {clinic.address || "—"}</div>
          </div>
        </div>

        <div className="reportSection">
          <h2>ملخص الأداء</h2>
          <div className="reportStatsGrid">
            <div className="reportStatCard"><span>الأطباء</span><strong>{clinicDoctors.length}</strong></div>
            <div className="reportStatCard"><span>المواعيد</span><strong>{clinicAppointments.length}</strong></div>
            <div className="reportStatCard"><span>الزيارات</span><strong>{clinicVisits.length}</strong></div>
            <div className="reportStatCard"><span>معدل الإنجاز</span><strong>{summary.completionRate}%</strong></div>
          </div>
        </div>

        <div className="reportSection">
          <h2>توزيع حالات المواعيد</h2>
          <div className="reportsSimpleList">
            {statusSummary.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
