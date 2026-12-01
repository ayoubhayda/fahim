/**
 * Phone numbers are stored in E.164. Moroccan local formats (06…, 07…, 05…) are accepted
 * and normalised to +212; other international numbers must be typed with their country code.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  const hasPlus = raw.startsWith("+");
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (!hasPlus && digits.startsWith("00")) digits = digits.slice(2);
  else if (!hasPlus && digits.length === 10 && digits.startsWith("0")) digits = "212" + digits.slice(1);
  else if (!hasPlus && digits.length === 9 && /^[5-7]/.test(digits)) digits = "212" + digits;
  // +212 0 6… is a common slip
  if (digits.startsWith("2120") && digits.length === 13) digits = "212" + digits.slice(4);
  if (digits.startsWith("212")) {
    return /^212[5-7]\d{8}$/.test(digits) ? `+${digits}` : null;
  }
  if (!hasPlus && !raw.startsWith("00")) return null;
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

/** +212611223344 → 06 11 22 33 44 (Moroccan numbers), otherwise grouped E.164. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+212(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  if (m) return `0${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}`;
  return e164;
}

/** Digits only, for wa.me links. */
export function waDigits(e164: string | null | undefined): string {
  return (e164 ?? "").replace(/\D/g, "");
}
