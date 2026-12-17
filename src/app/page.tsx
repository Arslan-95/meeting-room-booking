import Link from "next/link";
import { Suspense } from "react";
import { dateSchema } from "@/lib/bookings-schema";
import { getOfficeBookingTime, shiftDate } from "@/lib/bookings";
import { DatePicker } from "./_components/date-picker";
import { Icon } from "./_components/icon";
import { Schedule, ScheduleFallback } from "./_components/schedule";
import { dateLabel, dateUrl, weekdayLabel } from "./_components/view-data";

interface HomePageProps {
  searchParams: Promise<{ date?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const parsedDate = dateSchema.safeParse((await searchParams).date);
  const now = getOfficeBookingTime();
  const date = parsedDate.success ? parsedDate.data : now.date;
  const previousDate = shiftDate(date, -1);
  const nextDate = shiftDate(date, 1);

  return (
    <main className="dashboard">
      <div className="page-heading">
        <div>
          <div className="page-kicker"><Icon name="calendar" /> Календарь комнаты</div>
          <h1>Бронирование переговорной</h1>
          <p className="date-heading"><time dateTime={date}>{dateLabel(date)}</time> <span>·</span> <span className="weekday">{weekdayLabel(date)}</span></p>
        </div>
        <div className="date-toolbar">
          <DatePicker date={date} />
          <nav className="day-navigation" aria-label="Навигация по датам">
            {previousDate !== date && (
              <Link className="button button-icon" href={dateUrl(previousDate)} prefetch={false} aria-label="Предыдущий день" scroll={false}>
                <Icon name="left" />
              </Link>
            )}
            <Link className="button today-button" href={dateUrl(now.date)} prefetch={false} scroll={false}>Сегодня</Link>
            {nextDate !== date && (
              <Link className="button button-icon" href={dateUrl(nextDate)} prefetch={false} aria-label="Следующий день" scroll={false}>
                <Icon name="right" />
              </Link>
            )}
          </nav>
        </div>
      </div>
      <Suspense key={date} fallback={<ScheduleFallback />}>
        <Schedule date={date} now={now} />
      </Suspense>
    </main>
  );
}
