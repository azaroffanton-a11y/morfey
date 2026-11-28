import { useEffect, useMemo, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createHoldGate } from "@/lib/sphere-state";

export function ParentLock({
  onOpen,
  onHoldStart,
}: {
  onOpen: () => void;
  onHoldStart?: () => void;
}) {
  const [holding, setHolding] = useState(false);
  // The hint is a passing tooltip: it shows on arrival and after a short tap, then slides away.
  const [hint, setHint] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  useEffect(() => {
    const show = window.setTimeout(() => setHintVisible(true), hint === 0 ? 900 : 0);
    const hide = window.setTimeout(() => setHintVisible(false), (hint === 0 ? 900 : 0) + 3500);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [hint]);
  const callback = useRef(onOpen);
  const pointer = useRef<number | null>(null);
  callback.current = onOpen;
  const warm = useRef(onHoldStart);
  warm.current = onHoldStart;
  const gate = useMemo(
    () =>
      createHoldGate(() => {
        setHolding(false);
        try {
          navigator.vibrate?.(15);
        } catch {
          // Haptics are optional; unsupported devices still open the parent screen.
        }
        callback.current();
      }),
    [],
  );

  useEffect(() => {
    const cancel = () => {
      gate.cancel();
      setHolding(false);
      pointer.current = null;
    };
    const visibility = () => {
      if (document.hidden) cancel();
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      gate.cancel();
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [gate]);

  function cancel() {
    gate.cancel();
    setHolding(false);
    pointer.current = null;
  }

  return (
    <div className="parent-access">
      <span className="parent-access-hint" data-visible={hintVisible} aria-hidden="true">
        Нажми и держи
      </span>
      <Button
        variant="sphere"
        size="default"
        className="parent-lock"
        aria-label="Для родителей — удерживайте две секунды"
        title="Для родителей — удерживайте две секунды"
        data-holding={holding}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          setHolding(true);
          setHint((value) => value + 1);
          warm.current?.();
          gate.start();
        }}
        onPointerMove={(event) => {
          if (pointer.current !== event.pointerId) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            cancel();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={(event) => {
          if (![" ", "Enter"].includes(event.key)) return;
          event.preventDefault();
          if (!event.repeat) {
            setHolding(true);
            warm.current?.();
            gate.start();
          }
        }}
        onKeyUp={cancel}
        onBlur={cancel}
      >
        <span className="parent-lock-glow" aria-hidden="true" />
        <LockKeyhole aria-hidden="true" />
        <span>Для родителей</span>
      </Button>
    </div>
  );
}
