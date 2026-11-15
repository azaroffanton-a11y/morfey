import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Orbit, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AppShell({ children, nav = true, fullscreen = false }: { children: ReactNode; nav?: boolean; fullscreen?: boolean }) {
  return (
    <div className="min-h-screen bg-night">
      <div className={cn("relative mx-auto min-h-screen overflow-hidden bg-night", !fullscreen && "app-frame")}>
        <div className={cn("relative", nav && !fullscreen && "pb-28")}>{children}</div>
        {nav && <BottomNav />}
      </div>
    </div>
  );
}

function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const items = [
    { to: "/dashboard", label: "Главная", icon: Home, active: path === "/dashboard" || path.startsWith("/archive") },
    { to: "/universe", label: "Вселенная", icon: Orbit, active: path.startsWith("/universe") },
    { to: "/settings", label: "Настройки", icon: Settings, active: path.startsWith("/settings") },
  ] as const;
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[400px] -translate-x-1/2 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="app-dock flex items-center justify-around rounded-full py-3 shadow-card">
        {items.map(({ to, label, icon: Icon, active }) => (
          <Link key={to} to={to} className={cn("flex flex-1 flex-col items-center gap-1 text-xs font-semibold transition-colors", active ? "text-primary" : "text-muted-foreground")}>
            <Icon className={cn("h-6 w-6", active && "stroke-[1.8]")} />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function TopBar({ title, left, right }: { title?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between px-5 pt-6 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="w-10">{left}</div>
      {title && <h1 className="text-2xl">{title}</h1>}
      <div className="flex w-10 justify-end">{right}</div>
    </header>
  );
}

export function RoundButton({ children, onClick, label }: { children: ReactNode; onClick?: () => void; label: string }) {
  return (
    <Button variant="outline" size="icon" aria-label={label} title={label} onClick={onClick} className="h-10 w-10 rounded-full">
      {children}
    </Button>
  );
}
