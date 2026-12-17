// The tamer code (Owner 2026-12-16: "全部都用數字"): nine digits, never starting
// with 0. The stored and transmitted value is the plain digits; people read and
// say it in three groups ("482 916 035"). The server keeps it unique
// (supabase/migrations/003_numeric_tamer_code.sql uses the same shape).

export const TAMER_CODE_LENGTH = 9;
const CODE = /^[1-9][0-9]{8}$/;
const FIRST = 100_000_000n;
const COUNT = 900_000_000n;

export function isTamerCode(code) { return typeof code === "string" && CODE.test(code); }

/** Whatever a player typed or pasted (spaces, dashes, full-width digits) as nine digits, or null. */
export function normalizeTamerCode(input) {
  const digits = String(input ?? "").normalize("NFKC").replace(/[\s\-‐-―−.]/g, "");
  return isTamerCode(digits) ? digits : null;
}

/** "482916035" → "482 916 035"; anything else is returned unchanged. */
export function formatTamerCode(code) {
  return isTamerCode(code) ? `${code.slice(0, 3)} ${code.slice(3, 6)} ${code.slice(6)}` : code ?? null;
}

/** Two 32-bit words onto the nine-digit range. */
export function tamerCodeFromWords(high, low) {
  return String(FIRST + ((BigInt(high >>> 0) << 32n) | BigInt(low >>> 0)) % COUNT);
}
