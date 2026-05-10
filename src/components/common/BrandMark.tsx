type BrandMarkProps = {
  size?: "sm" | "md" | "lg";
  className?: string;
};

export default function BrandMark({ size = "md", className = "" }: BrandMarkProps) {
  return (
    <div className={`brandMark brandMark${size.toUpperCase()} ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 64 64" role="img">
        <circle cx="32" cy="32" r="22" className="brandOrbit" />
        <path className="brandPulse" d="M10 32h10l4-8 7 18 6-12h17" />
        <path className="brandCross" d="M32 19v8m-4-4h8" />
      </svg>
    </div>
  );
}

