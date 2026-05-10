import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import ReportsProgressRow from "../components/reports/ReportsProgressRow";
import { buildAgeGroups, buildPatientGenderDistribution, filterAppointments, filterVisits } from "../reports/metrics";
import { daysAgoDateOnly, getTodayDateOnly, useReportsDataset } from "../reports/useReportsDataset";
import type { AppointmentResponseDto } from "../types/appointment";
import type { PatientVisitResponseDto } from "../types/patientVisit";
import { ActionTextButton } from "../ui/ActionButtons";

function getFirstSeenDate(patientId: string, appointments: AppointmentResponseDto[], visits: PatientVisitResponseDto[]): string {
  const dateCandidates: string[] = [];
  appointments.forEach((item) => {
    if (item.patientId === patientId) dateCandidates.push(item.appointmentDate);
  });
  visits.forEach((item) => {
    if (item.patientId === patientId) dateCandidates.push(item.visitDate);
  });
  return dateCandidates.sort((a, b) => (a > b ? 1 : -1))[0] ?? "";
}

export default function ReportsPatientsPage() {
  const { patients, appointments, visits, clinics, scope, sourceNotice, isLoading } = useReportsDataset();
  const [fromDate, setFromDate] = useState(daysAgoDateOnly(90));
  const [toDate, setToDate] = useState(getTodayDateOnly());
  const [clinicId, setClinicId] = useState("");

  const effectiveClinicId = scope.isLocked ? scope.clinicId : clinicId;

  const scopedAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        fromDate: "",
        toDate: "",
        clinicId: effectiveClinicId || undefined,
      }),
    [appointments, effectiveClinicId],
  );

  const scopedVisits = useMemo(
    () =>
      filterVisits(visits, {
        fromDate: "",
        toDate: "",
        clinicId: effectiveClinicId || undefined,
      }),
    [visits, effectiveClinicId],
  );

  const patientIdsInScope = useMemo(() => {
    const set = new Set<string>();
    scopedAppointments.forEach((item) => set.add(item.patientId));
    scopedVisits.forEach((item) => set.add(item.patientId));
    return set;
  }, [scopedAppointments, scopedVisits]);

  const scopedPatients = useMemo(
    () => patients.filter((item) => patientIdsInScope.has(item.id)),
    [patients, patientIdsInScope],
  );

  const newPatientsCount = useMemo(
    () =>
      scopedPatients.filter((patient) => {
        const firstSeen = getFirstSeenDate(patient.id, scopedAppointments, scopedVisits);
        if (!firstSeen) return false;
        return firstSeen >= fromDate && firstSeen <= toDate;
      }).length,
    [scopedPatients, scopedAppointments, scopedVisits, fromDate, toDate],
  );

  const activePatientsCount = useMemo(() => {
    const last30 = daysAgoDateOnly(30);
    const activeSet = new Set<string>();
    scopedVisits.forEach((item) => {
      if (item.visitDate >= last30) activeSet.add(item.patientId);
    });
    return activeSet.size;
  }, [scopedVisits]);

  const lessRecentCount = Math.max(0, scopedPatients.length - activePatientsCount);
  const genderDistribution = useMemo(() => buildPatientGenderDistribution(scopedPatients), [scopedPatients]);
  const ageGroups = useMemo(() => buildAgeGroups(scopedPatients), [scopedPatients]);
  const maxGender = Math.max(1, ...genderDistribution.map((item) => item.count));
  const maxAgeGroup = Math.max(1, ...ageGroups.map((item) => item.count));
  const patientRanking = useMemo(() => {
    return scopedPatients
      .map((patient) => ({
        id: patient.id,
        name: patient.fullName,
        visitsCount: scopedVisits.filter((item) => item.patientId === patient.id).length,
      }))
      .sort((a, b) => (b.visitsCount === a.visitsCount ? a.name.localeCompare(b.name, "ar") : b.visitsCount - a.visitsCount))
      .slice(0, 8);
  }, [scopedPatients, scopedVisits]);

  if (isLoading) {
    return (
      <div className="page reportsPage">
        <div className="alert alertInfo">جاري تحميل تقارير المرضى...</div>
      </div>
    );
  }

  return (
    <div className="page reportsPage printablePage">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">تقارير المرضى</div>
          <div className="pageHeaderSub">رؤية واضحة لنمو قاعدة المرضى، النشاط، والتوزيع الديموغرافي.</div>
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
        <ReportsKpiCard title="إجمالي المرضى" value={scopedPatients.length} tone="info" />
        <ReportsKpiCard title="مرضى جدد (حسب الفترة)" value={newPatientsCount} tone="success" />
        <ReportsKpiCard title="مرضى نشطون (آخر 30 يوم)" value={activePatientsCount} />
        <ReportsKpiCard title="أقل نشاطًا" value={lessRecentCount} tone="warning" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">التوزيع حسب الجنس</div>
              <div className="panelSub">يدعم قراءة خصائص قاعدة المرضى الحالية.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {genderDistribution.map((item) => (
              <ReportsProgressRow key={item.id} label={item.label} value={item.count} maxValue={maxGender} subtitle="مريض" />
            ))}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">التوزيع حسب الفئات العمرية</div>
              <div className="panelSub">مفيد لتخطيط العيادات والخدمات الوقائية.</div>
            </div>
          </div>
          <div className="reportsProgressList">
            {ageGroups.map((item) => (
              <ReportsProgressRow key={item.id} label={item.label} value={item.count} maxValue={maxAgeGroup} subtitle="مريض" />
            ))}
          </div>
        </article>
      </section>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">تقارير المرضى القابلة للطباعة</div>
            <div className="panelSub">اختر مريضًا لإصدار تقرير A4 مفصل.</div>
          </div>
        </div>
        {patientRanking.length === 0 ? (
          <div className="emptyState">لا تتوفر بيانات مرضى لعرض تقارير فردية.</div>
        ) : (
          <div className="reportsSimpleList">
            {patientRanking.map((item) => (
              <div key={item.id} className="reportsSimpleItem">
                <span>{item.name}</span>
                <div className="reportsItemActions">
                  <small>{item.visitsCount} زيارة</small>
                  <Link className="button buttonSecondary" to={`/reports/patients/${item.id}/print`}>
                    تقرير المريض
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
