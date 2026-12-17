export const WORK_START = "09:00";
export const WORK_END = "18:00";
export const MIN_DURATION = 30;
export const MAX_DURATION = 120;
export const OFFICE_TIME_ZONE = "Asia/Tbilisi";
export const TITLE_MAX_LENGTH = 80;

const MINUTES_PER_HOUR = 60;
export const EARLIEST_DATE = "0001-01-01";
export const LATEST_DATE = "9999-12-31";
const UTC_MIDNIGHT = "T00:00:00Z";
const EARLIEST_TIMESTAMP = Date.parse(`${EARLIEST_DATE}${UTC_MIDNIGHT}`);
const LATEST_TIMESTAMP = Date.parse(`${LATEST_DATE}${UTC_MIDNIGHT}`);

export interface Booking {
  id: string;
  date: string;
  start: string;
  end: string;
  title?: string;
}

export type BookingInput = Omit<Booking, "id">;

const officeClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: OFFICE_TIME_ZONE,
  calendar: "iso8601",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function getOfficeNow(now = new Date()) {
  const parts = new Map(officeClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const year = parts.get("year");
  const month = parts.get("month");
  const day = parts.get("day");
  const hour = parts.get("hour");
  const minute = parts.get("minute");

  if (!year || !month || !day || !hour || !minute) {
    throw new Error("Не удалось определить местное время переговорной.");
  }

  return { date: `${year.padStart(4, "0")}-${month}-${day}`, time: `${hour}:${minute}` };
}

export function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date}${UTC_MIDNIGHT}`);
  const timestamp = shifted.setUTCDate(shifted.getUTCDate() + days);
  const bounded = Math.max(EARLIEST_TIMESTAMP, Math.min(timestamp, LATEST_TIMESTAMP));
  return new Date(bounded).toISOString().slice(0, EARLIEST_DATE.length);
}

export function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * MINUTES_PER_HOUR + Number(time.slice(3));
}

export function getOfficeBookingTime(now = new Date()) {
  const clock = getOfficeNow(now);
  const minuteHasStarted = now.getUTCSeconds() !== 0 || now.getUTCMilliseconds() !== 0;

  return { ...clock, earliestStartMinute: toMinutes(clock.time) + Number(minuteHasStarted) };
}

export function findOverlap(
  bookings: readonly Booking[],
  input: BookingInput,
  excludeId?: string,
): Booking | undefined {
  return bookings.find((booking) =>
    booking.id !== excludeId &&
    booking.date === input.date &&
    booking.start < input.end &&
    input.start < booking.end,
  );
}

export function validateBookableTime(input: BookingInput, now?: Date): string | undefined {
  const current = getOfficeBookingTime(now);

  if (input.date < current.date) {
    return "На прошедшую дату забронировать переговорную нельзя.";
  }
  if (input.date === current.date && toMinutes(input.start) < current.earliestStartMinute) {
    return "Это время уже прошло. Выберите более позднее начало.";
  }
}
