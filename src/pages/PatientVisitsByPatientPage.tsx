import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { getPreviewPatientById, getPreviewVisitsByPatientId } from "../data/patientVisitsPreview";
import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";
import { calculateAge, getGenderLabel, normalizeDateOnly } from "../types/patient";
import { getLatestVisit, getNearestFollowUpDate } from "../types/patientVisit";
import { ActionTextButton } from "../ui/ActionButtons";

export default function PatientVisitsByPatientPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const normalizedId = (id ?? "").trim().toLowerCase();
  const isPreviewMode = normalizedId.startsWith("preview");

  const [patient, setPatient] = useState<PatientResponseDto | null>(null);
  const [visits, setVisits] = useState<PatientVisitResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const age = useMemo(() => (patient ? calculateAge(patient.dateOfBirth) : null), [patient]);
  const latestVisit = useMemo(() => getLatestVisit(visits), [visits]);
  const nextFollowUpDate = useMemo(() => getNearestFollowUpDate(visits, normalizeDateOnly(new Date().toISOString())), [visits]);
  const visitCount = visits.length;

  function printVisitsTimeline() {
    window.print();
  }

  useEffect(() => {
    async function loadPatientVisitsView() {
      if (!normalizedId) {
        setErrorMessage("لم يتم تحديد معرف المريض.");
        setIsLoading(false);
        return;
      }

      if (isPreviewMode) {
        setPatient(getPreviewPatientById(normalizedId));
        setVisits(getPreviewVisitsByPatientId(normalizedId));
        setInfoMessage("وضع المعاينة مفعل: بيانات تجريبية لسجل زيارات المريض.");
        setErrorMessage(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setInfoMessage(null);

      try {
        const patientResult = await patientsApi.getById(normalizedId);
        setPatient(patientResult);
      } catch (error) {
        const message = error instanceof Error ? error.message : "تعذر تحميل بيانات المريض.";
        setErrorMessage(message);
        setIsLoading(false);
        return;
      }

      try {
        const visitsResult = await patientVisitsApi.getByPatientId(normalizedId);
        setVisits(visitsResult);
        if (visitsResult.length === 0) {
          setInfoMessage("لا توجد زيارات حالية لهذا المريض.");
        }
      } catch {
        setVisits([]);
        setInfoMessage("تعذر تحميل سجل الزيارات حالياً.");
      } finally {
        setIsLoading(false);
      }
    }

    void loadPatientVisitsView();
  }, [normalizedId, isPreviewMode]);

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل سجل زيارات المريض...</div>
        </div>
      </div>
    );
  }

  if (errorMessage || !patient) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر فتح صفحة سجل الزيارات."}</div>
        <div className="formActions">
          <Link className="button buttonSecondary" to="/patients">
            العودة إلى قائمة المرضى
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page patientVisitsByPatientPage printablePage">
      <div className="patientHeroCard">
        <div className="patientHeroIdentity">
          <div className="patientAvatar" aria-hidden="true">
            {patient.fullName.slice(0, 1)}
          </div>
          <div>
            <div className="patientHeroName">{patient.fullName}</div>
            <div className="patientHeroSub">سجل زيارات مريض واحد مع تسلسل زمني واضح.</div>
            <div className="patientHeroTags">
              <span className="badge badgeNeutral">رقم الملف: {patient.id}</span>
              <span className="badge badgeSuccess">{getGenderLabel(patient.gender)}</span>
              <span className="badge badgeNeutral">العمر: {age ?? "—"}</span>
            </div>
          </div>
        </div>

        <div className="patientDetailsActions noPrint">
          <button className="button buttonSecondary" type="button" onClick={() => navigate(`/patients/${patient.id}`)}>
            ملف المريض
          </button>
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/patients")}>
            رجوع
          </button>
          <Link className="button buttonPrimary" to={`/patient-visits?patientId=${patient.id}`}>
            + إضافة زيارة
          </Link>
          <ActionTextButton action="print" label="طباعة سجل الزيارات" onClick={printVisitsTimeline} />
        </div>
      </div>

      <div className="summaryRow">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">عدد الزيارات</div>
            <div className="miniStatIcon">🗂️</div>
          </div>
          <div className="miniStatValue">{visitCount}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">آخر زيارة</div>
            <div className="miniStatIcon">📅</div>
          </div>
          <div className="miniStatValue dateCell">{latestVisit?.visitDate ?? "—"}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">المراجعة القادمة</div>
            <div className="miniStatIcon">⏭️</div>
          </div>
          <div className="miniStatValue dateCell">{nextFollowUpDate || "—"}</div>
        </div>
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">آخر طبيب/عيادة</div>
            <div className="miniStatIcon">🩺</div>
          </div>
          <div className="miniStatValue patientLastCareInfo">{latestVisit ? `${latestVisit.doctorName} - ${latestVisit.clinicName}` : "—"}</div>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">التاريخ الطبي للزيارات</div>
            <div className="panelSub">سجل زيارات مرتب زمنياً مع أهم تفاصيل كل زيارة.</div>
          </div>
        </div>

        {visits.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا يوجد سجل زيارات لهذا المريض حالياً.</div>
            <div className="emptyStateSub">أضف أول زيارة ليظهر التسلسل الزمني هنا.</div>
            <Link className="button buttonPrimary noPrint" to={`/patient-visits?patientId=${patient.id}`}>
              + إضافة زيارة
            </Link>
          </div>
        ) : (
          <div className="patientTimeline">
            {visits
              .slice()
              .sort((first, second) => (first.visitDate < second.visitDate ? 1 : -1))
              .map((visit) => (
                <div className="patientTimelineItem" key={visit.id}>
                  <span className="dot dotBrand" />
                  <div className="patientTimelineContent">
                    <div className="patientTimelineHead">
                      <strong>{visit.clinicName}</strong>
                      <span className="badge badgeNeutral dateCell">تاريخ الزيارة: {visit.visitDate}</span>
                    </div>
                    <div className="patientTimelineMeta">
                      <span>الطبيب: {visit.doctorName}</span>
                      <span className="dateCell">المراجعة القادمة: {visit.followUpDate || "—"}</span>
                    </div>
                    <div className="patientTimelineNotes">
                      <div>
                        <strong>الأعراض:</strong> {visit.chiefComplaint}
                      </div>
                      <div>
                        <strong>التشخيص:</strong> {visit.diagnosis || "—"}
                      </div>
                      <div>
                        <strong>الخطة العلاجية:</strong> {visit.treatmentPlan || "—"}
                      </div>
                      <div>
                        <strong>الوصفة:</strong> {visit.prescription || "—"}
                      </div>
                      <div>
                        <strong>ملاحظات:</strong> {visit.notes || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
