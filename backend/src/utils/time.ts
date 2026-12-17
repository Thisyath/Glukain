/**
 * Waktu disimpan UTC, ditampilkan sesuai zona waktu pasien.
 */

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function addMinutes(date: Date, minutes: number): Date {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() + minutes);
  return d;
}

export function isExpired(date: Date): boolean {
  return date.getTime() < Date.now();
}
