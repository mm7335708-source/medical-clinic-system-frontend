import { Link } from "react-router-dom";
import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardRankList from "../components/dashboard/DashboardRankList";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardDoctorsPage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة الأطباء...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="لوحة الأطباء"
      subtitle="تحليل نشاط الأطباء داخل العيادة الحالية."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل نشاط الأطباء...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="عدد الأطباء" value={model.totalDoctors} icon="🩺" />
        <DashboardStatCard title="مواعيد اليوم" value={model.todayAppointmentsCount} icon="📌" tone="info" />
        <DashboardStatCard title="مؤكدة" value={model.confirmedAppointmentsCount} icon="✅" tone="success" />
        <DashboardStatCard title="غير حاضرة" value={model.noShowAppointmentsCount} icon="⚠️" tone="warning" />
      </section>

      <article className="panelCard">
        <DashboardSectionHeader
          title="الأطباء الأكثر انشغالاً اليوم"
          subtitle="ترتيب داخلي حسب عدد مواعيد كل طبيب اليوم."
          actions={
            <Link className="button buttonSecondary" to="/doctors">
              فتح إدارة الأطباء
            </Link>
          }
        />
        <DashboardRankList items={model.busyDoctors} emptyText="لا يوجد نشاط أطباء مسجل اليوم." countLabel="موعد" />
      </article>
    </DashboardPageFrame>
  );
}
