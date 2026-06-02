import { Link } from "react-router-dom";
import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardClinicsPage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة نشاط العيادة...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="نشاط العيادة"
      subtitle="عرض نشاط التشغيل لنطاق العيادة الحالية بدون استكشاف متعدد العيادات."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل نشاط العيادة...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="مواعيد اليوم" value={model.clinicActivity.appointmentsToday} icon="📌" tone="info" />
        <DashboardStatCard title="زيارات اليوم" value={model.clinicActivity.visitsToday} icon="🧾" tone="info" />
        <DashboardStatCard title="متابعات اليوم" value={model.clinicActivity.followUpsToday} icon="📍" />
        <DashboardStatCard title="إجمالي المواعيد" value={model.totalAppointments} icon="📅" />
      </section>

      <article className="panelCard">
        <DashboardSectionHeader
          title="ملخص حركة العيادة الحالية"
          subtitle="الواجهة موجهة للتشغيل الداخلي ضمن عيادة واحدة."
          actions={
            <Link className="button buttonSecondary" to="/clinics">
              فتح بيانات العيادات
            </Link>
          }
        />
        <div className="dashboardClinicScopeCard">
          <h4>{model.clinicName}</h4>
          <p>جميع بيانات هذه الصفحة تعرض نشاط العيادة الحالية فقط.</p>
          <div className="dashboardClinicScopeMeta">
            <span>مرضى ضمن النطاق: {model.totalPatients}</span>
            <span>أطباء النطاق: {model.totalDoctors}</span>
            <span>زيارات مسجلة: {model.totalVisits}</span>
          </div>
        </div>
      </article>
    </DashboardPageFrame>
  );
}
