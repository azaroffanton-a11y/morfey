import type { ReactNode } from "react";

// Authentication keeps its existing frame, without the retired bottom navigation.
export function AppShell({ children }: { children: ReactNode; nav?: boolean }) {
  return (
    <div className="min-h-screen bg-night">
      <div className="app-frame relative mx-auto min-h-screen overflow-hidden bg-night">
        {children}
      </div>
    </div>
  );
}
