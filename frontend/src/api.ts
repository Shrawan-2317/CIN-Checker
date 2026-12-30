export type Result = {
  input: string;
  normalised: string;
  valid: boolean;
  status: "decoded" | "unknown_code" | "invalid" | string;
  duplicate: boolean;
  entity_type: string | null;
  errors: string[];
  warnings: string[];
  details: Record<string, string | number | null>;
};

export type Bulk = {
  total: number;
  valid: number;
  invalid: number;
  companies: number;
  llps: number;
  results: Result[];
};

const BASE = import.meta.env.VITE_API_BASE_URL;

export async function checkHealth(): Promise<{ status: string; version: string }> {
  if (!BASE) throw new Error("VITE_API_BASE_URL is not set.");
  const res = await fetch(`${BASE.replace(/\/$/, "")}/api/health`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("API unavailable");
  return res.json();
}

export async function validate(identifiers: string[]): Promise<Bulk> {
  if (!BASE) throw new Error("VITE_API_BASE_URL is not set.");
  let res: Response;
  try {
    res = await fetch(`${BASE.replace(/\/$/, "")}/api/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifiers }),
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw new Error("Could not reach the server. It may be waking up; try again in a minute.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status}). Try again.`);
  if (!Array.isArray(data?.results)) throw new Error("Unexpected server response. Try again.");
  return data;
}
