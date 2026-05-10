import { BRANDING } from "../../config/branding";

const currentYear = new Date().getFullYear();

export default function AppFooter() {
  const environmentLabel = String(import.meta.env.VITE_APP_ENV_LABEL ?? BRANDING.defaultEnvironmentAr).trim() || BRANDING.defaultEnvironmentAr;

  return (
    <footer className="appFooter noPrint" aria-label="تذييل التطبيق">
      <div className="appFooterInner">
        <div className="appFooterBrand">
          <strong>{BRANDING.productNameAr}</strong>
          <span>{BRANDING.subtitleAr}</span>
        </div>

        <div className="appFooterMeta">
          <span className="footerBadge">{environmentLabel}</span>
          <span>{BRANDING.version}</span>
          <span>{`© ${currentYear} جميع الحقوق محفوظة`}</span>
        </div>
      </div>
    </footer>
  );
}

