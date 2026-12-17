import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Icon } from "./_components/icon";
import "./globals.css";

export const metadata: Metadata = {
  title: "Переговорная — бронирование",
  description: "Расписание и бронирование переговорной комнаты.",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="ru">
      <body>
        <header className="site-header">
          <div className="site-header-inner">
            <div className="brand">
              <span className="brand-mark"><Icon name="room" /></span>
              <span>Переговорная</span>
            </div>
            <span className="header-timezone"><Icon name="clock" /> Тбилиси · UTC+4</span>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
