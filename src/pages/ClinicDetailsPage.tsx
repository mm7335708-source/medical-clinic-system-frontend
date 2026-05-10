import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { clinicsApi } from "../api/clinicsApi";
import type { ClinicOwnerDraft, ClinicResponseDto } from "../types/clinic";
import { ActionButtonsGroup, ActionIconButton } from "../ui/ActionButtons";
import { loadClinicOwnerDrafts } from "../utils/clinicOwnerDraftStore";

const emptyOwner: ClinicOwnerDraft = {
  ownerName: "",
  ownerPhoneNumber: "",
};

const previewClinicDto: ClinicResponseDto = {
  id: "preview",
  clinicName: "عيادة الشفاء",
  city: "بغداد",
  address: "المنصور - شارع 14",
  phoneNumber: "07701234567",
  latitude: 33.3152,
  longitude: 44.3661,
};

const previewOwnerDto: ClinicOwnerDraft = {
  ownerName: "د. أحمد جاسم",
  ownerPhoneNumber: "07801234567",
};

function formatCoords(latitude: number, longitude: number): string {
  return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}

export default function ClinicDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isPreviewMode = id === "preview";

  const [clinic, setClinic] = useState<ClinicResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadClinicDetails() {
      if (!id) {
        setErrorMessage("لم يتم تحديد معرف العيادة.");
        setIsLoading(false);
        return;
      }

      if (isPreviewMode) {
        setClinic(previewClinicDto);
        setErrorMessage(null);
        setInfoMessage("وضع المعاينة مفعل: هذه بيانات DTO تجريبية لعرض التصميم فقط.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setInfoMessage(null);
      try {
        const result = await clinicsApi.getById(id);
        setClinic(result);
      } catch (error) {
        const message = error instanceof Error ? error.message : "تعذر تحميل تفاصيل العيادة.";
        setErrorMessage(message);
      } finally {
        setIsLoading(false);
      }
    }

    void loadClinicDetails();
  }, [id, isPreviewMode]);

  const owner = useMemo(() => {
    if (isPreviewMode) return previewOwnerDto;
    if (!id) return emptyOwner;
    const allDrafts = loadClinicOwnerDrafts();
    return allDrafts[id] ?? emptyOwner;
  }, [id, isPreviewMode]);

  if (isLoading) {
    return (
      <div className="page">
        <div className="panelCard">
          <div className="emptyState">جاري تحميل تفاصيل العيادة...</div>
        </div>
      </div>
    );
  }

  if (errorMessage || !clinic) {
    return (
      <div className="page">
        <div className="alert alertError">{errorMessage ?? "تعذر عرض بيانات العيادة."}</div>
        <div className="formActions">
          <Link className="button buttonSecondary" to="/clinics">
            العودة إلى قائمة العيادات
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page clinicDetailsPage">
      <div className="pageHeader clinicDetailsHeader">
        <div>
          <div className="pageHeaderTitle">{clinic.clinicName}</div>
          <div className="pageHeaderSub">تفاصيل العيادة وإعدادات مستقبلية للتوسع في الأطباء والزيارات وحالة العيادة.</div>
        </div>

        <div className="clinicDetailsActions">
          <button className="button buttonSecondary" type="button" onClick={() => navigate("/clinics")}>
            رجوع
          </button>
          <ActionButtonsGroup>
            <ActionIconButton
              action="edit"
              label="تعديل"
              onClick={() => setInfoMessage("سيتم ربط تعديل العيادة من صفحة التفاصيل في الخطوة القادمة.")}
            />
            <ActionIconButton
              action="delete"
              label="حذف"
              onClick={() => setInfoMessage("سيتم ربط حذف العيادة من صفحة التفاصيل في الخطوة القادمة.")}
            />
            <a
              className="actionIconButton actionToneView"
              href={`https://maps.google.com/?q=${clinic.latitude},${clinic.longitude}`}
              target="_blank"
              rel="noreferrer"
              title="عرض الموقع"
              aria-label="عرض الموقع"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2a7 7 0 0 0-7 7c0 4.8 7 13 7 13s7-8.2 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" />
              </svg>
              <span className="srOnly">عرض الموقع</span>
            </a>
          </ActionButtonsGroup>
        </div>
      </div>

      {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}

      <div className="detailsGrid">
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">المعلومات الأساسية</div>
              <div className="panelSub">بيانات مدعومة من عقد الباك إند الحالي.</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>اسم العيادة:</strong> {clinic.clinicName}
            </div>
            <div>
              <strong>المدينة:</strong> {clinic.city}
            </div>
            <div>
              <strong>العنوان:</strong> {clinic.address}
            </div>
            <div>
              <strong>رقم الهاتف:</strong> {clinic.phoneNumber}
            </div>
            <div>
              <strong>خط العرض:</strong> <span className="coordsText">{clinic.latitude}</span>
            </div>
            <div>
              <strong>خط الطول:</strong> <span className="coordsText">{clinic.longitude}</span>
            </div>
          </div>
        </section>

        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">بيانات صاحب العيادة</div>
              <div className="panelSub">حقول واجهة مستقبلية (غير مرتبطة بالباك إند حاليًا).</div>
            </div>
          </div>
          <div className="detailsList">
            <div>
              <strong>اسم صاحب العيادة:</strong> {owner.ownerName || "—"}
            </div>
            <div>
              <strong>رقم صاحب العيادة:</strong> {owner.ownerPhoneNumber || "—"}
            </div>
          </div>
          <div className="alert alertInfo">
            سيتم الاعتماد على هذه البيانات من API لاحقًا عند إضافة الحقول إلى DTO في الواجهة الخلفية.
          </div>
        </section>
      </div>

      <div className="detailsGrid">
        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">الموقع الجغرافي</div>
              <div className="panelSub">عرض الإحداثيات مع مساحة مخصصة لخريطة مستقبلية.</div>
            </div>
          </div>
          <div className="mapPlaceholder">
            <div className="mapPlaceholderIcon">📍</div>
            <div className="mapPlaceholderTitle">إحداثيات العيادة</div>
            <div className="coordsText">{formatCoords(clinic.latitude, clinic.longitude)}</div>
            <div className="mapPlaceholderSub">تكامل الخريطة التفاعلية سيكون في مرحلة لاحقة بدون تغيير بنية الصفحة.</div>
          </div>
        </section>

        <section className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">العلاقات والإحصاءات (مستقبلية)</div>
              <div className="panelSub">واجهة جاهزة لتوسعة الأطباء والزيارات وحالة العيادة لاحقًا.</div>
            </div>
          </div>
          <div className="futureInsights">
            <div className="futureItem">
              <span>الأطباء المرتبطون بالعيادة</span>
              <span className="badge badgeNeutral">قريبًا</span>
            </div>
            <div className="futureItem">
              <span>عدد الزيارات</span>
              <span className="badge badgeNeutral">قريبًا</span>
            </div>
            <div className="futureItem">
              <span>حالة العيادة</span>
              <span className="badge badgeWarn">Placeholder</span>
            </div>
          </div>
        </section>
      </div>

      <section className="panelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">ملاحظات وآخر نشاط</div>
            <div className="panelSub">قسم تمهيدي لإضافة سجلات النشاط والملاحظات الداخلية مستقبلًا.</div>
          </div>
        </div>
        <div className="futureNotes">
          <div className="futureNoteItem">
            <span className="dot dotBrand" />
            <span>لا توجد ملاحظات مرتبطة بهذه العيادة حاليًا.</span>
          </div>
          <div className="futureNoteItem">
            <span className="dot dotNeutral" />
            <span>سيتم إظهار سجل النشاط بعد ربطه بالباك إند.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
