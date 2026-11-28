import { useEffect, useRef, useState } from "react";

/** Fade only labels whose single line actually overflows. */
export function TagLabel({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setClipped(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  return (
    <span ref={ref} className="memory-tag-label" data-clipped={clipped ? "" : undefined}>
      {text}
    </span>
  );
}
