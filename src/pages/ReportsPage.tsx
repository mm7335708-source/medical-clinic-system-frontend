import { Link } from "react-router-dom";
import ReportsAreaNav from "../components/reports/ReportsAreaNav";
import ReportsKpiCard from "../components/reports/ReportsKpiCard";
import { summarizeAppointmentsVsVisits } from "../reports/metrics";
import { useReportsDataset } from "../reports/useReportsDataset";

const reportCards = [
  { to: "/reports/appointments", title: "تقارير المواعيد", text: "حالة المواعيد، المواعيد اليومية، الحضور، والإلغاء." },
  { to: "/reports/visits", title: "تقارير الزيارات", text: "اتجاه الزيارات اليومية/الأسبوعية والمتابعات." },
  { to: "/reports/patients", title: "تقارير المرضى", text: "نمو المرضى والفئات العمرية والمرضى النشطون." },
  { to: "/reports/doctors", title: "تقارير الأطباء", text: "نشاط الأطباء، الإنجاز، أحمال المواعيد، وتقارير فردية للطباعة." },
  { to: "/reports/clinics", title: "تقارير العيادات", text: "مقارنة نشاط العيادات وملخصات قابلة للطباعة." },
  { to: "/reports/performance", title: "الأداء التشغيلي", text: "مؤشرات الإنجاز والتحويل والإلغاء وعدم الحضور." },
  { to: "/reports/reception/daily", title: "تقرير الاستقبال اليومي", text: "لوحة تنفيذ يومية لفريق الاستقبال مع ترتيب المواعيد." },
  { to: "/reports/appointments/no-show", title: "تقرير عدم الحضور", text: "متابعة مواعيد عدم الحضور لخفض الهدر التشغيلي." },
  { to: "/reports/visits/follow-up", title: "تقرير المتابعات", text: "قائمة المتابعات المستحقة اليوم وخلال الأسبوع القادم." },
];

export default function ReportsPage() {
  const { appointments, visits, doctors, patients, clinics, scope, sourceNotice, isLoading } = useReportsDataset();

  if (isLoading) {
    return (
      <div className="page reportsPage pageDashboard pageWide">
        <div className="alert alertInfo">جاري تجهيز وحدة التقارير...</div>
      </div>
    );
  }

  const summary = summarizeAppointmentsVsVisits(appointments, visits);

  return (
    <div className="page reportsPage pageDashboard pageWide">
      <section className="dashboardHero dashboardHeroClinic reportsHero">
        <div>
          <h1 className="dashboardHeroTitle">مركز التقارير والتحليلات</h1>
          <p className="dashboardHeroSub">
            مركز تقارير مهني لمدير العيادة والإدارة التشغيلية. يوفر صفحات تحليلية وصفحات تقارير عملية قابلة للطباعة ضمن نطاق العيادة.
          </p>
          <div className="dashboardScopeRow">
            <span className="dashboardScopeChip">نطاق التقرير: {scope.clinicName}</span>
            <span className="dashboardScopeChip">تقارير تشغيل العيادة</span>
            <span className="dashboardScopeChip">جاهز للطباعة والتوسعة</span>
          </div>
        </div>
        <div className="reportsHeroActions noPrint">
          <Link className="button buttonPrimary" to="/reports/performance">
            عرض ملخص الأداء
          </Link>
          <Link className="button buttonSecondary" to="/reports/reception/daily">
            تقرير الاستقبال اليومي
          </Link>
        </div>
      </section>

      <ReportsAreaNav />
      {sourceNotice ? <div className="alert alertWarning">{sourceNotice}</div> : null}

      <section className="reportsKpiGrid">
        <ReportsKpiCard title="إجمالي المواعيد" value={summary.appointmentsCount} subtitle="ضمن نطاق التقرير الحالي" tone="info" />
        <ReportsKpiCard title="إجمالي الزيارات" value={summary.visitsCount} subtitle="سجل الزيارات المرتبط" />
        <ReportsKpiCard title="معدل الإنجاز" value={`${summary.completionRate}%`} subtitle="نسبة المواعيد المكتملة" tone="success" />
        <ReportsKpiCard title="معدل التحويل" value={`${summary.conversionRate}%`} subtitle="تحويل الموعد إلى زيارة" tone="warning" />
        <ReportsKpiCard title="الأطباء ضمن النطاق" value={doctors.length} subtitle="تغطية فرق العمل" />
        <ReportsKpiCard title="المرضى ضمن النطاق" value={patients.length} subtitle="قاعدة المرضى الفعالة" />
        <ReportsKpiCard title="عدد العيادات" value={clinics.length} subtitle="نطاق البيانات المتاح" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">أقسام التقارير</div>
              <div className="panelSub">تنقل مباشر بين التقارير التحليلية والتشغيلية والقابلة للطباعة.</div>
            </div>
          </div>
          <div className="reportsCategoryGrid">
            {reportCards.map((card) => (
              <Link key={card.to} className="reportsCategoryCard" to={card.to}>
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </Link>
            ))}
          </div>
        </article>

        <article className="panelCard">
          <div className="panelHeader">
            <div>
              <div className="panelTitle">تقارير فردية مطبوعة</div>
              <div className="panelSub">استخدم هذه الروابط لفتح تقارير فردية A4.</div>
            </div>
          </div>
          <div className="reportsSimpleList">
            <div className="reportsSimpleItem">
              <span>تقرير المريض الفردي</span>
              <Link className="button buttonSecondary" to="/reports/patients">
                اختيار مريض
              </Link>
            </div>
            <div className="reportsSimpleItem">
              <span>تقرير الطبيب الفردي</span>
              <Link className="button buttonSecondary" to="/reports/doctors">
                اختيار طبيب
              </Link>
            </div>
            <div className="reportsSimpleItem">
              <span>ملخص عيادة للطباعة</span>
              <Link className="button buttonSecondary" to="/reports/clinics">
                اختيار عيادة
              </Link>
            </div>
          </div>
          <div className="reportsFutureHint">
            <strong>جاهزية التطوير القادم</strong>
            <div className="reportsFutureList">
              <span>تقارير مالية وإيرادات الخدمة</span>
              <span>إنتاجية الاستقبال وسرعة الإنجاز</span>
              <span>الالتزام بالدوام للطبيب والعيادة</span>
              <span>فعالية المتابعة والاحتفاظ بالمرضى</span>
            </div>
          </div>
        </article>
      </section>

      <section className="panelCard noPrint">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">اختصارات الطباعة السريعة</div>
            <div className="panelSub">مسارات جاهزة لمعاينة قوالب التقارير المطبوعة بسرعة أثناء المراجعة.</div>
          </div>
        </div>
        <div className="reportsSimpleList">
          <div className="reportsSimpleItem">
            <span>معاينة تقرير مريض مطبوع</span>
            <Link className="button buttonSecondary" to="/reports/patients/preview/print">
              فتح المعاينة
            </Link>
          </div>
          <div className="reportsSimpleItem">
            <span>معاينة تقرير طبيب مطبوع</span>
            <Link className="button buttonSecondary" to="/reports/doctors/preview/print">
              فتح المعاينة
            </Link>
          </div>
          <div className="reportsSimpleItem">
            <span>معاينة ملخص عيادة مطبوع</span>
            <Link className="button buttonSecondary" to="/reports/clinics/preview/print">
              فتح المعاينة
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
