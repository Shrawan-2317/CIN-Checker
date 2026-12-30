import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileUp,
  Layers,
  Loader2,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { checkHealth, validate, type Bulk, type Result } from "./api";
import { BrandLogo } from "./components/BrandLogo";
import { CinAnatomy } from "./components/CinAnatomy";
import "./index.css";

const EXAMPLE = [
  "L17110MH1973PLC019786",
  "U72200KA2015PTC082341",
  "L17110ZZ1999ABC000123",
  "AAA-1234",
  "aaa1234",
  "INVALID123",
].join("\n");

const MAX_ITEMS = 500;

type FilterKey = "all" | "decoded" | "unknown_code" | "invalid" | "companies" | "llps" | "duplicates";
type ApiState = "checking" | "online" | "offline";

/* Smooth animated number counter (tabular-nums) */
function useCountUp(target: number, duration = 620): number {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return display;
}

function handleSpotlight(e: ReactMouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

function exportCsv(data: Bulk) {
  const keys = [
    "listing_status",
    "state",
    "incorporation_year",
    "classification",
    "industry_code",
    "registration_number",
  ];
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [
    ["input", "normalised", "status", "entity_type", "duplicate", ...keys, "messages"],
    ...data.results.map((r) => [
      r.input,
      r.normalised,
      r.status,
      r.entity_type,
      r.duplicate ? "yes" : "no",
      ...keys.map((k) => r.details[k]),
      [...r.errors, ...r.warnings].join("; "),
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" })
  );
  a.download = "filesure-results.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

function KpiCard({
  label,
  value,
  sub,
  accent,
  icon: Icon,
  delayMs,
}: {
  label: string;
  value: number;
  sub?: string;
  accent: string;
  icon: typeof Layers;
  delayMs: number;
}) {
  const animated = useCountUp(value);
  return (
    <div
      onMouseMove={handleSpotlight}
      style={{ animationDelay: `${delayMs}ms` }}
      className="surface-card spotlight-card animate-fade-up rounded-2xl p-4 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </span>
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg border"
          style={{
            backgroundColor: `${accent}18`,
            borderColor: `${accent}3d`,
            color: accent,
          }}
        >
          <Icon size={14} />
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[var(--text-main)] sm:text-3xl">
          {animated}
        </span>
        {sub && <span className="text-xs font-medium text-[var(--text-muted)]">{sub}</span>}
      </div>
    </div>
  );
}

function StatusBadge({ result }: { result: Result }) {
  if (result.status === "decoded") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
        style={{
          color: "var(--status-ok)",
          backgroundColor: "var(--status-ok-bg)",
          borderColor: "var(--status-ok-border)",
        }}
      >
        <CheckCircle2 size={12} />
        Decoded
      </span>
    );
  }
  if (result.status === "unknown_code") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
        style={{
          color: "var(--status-warn)",
          backgroundColor: "var(--status-warn-bg)",
          borderColor: "var(--status-warn-border)",
        }}
      >
        <AlertTriangle size={12} />
        Unknown code
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
      style={{
        color: "var(--status-err)",
        backgroundColor: "var(--status-err-bg)",
        borderColor: "var(--status-err-border)",
      }}
    >
      <XCircle size={12} />
      Invalid
    </span>
  );
}

function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [apiState, setApiState] = useState<ApiState>("checking");
  const [apiVersion, setApiVersion] = useState<string>("");

  const [text, setText] = useState("");
  const [data, setData] = useState<Bulk | null>(null);
  const [error, setError] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("filesure-theme", dark ? "dark" : "light");
    } catch {
      /* ignore storage errors */
    }
  }, [dark]);

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((res) => {
        if (!active) return;
        setApiState("online");
        setApiVersion(res.version);
      })
      .catch(() => {
        if (!active) return;
        setApiState("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  const lineIds = useMemo(
    () =>
      text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [text]
  );

  const lineCount = lineIds.length;
  const capacityPct = Math.min((lineCount / MAX_ITEMS) * 100, 100);
  const overLimit = lineCount > MAX_ITEMS;

  async function runValidation() {
    setError("");
    setOpenIdx(null);
    if (!lineIds.length) {
      setError("Paste at least one CIN or LLPIN to validate.");
      setShakeKey((k) => k + 1);
      return;
    }
    if (lineIds.length > MAX_ITEMS) {
      setError(`Check up to ${MAX_ITEMS} identifiers at a time; you entered ${lineIds.length}.`);
      setShakeKey((k) => k + 1);
      return;
    }
    setBusy(true);
    setData(null);
    try {
      const res = await validate(lineIds);
      setData(res);
      setFilter("all");
      setSearch("");
      setApiState("online");
      showToast(`Validated ${res.total} identifier${res.total === 1 ? "" : "s"}`);
    } catch (e) {
      setError((e as Error).message);
      setShakeKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  function importFile(file: File) {
    if (file.size > 256 * 1024) {
      setError("File is too large. Upload a text or CSV file under 256 KB.");
      setShakeKey((k) => k + 1);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const parsed = raw
        .split(/[\r\n,;]+/)
        .map((s) => s.replace(/^["']|["']$/g, "").trim())
        .filter(Boolean);
      if (!parsed.length) {
        setError("No identifiers found in the uploaded file.");
        setShakeKey((k) => k + 1);
        return;
      }
      setError("");
      setText(parsed.join("\n"));
      showToast(`Imported ${parsed.length} line${parsed.length === 1 ? "" : "s"} from ${file.name}`);
    };
    reader.readAsText(file);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) importFile(file);
  }

  async function copyValue(val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(val);
      showToast(`Copied ${val}`);
      window.setTimeout(() => setCopiedId((prev) => (prev === val ? null : prev)), 1600);
    } catch {
      showToast("Clipboard permission denied");
    }
  }

  const stats = useMemo(() => {
    if (!data) return null;
    const decoded = data.results.filter((r) => r.status === "decoded").length;
    const unknown = data.results.filter((r) => r.status === "unknown_code").length;
    const duplicates = data.results.filter((r) => r.duplicate).length;
    return { decoded, unknown, duplicates };
  }, [data]);

  const filteredResults = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.results
      .map((r, originalIndex) => ({ r, originalIndex }))
      .filter(({ r }) => {
        if (filter === "decoded" && r.status !== "decoded") return false;
        if (filter === "unknown_code" && r.status !== "unknown_code") return false;
        if (filter === "invalid" && r.status !== "invalid") return false;
        if (filter === "companies" && r.entity_type !== "Company") return false;
        if (filter === "llps" && r.entity_type !== "LLP") return false;
        if (filter === "duplicates" && !r.duplicate) return false;
        if (!q) return true;
        const haystack = [
          r.input,
          r.normalised,
          r.entity_type,
          r.status,
          ...Object.values(r.details),
          ...r.errors,
          ...r.warnings,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [data, filter, search]);

  const filterOptions: { key: FilterKey; label: string; count: number }[] = data && stats
    ? [
        { key: "all", label: "All", count: data.total },
        { key: "decoded", label: "Decoded", count: stats.decoded },
        { key: "unknown_code", label: "Unknown", count: stats.unknown },
        { key: "invalid", label: "Invalid", count: data.invalid },
        { key: "companies", label: "Companies", count: data.companies },
        { key: "llps", label: "LLPs", count: data.llps },
        { key: "duplicates", label: "Duplicates", count: stats.duplicates },
      ]
    : [];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* Ambient Color-Graded Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="aurora-orb aurora-orb-1" />
        <div className="aurora-orb aurora-orb-2" />
        <div className="aurora-orb aurora-orb-3" />
        <div className="ambient-grid absolute inset-0" />
      </div>

      {/* Frosted Glass Sticky Navbar */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] backdrop-blur-xl transition-colors duration-300"
        style={{ backgroundColor: "var(--bg-glass)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <BrandLogo size={36} subtitle="Structural Validator & Decoder" />

          <div className="flex items-center gap-2.5">
            {/* Live API status pill */}
            <div
              className="hidden items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] sm:inline-flex"
              title="Backend health check (/api/health)"
            >
              <span className="relative flex h-2 w-2">
                {apiState === "online" && (
                  <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    apiState === "online"
                      ? "bg-emerald-500"
                      : apiState === "checking"
                      ? "bg-amber-400"
                      : "bg-rose-500"
                  }`}
                />
              </span>
              <span>
                {apiState === "online"
                  ? `API v${apiVersion || "1.0"} Ready`
                  : apiState === "checking"
                  ? "Connecting…"
                  : "API Offline"}
              </span>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:text-[var(--text-main)]"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {/* Hero Section */}
        <section className="animate-fade-up mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] shadow-sm backdrop-blur">
            <Sparkles size={13} className="text-cyan-500" />
            <span>Instant Structural Intelligence · Up to 500 IDs</span>
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-5xl">
            Validate &amp; decode{" "}
            <span className="gradient-headline">CINs &amp; LLPINs</span> in seconds
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            Paste identifiers line-by-line or drop a CSV/TXT file to verify structure, detect
            duplicates, inspect every encoded CIN segment, and export sanitised reports.
          </p>

          {/* Compact capability chips */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            {[
              "21-Char CIN Anatomy",
              "LLPIN Canonicaliser",
              "Duplicate Detection",
              "Formula-Safe CSV",
            ].map((chip) => (
              <span
                key={chip}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 px-2.5 py-1"
              >
                {chip}
              </span>
            ))}
          </div>
        </section>

        {/* Input Validation Console */}
        <section
          className="animate-fade-up"
          style={{ animationDelay: "80ms" }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <div className={`console-shell ${dragOver ? "is-dragover" : ""}`}>
            <div
              onMouseMove={handleSpotlight}
              className="spotlight-card rounded-[calc(1rem-1px)] bg-[var(--bg-surface)] p-4 sm:p-6"
            >
              {/* Console header */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-2 w-2 rounded-full bg-indigo-500" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Batch Input Console
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`font-mono font-medium tabular-nums ${
                      overLimit ? "text-rose-500" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {lineCount} / {MAX_ITEMS}
                  </span>
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        overLimit
                          ? "bg-rose-500"
                          : capacityPct > 80
                          ? "bg-amber-500"
                          : "bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400"
                      }`}
                      style={{ width: `${capacityPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Textarea with scanning overlay */}
              <div className="relative">
                <textarea
                  aria-label="Identifiers, one per line"
                  rows={7}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy) {
                      e.preventDefault();
                      runValidation();
                    }
                  }}
                  placeholder={
                    "L17110MH1973PLC019786\nU72200KA2015PTC082341\nAAA-1234\n\nTip: Drop a .txt or .csv file here, or press Ctrl+Enter to validate."
                  }
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 font-mono text-sm leading-relaxed text-[var(--text-main)] placeholder:text-[var(--text-muted)]/60 transition-colors focus:border-blue-500/60 focus:outline-none"
                />
                {busy && <div className="scan-overlay" aria-hidden="true" />}
                {dragOver && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-cyan-400 bg-cyan-500/10 backdrop-blur-[2px]">
                    <FileUp size={28} className="text-cyan-400" />
                    <p className="mt-2 text-sm font-semibold text-cyan-500 dark:text-cyan-300">
                      Drop your .txt or .csv file to import
                    </p>
                  </div>
                )}
              </div>

              {/* Action bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={runValidation}
                    className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Validating…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        <span>Validate</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setText(EXAMPLE);
                      setError("");
                      showToast("Loaded 6 sample identifiers");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-all hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:text-[var(--text-main)] disabled:opacity-50"
                  >
                    <Layers size={14} />
                    <span>Use example data</span>
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) importFile(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-all hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:text-[var(--text-main)] disabled:opacity-50"
                  >
                    <FileUp size={14} />
                    <span>Import file</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || (!text && !data && !error)}
                    onClick={() => {
                      setText("");
                      setData(null);
                      setError("");
                      setOpenIdx(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-transparent px-3.5 py-2.5 text-sm font-medium text-[var(--text-muted)] transition-all hover:border-rose-500/35 hover:bg-rose-500/8 hover:text-rose-500 disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                    <span>Clear</span>
                  </button>
                </div>

                <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] md:inline-flex">
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px]">
                    Ctrl
                  </kbd>
                  <span>+</span>
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px]">
                    Enter
                  </kbd>
                  <span>to run</span>
                </span>
              </div>

              {/* Error alert with shake feedback */}
              {error && (
                <div
                  key={shakeKey}
                  role="alert"
                  className="animate-shake mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium"
                  style={{
                    backgroundColor: "var(--status-err-bg)",
                    borderColor: "var(--status-err-border)",
                    color: "var(--status-err)",
                  }}
                >
                  <XCircle size={16} className="flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Results Dashboard */}
        {data && stats && (
          <section className="space-y-5">
            {/* Animated KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <KpiCard label="Total" value={data.total} accent="#6366F1" icon={Layers} delayMs={0} />
              <KpiCard
                label="Valid"
                value={data.valid}
                sub={`${Math.round((data.valid / Math.max(data.total, 1)) * 100)}%`}
                accent="#10B981"
                icon={CheckCircle2}
                delayMs={55}
              />
              <KpiCard
                label="Invalid"
                value={data.invalid}
                sub={stats.unknown > 0 ? `${stats.unknown} warn` : undefined}
                accent="#F43F5E"
                icon={XCircle}
                delayMs={110}
              />
              <KpiCard
                label="Companies"
                value={data.companies}
                accent="#3B82F6"
                icon={Building2}
                delayMs={165}
              />
              <KpiCard
                label="LLPs"
                value={data.llps}
                accent="#06B6D4"
                icon={Users}
                delayMs={220}
              />
            </div>

            {/* Stacked Composition Bar */}
            <div
              className="surface-card animate-fade-up rounded-2xl p-4"
              style={{ animationDelay: "180ms" }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Validation Breakdown
                </span>
                <div className="flex flex-wrap items-center gap-4 text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Decoded ({stats.decoded})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Unknown code ({stats.unknown})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Invalid ({data.invalid})
                  </span>
                </div>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                {stats.decoded > 0 && (
                  <div
                    className="animate-bar-grow h-full bg-gradient-to-r from-emerald-500 to-teal-400"
                    style={{ width: `${(stats.decoded / data.total) * 100}%` }}
                    title={`Decoded: ${stats.decoded}`}
                  />
                )}
                {stats.unknown > 0 && (
                  <div
                    className="animate-bar-grow h-full bg-gradient-to-r from-amber-500 to-yellow-400"
                    style={{
                      width: `${(stats.unknown / data.total) * 100}%`,
                      animationDelay: "120ms",
                    }}
                    title={`Unknown code: ${stats.unknown}`}
                  />
                )}
                {data.invalid > 0 && (
                  <div
                    className="animate-bar-grow h-full bg-gradient-to-r from-rose-500 to-pink-500"
                    style={{
                      width: `${(data.invalid / data.total) * 100}%`,
                      animationDelay: "220ms",
                    }}
                    title={`Invalid: ${data.invalid}`}
                  />
                )}
              </div>
            </div>

            {/* Filter, Search & Export Toolbar */}
            <div
              className="surface-card animate-fade-up rounded-2xl p-3 sm:p-4"
              style={{ animationDelay: "220ms" }}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {filterOptions.map((opt) => {
                    const active = filter === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setFilter(opt.key);
                          setOpenIdx(null);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                          active
                            ? "border-blue-500/50 bg-blue-600 text-white shadow-sm shadow-blue-500/30"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search
                      size={14}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter ID, state, type…"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]/70 focus:border-blue-500/60 focus:outline-none sm:w-52"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      exportCsv(data);
                      showToast("Exported filesure-results.csv");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-all hover:-translate-y-0.5 hover:border-cyan-500/40 hover:text-cyan-500"
                  >
                    <Download size={14} />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Results Data Table */}
            <div
              className="surface-card animate-fade-up overflow-hidden rounded-2xl"
              style={{ animationDelay: "260ms" }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-4 py-3">Identifier</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Summary / Notes</th>
                      <th className="px-4 py-3 text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResults.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-sm text-[var(--text-muted)]"
                        >
                          No results match your current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredResults.map(({ r, originalIndex }, idx) => {
                        const isOpen = openIdx === originalIndex;
                        const summary =
                          r.entity_type === "Company"
                            ? [
                                r.details.listing_status,
                                r.details.state ?? r.details.state_code,
                                r.details.incorporation_year,
                                r.details.classification_code,
                              ]
                                .filter(Boolean)
                                .join(" · ")
                            : "";
                        const notes = [...r.errors, ...r.warnings].join(" ");
                        return (
                          <Fragment key={`${r.normalised}-${originalIndex}`}>
                            <tr
                              style={{ animationDelay: `${Math.min(idx * 32, 320)}ms` }}
                              onClick={() => setOpenIdx(isOpen ? null : originalIndex)}
                              className={`animate-row-in cursor-pointer border-t border-[var(--border-subtle)] transition-colors duration-150 ${
                                isOpen
                                  ? "bg-[var(--bg-elevated)]/70"
                                  : "hover:bg-[var(--bg-surface-soft)]"
                              }`}
                            >
                              <td className="px-4 py-3.5 font-mono text-[13px] font-medium text-[var(--text-main)]">
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  className="inline-flex items-center gap-2 text-left"
                                >
                                  <ChevronDown
                                    size={15}
                                    className={`text-[var(--text-muted)] transition-transform duration-200 ${
                                      isOpen ? "rotate-180 text-blue-500" : "-rotate-90"
                                    }`}
                                  />
                                  <span className="tracking-wide">{r.normalised}</span>
                                  {r.duplicate && (
                                    <span
                                      className="rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold"
                                      style={{
                                        color: "var(--status-dup)",
                                        backgroundColor: "var(--status-dup-bg)",
                                        borderColor: "var(--status-dup-border)",
                                      }}
                                    >
                                      Duplicate
                                    </span>
                                  )}
                                </button>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <StatusBadge result={r} />
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                                {r.entity_type ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    {r.entity_type === "Company" ? (
                                      <Building2 size={13} className="text-blue-500" />
                                    ) : (
                                      <Users size={13} className="text-cyan-500" />
                                    )}
                                    {r.entity_type}
                                  </span>
                                ) : (
                                  <span className="text-[var(--text-muted)]">–</span>
                                )}
                              </td>
                              <td className="max-w-md px-4 py-3.5 text-xs text-[var(--text-muted)]">
                                {notes ? (
                                  <span
                                    style={{
                                      color:
                                        r.status === "invalid"
                                          ? "var(--status-err)"
                                          : "var(--status-warn)",
                                    }}
                                  >
                                    {notes}
                                  </span>
                                ) : summary ? (
                                  <span>{summary}</span>
                                ) : (
                                  <span>Valid LLP format</span>
                                )}
                              </td>
                              <td
                                className="px-4 py-3.5 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => copyValue(r.normalised)}
                                  aria-label={`Copy ${r.normalised}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-all hover:border-blue-500/40 hover:text-blue-500"
                                >
                                  {copiedId === r.normalised ? (
                                    <Check size={14} className="text-emerald-500" />
                                  ) : (
                                    <Copy size={13} />
                                  )}
                                </button>
                              </td>
                            </tr>

                            {/* Smooth Accordion Expand Row */}
                            <tr className="bg-[var(--bg-elevated)]/45">
                              <td colSpan={5} className="p-0">
                                <div className="accordion-content" data-open={isOpen}>
                                  <div className="accordion-inner">
                                    <div className="border-t border-[var(--border-subtle)] px-5 py-4 sm:px-6">
                                      <CinAnatomy result={r} />
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Format Reference Strip */}
        <section
          className="surface-card animate-fade-up grid gap-4 rounded-2xl p-5 md:grid-cols-2"
          style={{ animationDelay: "140ms" }}
        >
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              CIN Format · 21 Characters
            </h2>
            <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-xs">
              {[
                { code: "L", label: "Listing", cls: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-indigo-500/25" },
                { code: "17110", label: "Industry", cls: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25" },
                { code: "MH", label: "State", cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25" },
                { code: "1973", label: "Year", cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25" },
                { code: "PLC", label: "Type", cls: "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25" },
                { code: "019786", label: "Reg No.", cls: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/25" },
              ].map((s) => (
                <div key={s.label} className={`rounded-lg border px-2.5 py-1.5 text-center ${s.cls}`}>
                  <div className="font-semibold">{s.code}</div>
                  <div className="font-sans text-[10px] opacity-75">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              LLPIN Format · 7 Characters
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/12 px-3 py-1.5 text-center text-indigo-600 dark:text-indigo-300">
                <div className="font-semibold">AAA</div>
                <div className="font-sans text-[10px] opacity-75">3 Letters</div>
              </div>
              <span className="font-bold text-[var(--text-muted)]">–</span>
              <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/12 px-3 py-1.5 text-center text-cyan-700 dark:text-cyan-300">
                <div className="font-semibold">1234</div>
                <div className="font-sans text-[10px] opacity-75">4 Digits</div>
              </div>
              <span className="ml-2 text-xs text-[var(--text-muted)]">
                Hyphen optional on input
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:px-6">
          <BrandLogo size={28} />
          <p className="text-center sm:text-right">
            Checks structure only. Does not confirm whether an entity exists or is active — verify
            officially on the MCA portal.
          </p>
        </div>
      </footer>

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          className="animate-toast fixed bottom-5 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] shadow-xl backdrop-blur"
        >
          <CheckCircle2 size={14} className="text-emerald-500" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
