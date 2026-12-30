import { useId } from "react";

type BrandLogoProps = {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
};

export function BrandLogo({ size = 38, showWordmark = true, subtitle }: BrandLogoProps) {
  const rawId = useId().replace(/:/g, "");
  const bgId = `fs-bg-${rawId}`;
  const sheenId = `fs-sheen-${rawId}`;
  const checkId = `fs-check-${rawId}`;

  return (
    <div className="group inline-flex items-center gap-3 select-none">
      <div className="relative flex-shrink-0">
        <div
          aria-hidden="true"
          className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-indigo-500/35 via-blue-500/25 to-cyan-400/35 opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100"
        />
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          className="brand-logo-mark relative block"
          role="img"
          aria-label="FileSure logo"
        >
          <defs>
            <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="52%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id={sheenId} x1="0" y1="0" x2="64" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={checkId} x1="21" y1="22" x2="46" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#A5F3FC" />
            </linearGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
          <rect x="3" y="3" width="58" height="58" rx="15" stroke={`url(#${sheenId})`} strokeWidth="1.5" />

          {/* Geometric verification shield */}
          <path
            d="M32 12.5L47.5 19.2V31.4C47.5 41.2 40.9 48.9 32 52C23.1 48.9 16.5 41.2 16.5 31.4V19.2L32 12.5Z"
            fill="#0B1220"
            fillOpacity="0.28"
            stroke="#FFFFFF"
            strokeOpacity="0.78"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner prism facet */}
          <path
            d="M32 15.8L44.2 21.1V31.2C44.2 38.8 39.2 45.2 32 48.1V15.8Z"
            fill="#FFFFFF"
            fillOpacity="0.09"
          />
          {/* Precision checkmark */}
          <path
            d="M24.2 31.8L29.4 37.2L40.4 25.6"
            stroke={`url(#${checkId})`}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Luminous verification node */}
          <circle cx="46.5" cy="17.5" r="3.4" fill="#67E8F9" />
          <circle cx="46.5" cy="17.5" r="1.4" fill="#FFFFFF" />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className="text-lg font-extrabold tracking-tight text-[var(--text-main)]">
              File<span className="gradient-headline">Sure</span>
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              CIN
            </span>
          </div>
          {subtitle && (
            <span className="mt-1 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
