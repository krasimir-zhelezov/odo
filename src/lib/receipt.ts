/**
 * Bulgarian fiscal receipts (Ordinance N-18) carry a QR code with five fields separated by "*":
 *   fiscal memory number * receipt number * date * time * total
 *   e.g. 50163508*0006383*2026-12-15*14:23:12*85.50
 * It has no litres or price per litre, only the date and the amount paid.
 */
export interface Receipt {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  total: number;
  receiptNo?: string;
  fiscalNo?: string;
}

const pad = (n: string) => n.padStart(2, '0');

function parseDate(s: string): string | undefined {
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return valid(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
  if (m) return valid(m[3], m[2], m[1]);
  return undefined;
}

function valid(y: string, mo: string, d: string) {
  const iso = `${y}-${pad(mo)}-${pad(d)}`;
  const dt = new Date(`${iso}T00:00:00Z`);
  return !isNaN(dt.getTime()) && dt.toISOString().startsWith(iso) ? iso : undefined;
}

/** Read a scanned QR code; undefined if it isn't a fiscal receipt. */
export function parseReceiptQr(raw: string): Receipt | undefined {
  const parts = raw.trim().split('*').map((p) => p.trim());
  if (parts.length < 5) return undefined;
  const [fiscalNo, receiptNo, dateRaw, time, amount] = parts;
  const date = parseDate(dateRaw);
  if (!date || !/^\d{1,2}:\d{2}(:\d{2})?$/.test(time)) return undefined;
  const total = Number(amount.replace(',', '.'));
  if (!Number.isFinite(total) || total <= 0) return undefined;
  return { date, total, receiptNo: receiptNo || undefined, fiscalNo: fiscalNo || undefined };
}
