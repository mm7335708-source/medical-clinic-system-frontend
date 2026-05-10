import { NavLink } from "react-router-dom";

const areaLinks = [
  { to: "/dashboard", label: "نظرة عامة", end: true },
  { to: "/dashboard/today", label: "اليوم" },
  { to: "/dashboard/appointments", label: "المواعيد" },
  { to: "/dashboard/visits", label: "الزيارات" },
  { to: "/dashboard/doctors", label: "الأطباء" },
  { to: "/dashboard/clinics", label: "العيادة" },
  { to: "/dashboard/performance", label: "الأداء" },
];

export default function DashboardAreaNav() {
  return (
    <nav className="dashboardAreaNav" aria-label="أقسام لوحة التشغيل">
      {areaLinks.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => (isActive ? "dashboardAreaLink dashboardAreaLinkActive" : "dashboardAreaLink")}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
