import { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudioDirector, speak } from "@/lib/audio-engine";

export function EntityAudio({ text, label, pitch = 1, rate = 0.92, magic = false }: { text: string; label: string; pitch?: number; rate?: number; magic?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const director = useRef<AudioDirector | null>(null);
  const stop = () => { window.speechSynthesis?.cancel(); director.current?.stop(); director.current = null; setPlaying(false); };
  useEffect(() => () => { window.speechSynthesis?.cancel(); director.current?.stop(); }, []);
  function play() {
    if (playing) { stop(); return; }
    window.speechSynthesis?.cancel();
    director.current?.stop();
    if (magic) { const d = new AudioDirector(); d.startMusic("wonder"); d.duck(true); d.sfx("chime"); director.current = d; }
    setPlaying(true);
    speak(text, { pitch, rate, onEnd: () => { director.current?.stop(); director.current = null; setPlaying(false); } });
  }
  return <Button variant="outline" size="icon" className="entity-audio rounded-full" onClick={play} aria-label={playing ? `Остановить: ${label}` : `Послушать: ${label}`} title={playing ? "Остановить" : "Послушать"} aria-pressed={playing}>{playing ? <Square /> : <Volume2 />}</Button>;
}
