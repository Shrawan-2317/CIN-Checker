import { useState } from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import type { Result } from "../api";

type Segment = {
  id: string;
  label: string;
  range: string;
  value: string;
  decoded: string;
  sublabel?: string;
  colorClass: string;
  ringClass: string;
  dotColor: string;
};

export function CinAnatomy({ result }: { result: Result }) {
  const [active, setActive] = useState<string | null>(null);

  if (result.entity_type === "Company" && result.normalised.length === 21) {
    const v = result.normalised;
    const d = result.details;
    const segments: Segment[] = [
      {
        id: "listing",
        label: "Listing Status",
        range: "Pos 1",
        value: v.slice(0, 1),
        decoded: String(d.listing_status ?? "—"),
        sublabel: v[0] === "L" ? "Stock exchange listed" : "Not publicly listed",
        colorClass: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-indigo-500/30",
        ringClass: "ring-2 ring-indigo-500/55 border-indigo-500/70",
        dotColor: "bg-indigo-500",
      },
      {
        id: "industry",
        label: "Industry Code",
        range: "Pos 2–6",
        value: v.slice(1, 6),
        decoded: String(d.industry_code ?? v.slice(1, 6)),
        sublabel: "NIC code (not looked up)",
        colorClass: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
        ringClass: "ring-2 ring-sky-500/55 border-sky-500/70",
        dotColor: "bg-sky-500",
      },
      {
        id: "state",
        label: "State / UT",
        range: "Pos 7–8",
        value: v.slice(6, 8),
        decoded: d.state ? String(d.state) : "Unknown code",
        sublabel: d.state ? `Code: ${d.state_code}` : `${d.state_code} not in list`,
        colorClass: d.state
          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
          : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35",
        ringClass: d.state
          ? "ring-2 ring-emerald-500/55 border-emerald-500/70"
          : "ring-2 ring-amber-500/55 border-amber-500/70",
        dotColor: d.state ? "bg-emerald-500" : "bg-amber-500",
      },
      {
        id: "year",
        label: "Incorporation Year",
        range: "Pos 9–12",
        value: v.slice(8, 12),
        decoded: String(d.incorporation_year ?? v.slice(8, 12)),
        sublabel: "Sanity check: 1850–present",
        colorClass: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
        ringClass: "ring-2 ring-amber-500/55 border-amber-500/70",
        dotColor: "bg-amber-500",
      },
      {
        id: "type",
        label: "Classification",
        range: "Pos 13–15",
        value: v.slice(12, 15),
        decoded: d.classification ? String(d.classification) : "Unknown code",
        sublabel: d.classification
          ? `Code: ${d.classification_code}`
          : `${d.classification_code} not in list`,
        colorClass: d.classification
          ? "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/30"
          : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35",
        ringClass: d.classification
          ? "ring-2 ring-violet-500/55 border-violet-500/70"
          : "ring-2 ring-amber-500/55 border-amber-500/70",
        dotColor: d.classification ? "bg-violet-500" : "bg-amber-500",
      },
      {
        id: "reg",
        label: "Registration No.",
        range: "Pos 16–21",
        value: v.slice(15, 21),
        decoded: String(d.registration_number ?? v.slice(15, 21)),
        sublabel: "6-digit sequential serial",
        colorClass: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
        ringClass: "ring-2 ring-cyan-500/55 border-cyan-500/70",
        dotColor: "bg-cyan-500",
      },
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Interactive 21-Character CIN Anatomy
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            Original input: <code className="font-mono text-[var(--text-secondary)]">{result.input}</code>
          </span>
        </div>

        {/* Color-coded segmented character bar */}
        <div className="flex flex-wrap gap-1.5">
          {segments.map((seg) => {
            const isActive = active === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onMouseEnter={() => setActive(seg.id)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(seg.id)}
                onBlur={() => setActive(null)}
                className={`group flex flex-col items-center rounded-lg border px-3 py-2 font-mono transition-all duration-200 ${seg.colorClass} ${
                  isActive ? `${seg.ringClass} -translate-y-0.5 shadow-sm` : "hover:-translate-y-0.5"
                }`}
              >
                <span className="text-sm font-semibold tracking-wider sm:text-base">{seg.value}</span>
                <span className="mt-0.5 text-[10px] font-sans font-medium opacity-75">{seg.label}</span>
              </button>
            );
          })}
        </div>

        {/* Highlightable decoded grid */}
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {segments.map((seg) => {
            const isActive = active === seg.id;
            return (
              <div
                key={seg.id}
                onMouseEnter={() => setActive(seg.id)}
                onMouseLeave={() => setActive(null)}
                className={`rounded-lg border p-3 transition-all duration-200 ${
                  isActive
                    ? `bg-[var(--bg-surface)] ${seg.ringClass} -translate-y-0.5`
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70"
                }`}
              >
                <dt className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${seg.dotColor}`} />
                    {seg.label}
                  </span>
                  <span className="font-mono text-[10px] opacity-75">{seg.range}</span>
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[var(--text-main)]">{seg.decoded}</dd>
                {seg.sublabel && (
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{seg.sublabel}</p>
                )}
              </div>
            );
          })}
        </dl>

        {result.warnings.length > 0 && (
          <div
            className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-border)",
              color: "var(--status-warn)",
            }}
          >
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{result.warnings.join(" ")}</span>
          </div>
        )}
      </div>
    );
  }

  if (result.entity_type === "LLP") {
    const [prefix = "", digits = ""] = result.normalised.split("-");
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            LLPIN Structure Breakdown
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            Original input: <code className="font-mono text-[var(--text-secondary)]">{result.input}</code>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-col items-center rounded-lg border border-indigo-500/30 bg-indigo-500/12 px-4 py-2 text-indigo-700 dark:text-indigo-300">
            <span className="font-mono text-base font-semibold tracking-widest">{prefix}</span>
            <span className="mt-0.5 text-[10px] font-medium opacity-80">3 Letters</span>
          </div>
          <span className="font-mono text-lg font-bold text-[var(--text-muted)]">–</span>
          <div className="flex flex-col items-center rounded-lg border border-cyan-500/30 bg-cyan-500/12 px-4 py-2 text-cyan-700 dark:text-cyan-300">
            <span className="font-mono text-base font-semibold tracking-widest">{digits}</span>
            <span className="mt-0.5 text-[10px] font-medium opacity-80">4 Digits</span>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-3 py-2.5 text-xs text-[var(--text-muted)]">
          <Info size={14} className="mt-0.5 flex-shrink-0 text-cyan-500" />
          <span>
            LLPINs follow the <code>AAA-1234</code> pattern and do not encode state, year, or industry
            metadata. The hyphen is optional on input and normalised on output.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span className="font-semibold uppercase tracking-wider">Validation Diagnostics</span>
        <span>
          Original input: <code className="font-mono text-[var(--text-secondary)]">{result.input}</code>
        </span>
      </div>
      <div
        className="flex flex-col gap-1.5 rounded-lg border p-3 text-xs"
        style={{
          backgroundColor: "var(--status-err-bg)",
          borderColor: "var(--status-err-border)",
          color: "var(--status-err)",
        }}
      >
        {result.errors.map((err, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <ShieldAlert size={14} className="mt-0.5 flex-shrink-0" />
            <span>{err}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
