import { NavLink } from "react-router-dom";

const reportLinks = [
  { to: "/reports", label: "نظرة عامة", end: true },
  { to: "/reports/appointments", label: "تقارير المواعيد" },
  { to: "/reports/appointments/no-show", label: "عدم الحضور" },
  { to: "/reports/visits", label: "تقارير الزيارات" },
  { to: "/reports/visits/follow-up", label: "المتابعات" },
  { to: "/reports/patients", label: "تقارير المرضى" },
  { to: "/reports/doctors", label: "تقارير الأطباء" },
  { to: "/reports/clinics", label: "تقارير العيادات" },
  { to: "/reports/performance", label: "الأداء التشغيلي" },
  { to: "/reports/reception/daily", label: "الاستقبال اليومي" },
];

export default function ReportsAreaNav() {
  return (
    <nav className="reportsAreaNav noPrint" aria-label="أقسام التقارير">
      {reportLinks.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => (isActive ? "reportsAreaLink reportsAreaLinkActive" : "reportsAreaLink")}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
