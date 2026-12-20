export type LibraryDates = { from: string; to: string };

export function dateRangeError(range: LibraryDates): string | undefined {
  for (const value of [range.from, range.to]) {
    if (!value) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01" || value > "9998-12-31") return "Choose a valid registration date.";
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "Choose a valid registration date.";
  }
  if (range.from && range.to && range.from > range.to) return "Start date must not be after end date.";
  return undefined;
}

export function formatLibraryDate(value: string | null | undefined, includeTime = false): string {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const } : {}),
  }).format(date) + (includeTime ? " WIB" : "");
}

export function libraryOriginLabel(origin: string | undefined): string {
  return origin === "UPLOAD" ? "Uploaded" : origin === "LEGACY_IMPORT" ? "Imported" : "Unknown";
}

export function formatMediaBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
