import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doctorsApi } from "../api/doctorsApi";
import type { DoctorResponseDto } from "../types/doctor";
import { ActionButtonsGroup, ActionIconButton } from "../ui/ActionButtons";

const previewDoctor: DoctorResponseDto = {
  id: "preview",
  fullName: "د. سارة الربيعي",
  phoneNumber: "07704567890",
  experienceYears: 9,
  clinicId: "clinic-preview",
  clinicName: "عيادة الشفاء",
  specialtyId: "specialty-preview",
  specialtyName: "قلب",
};

export default function DoctorDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isPreviewMode = id === "preview";

  const [doctor, setDoctor] = useState<DoctorResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadDoctorDetails() {
      if (!id) {
        setErrorMessage("لم يتم تحديد معرف الدكتور.");
        setIsLoading(false);
        return;
      }

      if (isPreviewMode) {
        setDoctor(previewDoctor);
        setErrorMessage(null);
        setInfoMessage("وضع المعاينة مفعل: هذه بيانات DTO تجريبية لعرض التصميم.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setInfoMessage(null);
      try {
        const result = await doctorsApi.getById(id);
        setDoctor(result);
      } catch (error) {
        const message = error instanceof Error ? error.message : "تعذر تحميل بيانات الدكتور.";
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    }

    void loadDoctorDetails();
  }, [id, isPreviewMode]);

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل تفاصيل الدكتور...</div>
        </div>
      </div>
    );
  }

  if (errorMessage || !doctor) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض بيانات الدكتور."}</div>
        <Link className="button buttonSecondary" to="/doctors">
          العودة إلى قائمة الأطباء
        </Link>
      </div>
    );
  }

  return (
    <div className="page doctorDetailsPage">
      <div className="pageHeader doctorDetailsHeader">
        <div>
          <div className="pageHeaderTitle">{doctor.fullName}</div>
          <div className="pageHeaderSub">بطاقة الطبيب الأساسية مع أقسام مستقبلية جاهزة للتوسعة عند دعم API.</div>
        </div>

        <div className="doctorDetailsActions">
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/doctors")}>
            رجوع
          </button>
          <ActionButtonsGroup>
            <ActionIconButton
              action="edit"
              label="تعديل"
              onClick={() => setInfoMessage("سيتم ربط التعديل المباشر في صفحة التفاصيل بالخطوة القادمة.")}
            />
            <ActionIconButton
              action="delete"
              label="حذف"
              onClick={() => setInfoMessage("سيتم ربط الحذف المباشر في صفحة التفاصيل بالخطوة القادمة.")}
            />
          </ActionButtonsGroup>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}
      <div className="alert alertSuccess">
        بيانات هذه الصفحة مرتبطة فعليًا بـ DoctorResponseDto: الاسم، الهاتف، الخبرة، العيادة، الاختصاص.
      </div>

      <div className="detailsGrid">
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">المعلومات الأساسية</div>
              <div className="panelSub">حقول مدعومة مباشرة من DoctorResponseDto.</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>اسم الدكتور:</strong> {doctor.fullName}
            </div>
            <div>
              <strong>رقم الهاتف:</strong> {doctor.phoneNumber}
            </div>
            <div>
              <strong>سنوات الخبرة:</strong> {doctor.experienceYears}
            </div>
          </div>
        </section>

        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">المعلومات المهنية</div>
              <div className="panelSub">مرتبطة بالعيادة والاختصاص من العقد الفعلي.</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>العيادة:</strong> {doctor.clinicName || doctor.clinicId}
            </div>
            <div>
              <strong>الاختصاص:</strong> {doctor.specialtyName || doctor.specialtyId}
            </div>
          </div>
        </section>
      </div>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">أقسام مستقبلية</div>
            <div className="panelSub">
              هذه الأقسام Placeholder لحين توفر حقول الدوام والمواعيد والزيارات وحالة الدكتور في API.
            </div>
          </div>
        </div>
        <div className="alert alertInfo">هذه المعلومات ليست مربوطة ببيانات backend حالية.</div>
        <div className="futureInsights">
          <div className="futureItem">
            <span>جدول الدوام</span>
            <span className="badge badgeNeutral">قريبًا</span>
          </div>
          <div className="futureItem">
            <span>المواعيد</span>
            <span className="badge badgeNeutral">قريبًا</span>
          </div>
          <div className="futureItem">
            <span>زيارات المرضى</span>
            <span className="badge badgeNeutral">قريبًا</span>
          </div>
          <div className="futureItem">
            <span>حالة الدكتور</span>
            <span className="badge badgeWarn">Placeholder</span>
          </div>
          <div className="futureItem">
            <span>نشاط الدكتور</span>
            <span className="badge badgeNeutral">قريبًا</span>
          </div>
        </div>
      </section>
    </div>
  );
}
