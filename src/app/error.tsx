"use client";

import { Icon } from "./_components/icon";

interface ErrorPageProps {
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main className="dashboard">
      <section className="main-panel schedule-fallback">
        <h1>Не удалось открыть расписание</h1>
        <p className="error-message" role="alert"><Icon name="alert" /> Попробуйте загрузить страницу ещё раз.</p>
        <button className="button" type="button" onClick={reset}>Повторить</button>
      </section>
    </main>
  );
}
