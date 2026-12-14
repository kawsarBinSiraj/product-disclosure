const TZ = "Asia/Dhaka";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TZ,
});

const timeFmt = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: TZ,
});

/** "12 Dec 2026" (Bangladesh time, identical on server and client). */
export function formatDate(iso: string) {
  return dateFmt.format(new Date(iso));
}

/** "6:30 AM" (Bangladesh time). */
export function formatTime(iso: string) {
  return timeFmt.format(new Date(iso));
}

/** "12 Dec 2026, 6:30 AM" */
export function formatDateTime(iso: string) {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}
