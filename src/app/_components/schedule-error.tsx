"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";

export function RefreshSchedule() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function retry() {
    startTransition(() => router.refresh());
  }

  return (
    <button className="button refresh-button" type="button" disabled={isPending} aria-busy={isPending} aria-label="Обновить расписание" onClick={retry}>
      {isPending ? "Обновляем…" : "Обновить"}
    </button>
  );
}

export function ScheduleError() {
  return (
    <section className="main-panel schedule-fallback">
      <h2>Расписание дня</h2>
      <p className="error-message" role="alert"><Icon name="alert" /> Не удалось загрузить бронирования.</p>
      <RefreshSchedule />
    </section>
  );
}
