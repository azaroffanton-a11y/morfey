import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Orbit, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AppShell({ children, nav = true }: { children: ReactNode; nav?: boolean }) {
  return (
    <div className="min-h-screen bg-night">
      <div className="relative mx-auto min-h-screen max-w-[440px] overflow-hidden bg-night-sky">
        <div className="pointer-events-none absolute inset-0 stars animate-twinkle opacity-70" />
        <div className={cn("relative", nav && "pb-28")}>{children}</div>
        {nav && <BottomNav />}
      </div>
    </div>
  );
}

function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const items = [
    { to: "/", label: "Главная", icon: Home, active: path === "/" || path.startsWith("/archive") },
    { to: "/universe", label: "Вселенная", icon: Orbit, active: path.startsWith("/universe") },
    { to: "/settings", label: "Настройки", icon: Settings, active: path.startsWith("/settings") },
  ] as const;
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[440px] -translate-x-1/2 px-3 pb-3">
      <div className="glass flex items-center justify-around rounded-3xl py-2.5 shadow-card">
        {items.map(({ to, label, icon: Icon, active }) => (
          <Link key={to} to={to} className={cn("flex flex-1 flex-col items-center gap-1 text-xs font-semibold transition-colors", active ? "text-primary" : "text-muted-foreground")}>
            <Icon className={cn("h-6 w-6", active && "drop-shadow-[0_0_8px_var(--primary)]")} />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function TopBar({ title, left, right }: { title?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between px-5 pt-6 pb-3">
      <div className="w-10">{left}</div>
      {title && <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>}
      <div className="flex w-10 justify-end">{right}</div>
    </header>
  );
}

export function RoundButton({ children, onClick, label }: { children: ReactNode; onClick?: () => void; label: string }) {
  return (
    <button aria-label={label} onClick={onClick} className="glass grid h-10 w-10 place-items-center rounded-full text-foreground transition hover:text-primary">
      {children}
    </button>
  );
}
