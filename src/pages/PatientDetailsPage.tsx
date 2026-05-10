import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import AttachmentSection, { type AttachmentSeedItem } from "../components/common/AttachmentSection";
import { getPreviewPatientById, getPreviewVisitsByPatientId } from "../data/patientVisitsPreview";
import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";
import { calculateAge, getGenderLabel, normalizeDateOnly } from "../types/patient";
import { getLatestVisit, getNearestFollowUpDate } from "../types/patientVisit";
import { ActionTextButton } from "../ui/ActionButtons";
import { getEntityAttachments, setEntityAttachments } from "../utils/attachmentStore";

type DetailsSection = "basic" | "summary" | "future";

function getTodayDateOnly(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function PatientDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const normalizedId = (id ?? "").trim().toLowerCase();
  const isPreviewMode = normalizedId.startsWith("preview");

  const [patient, setPatient] = useState<PatientResponseDto | null>(null);
  const [visits, setVisits] = useState<PatientVisitResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<DetailsSection>("basic");

  const age = useMemo(() => (patient ? calculateAge(patient.dateOfBirth) : null), [patient]);
  const latestVisit = useMemo(() => getLatestVisit(visits), [visits]);
  const nearestFollowUpDate = useMemo(() => getNearestFollowUpDate(visits, getTodayDateOnly()), [visits]);
  const visitCount = visits.length;
  const attachmentSeed = useMemo<AttachmentSeedItem[]>(() => {
    const stored = patient?.id ? getEntityAttachments("patient", patient.id) : [];
    if (stored.length > 0) return stored;
    return [
      {
        id: `${patient?.id ?? "patient"}-att-1`,
        fileName: "تقرير-تحليل-دم.pdf",
        fileType: "pdf",
        fileSize: "1.4 MB",
        uploadedAt: latestVisit?.visitDate || getTodayDateOnly(),
        uploadedBy: "الاستقبال",
        description: "نتائج تحليل دم شامل مرتبطة بملف المريض.",
        source: "demo",
      },
      {
        id: `${patient?.id ?? "patient"}-att-2`,
        fileName: "أشعة-صدر.jpg",
        fileType: "image",
        fileSize: "780 KB",
        uploadedAt: getTodayDateOnly(),
        uploadedBy: "قسم الأشعة",
        description: "صورة أشعة صدر ضمن المستندات التشخيصية.",
        source: "demo",
      },
      {
        id: `${patient?.id ?? "patient"}-att-3`,
        fileName: "نتيجة-مختبر.png",
        fileType: "image",
        fileSize: "460 KB",
        uploadedAt: getTodayDateOnly(),
        uploadedBy: "قسم المختبر",
        description: "نتيجة مخبرية مرفقة كصورة توثيقية.",
        source: "demo",
      },
      {
        id: `${patient?.id ?? "patient"}-att-4`,
        fileName: "وصفة-طبية.pdf",
        fileType: "pdf",
        fileSize: "320 KB",
        uploadedAt: getTodayDateOnly(),
        uploadedBy: "الطبيب المعالج",
        description: "الوصفة الطبية الأخيرة للمريض.",
        source: "demo",
      },
    ];
  }, [patient?.id, latestVisit?.visitDate]);

  function printPatientProfile() {
    window.print();
  }

  useEffect(() => {
    async function loadPatientDetails() {
      if (!normalizedId) {
        setErrorMessage("لم يتم تحديد معرف المريض.");
        setIsLoading(false);
        return;
      }

      if (isPreviewMode) {
        setPatient(getPreviewPatientById(normalizedId));
        setVisits(getPreviewVisitsByPatientId(normalizedId));
        setErrorMessage(null);
        setInfoMessage("وضع المعاينة مفعل: بيانات تجريبية لعرض ملف المريض.");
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
        const visitResult = await patientVisitsApi.getByPatientId(normalizedId);
        setVisits(visitResult);
        if (visitResult.length === 0) {
          setInfoMessage("لا توجد زيارات مسجلة لهذا المريض حالياً.");
        }
      } catch {
        setVisits([]);
        setInfoMessage("تعذر تحميل سجل الزيارات حالياً.");
      } finally {
        setIsLoading(false);
      }
    }

    void loadPatientDetails();
  }, [normalizedId, isPreviewMode]);

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل تفاصيل المريض...</div>
        </div>
      </div>
    );
  }

  if (errorMessage || !patient) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض بيانات المريض."}</div>
        <div className="formActions">
          <Link className="button buttonSecondary" to="/patients">
            العودة إلى قائمة المرضى
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page patientDetailsPage printablePage">
      <div className="patientHeroCard">
        <div className="patientHeroIdentity">
          <div className="patientAvatar" aria-hidden="true">
            {patient.fullName.slice(0, 1)}
          </div>
          <div>
            <div className="patientHeroName">{patient.fullName}</div>
            <div className="patientHeroSub">ملف مريض واحد مع ملخص طبي وسجل زيارات.</div>
            <div className="patientHeroTags">
              <span className="badge badgeNeutral">رقم الملف: {patient.id}</span>
              <span className="badge badgeSuccess">{getGenderLabel(patient.gender)}</span>
              <span className="badge badgeNeutral">العمر: {age ?? "—"}</span>
            </div>
          </div>
        </div>

        <div className="patientDetailsActions noPrint">
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/patients")}>
            رجوع
          </button>
          <Link className="button buttonSecondary" to={`/patients/${patient.id}/visits`}>
            سجل الزيارات
          </Link>
          <Link className="button buttonPrimary" to={`/patient-visits?patientId=${patient.id}`}>
            + إضافة زيارة
          </Link>
          <ActionTextButton action="print" label="طباعة ملف المريض" onClick={printPatientProfile} />
        </div>
      </div>

      <div className="patientSectionsTabs noPrint" role="tablist" aria-label="أقسام ملف المريض">
        <button type="button" className={`sectionTab ${activeSection === "basic" ? "sectionTabActive" : ""}`} onClick={() => setActiveSection("basic")}>
          البيانات الأساسية
        </button>
        <button type="button" className={`sectionTab ${activeSection === "summary" ? "sectionTabActive" : ""}`} onClick={() => setActiveSection("summary")}>
          الملخص الطبي
        </button>
        <button type="button" className={`sectionTab ${activeSection === "future" ? "sectionTabActive" : ""}`} onClick={() => setActiveSection("future")}>
          الزيارات
        </button>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}

      {activeSection === "basic" ? (
        <section className="panelCard patientSummaryCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">بيانات المريض الأساسية</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>الاسم الكامل:</strong> {patient.fullName}
            </div>
            <div>
              <strong>رقم الهاتف:</strong> {patient.phoneNumber}
            </div>
            <div>
              <strong>الجنس:</strong> {getGenderLabel(patient.gender)}
            </div>
            <div>
              <strong>تاريخ الولادة:</strong> <span className="dateCell">{normalizeDateOnly(patient.dateOfBirth)}</span>
            </div>
            <div>
              <strong>العنوان:</strong> {patient.address || "—"}
            </div>
          </div>
        </section>
      ) : null}

      {activeSection === "summary" ? (
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الملخص الطبي</div>
            </div>
          </div>
          <div className="patientSummaryGrid">
            <div className="patientSummaryItem">
              <span>آخر زيارة</span>
              <strong className="dateCell">{latestVisit?.visitDate ?? "—"}</strong>
            </div>
            <div className="patientSummaryItem">
              <span>المراجعة القادمة</span>
              <strong className="dateCell">{nearestFollowUpDate || "—"}</strong>
            </div>
            <div className="patientSummaryItem">
              <span>عدد الزيارات</span>
              <strong>{visitCount}</strong>
            </div>
            <div className="patientSummaryItem">
              <span>آخر طبيب</span>
              <strong>{latestVisit?.doctorName ?? "—"}</strong>
            </div>
            <div className="patientSummaryItem">
              <span>آخر عيادة</span>
              <strong>{latestVisit?.clinicName ?? "—"}</strong>
            </div>
          </div>
        </section>
      ) : null}

      {activeSection === "future" ? (
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">سجل الزيارات</div>
            </div>
            <Link className="button buttonPrimary noPrint" to={`/patients/${patient.id}/visits`}>
              فتح السجل الكامل
            </Link>
          </div>
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">عرض كامل للزيارات في صفحة سجل الزيارات.</div>
            <div className="emptyStateSub">يمكنك الطباعة من هذه الصفحة أو من صفحة سجل الزيارات.</div>
          </div>
        </section>
      ) : null}

      <AttachmentSection
        title="مرفقات المريض"
        subtitle="ملفات الملف الطبي: تقارير، تحاليل، صور أشعة، ووصفات."
        emptyLabel="لا توجد مرفقات محفوظة لهذا المريض."
        initialItems={attachmentSeed}
        onItemsChange={(items) => setEntityAttachments("patient", patient.id, items)}
        entityLabel="ملف المريض"
        acceptedTypesText="PDF, JPG, PNG, DOCX"
        uploadHint="أضف تقارير أو صور فحوصات مرتبطة بالمريض. الرفع الفعلي سيُربط لاحقًا مع خدمة التخزين."
        futureHint="واجهة المرفقات جاهزة للربط مع خدمة التخزين الخلفية عند تفعيل API المرفقات."
      />
    </div>
  );
}
