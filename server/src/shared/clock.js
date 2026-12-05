// The deadline is a calendar date in Vietnam time (Asia/Ho_Chi_Minh), PA3 §4.5.
const vietnamDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Vietnam as 'YYYY-MM-DD'. 'YYYY-MM-DD' strings compare correctly as strings. */
export function todayInVietnam(now = new Date()) {
  return vietnamDate.format(now);
}

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
