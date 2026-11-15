import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Mic, Square, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, TopBar } from "@/components/AppShell";
import { CharacterAvatar } from "@/components/Avatars";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { setState, useUniverse, replaceUniverse } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/AccountSession";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { savePreferences, resetCloudUniverse, loadUniverse } from "@/lib/universe.functions";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import type { ChildProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Настройки — профиль ребёнка и голос родителя" },
      { name: "description", content: "Расскажите о ребёнке и запишите свой голос для озвучки сказок." },
      { property: "og:title", content: "Настройки — профиль ребёнка и голос родителя" },
      { property: "og:description", content: "Расскажите о ребёнке и запишите свой голос для озвучки сказок." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await queryClient.cancelQueries(); queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <AppShell>
      <TopBar title="Настройки" />
      <div className="space-y-6 px-5">
        <ProfileCard />
        <VoiceStudio />
        <FreshStart />
        <section className="border-b border-border pb-6"><h2 className="text-lg">Аккаунт</h2><p className="mt-2 break-all text-sm text-muted-foreground">{user?.email}</p><Button variant="ghost" onClick={signOut} className="mt-3">Выйти из аккаунта</Button></section>
      </div>
    </AppShell>
  );
}

function ProfileCard() {
  const persist = useServerFn(savePreferences);
  const [saving, setSaving] = useState(false);
  const u = useUniverse();
  const [form, setForm] = useState<ChildProfile>(u.child);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof ChildProfile) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: k === "age" ? Number(e.target.value) : e.target.value }));
  function onPhoto(f?: File) {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const s = 256; c.width = s; c.height = s;
      const r = Math.min(img.width, img.height);
      const context = c.getContext("2d");
      if (!context) return;
      context.drawImage(img, (img.width - r) / 2, (img.height - r) / 2, r, r, 0, 0, s, s);
      setForm((x) => ({ ...x, photo: c.toDataURL("image/jpeg", 0.85) }));
    };
    img.src = URL.createObjectURL(f);
  }
  async function save() {
    if (!form.name.trim()) { toast.error("Укажите имя"); return; }
    setSaving(true);
    const child = { ...form, name: form.name.trim() };
    try { await persist({ data: { child } }); setState((s) => ({ ...s, child })); toast.success("Профиль сохранён"); }
    catch { toast.error("Профиль не сохранён. Попробуйте ещё раз."); }
    finally { setSaving(false); }
  }
  return (
    <section className="border-b border-border pb-6">
      <h2 className="text-lg font-semibold">Профиль ребёнка</h2>
      <div className="mt-4 flex items-center gap-4">
        <Button variant="ghost" onClick={() => fileRef.current?.click()} className="relative h-auto p-0 hover:bg-transparent" aria-label="Загрузить фото">
          {form.photo ? <img src={form.photo} alt="Фото ребёнка" className="h-20 w-20 rounded-full object-cover ring-2 ring-primary" /> : <CharacterAvatar size={80} />}
          <span className="bg-gold absolute -right-1 -bottom-1 grid h-8 w-8 place-items-center rounded-full text-primary-foreground"><Camera className="h-4 w-4" /></span>
        </Button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
        <p className="text-sm text-muted-foreground">Фото — референс, чтобы герой на иллюстрациях был узнаваем</p>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_90px] gap-3">
        <Field label="Имя в сказках"><Input value={form.name} onChange={set("name")} maxLength={30} /></Field>
        <Field label="Возраст"><Input type="number" min={2} max={12} value={form.age} onChange={set("age")} /></Field>
      </div>
      <Field label="Характер"><Textarea rows={2} value={form.character} onChange={set("character")} maxLength={300} placeholder="Любопытный, настойчивый, любит смешить друзей…" /></Field>
      <ProfileDetail label="Увлечения" value={form.hobbies} onChange={set("hobbies")} placeholder="Что особенно захватывает ребёнка?" examples={["Космос и планеты", "Динозавры и раскопки", "Поезда и туннели"]} onExample={(value) => setForm((f) => ({ ...f, hobbies: appendExample(f.hobbies, value) }))} />
      <ProfileDetail label="Мечта · необязательно" value={form.dream ?? ""} onChange={set("dream")} placeholder="Например, увидеть кита или построить космический корабль" examples={["Увидеть кита", "Построить космический корабль"]} onExample={(value) => setForm((f) => ({ ...f, dream: appendExample(f.dream, value) }))} />
      <ProfileDetail label="Привычки и сильные стороны · необязательно" value={form.habits ?? ""} onChange={set("habits")} placeholder="Настоящие маленькие особенности ребёнка" examples={["Строит штабы из подушек", "Замечает мелкие детали", "Любит разбирать механизмы"]} onExample={(value) => setForm((f) => ({ ...f, habits: appendExample(f.habits, value) }))} />
      <Field label="Любимые игрушки, вещи, события"><Textarea rows={2} value={form.favorites} onChange={set("favorites")} maxLength={300} placeholder="Только то, что действительно есть или произошло: любимая игрушка, поездка, праздник…" /></Field>
      <ProfileDetail label="Что дарит уют · необязательно" value={form.comfort ?? ""} onChange={set("comfort")} placeholder="Любимая игрушка для сна, плед, звук дождя…" examples={["Плюшевый заяц", "Синий плед со звёздами", "Звук дождя"]} onExample={(value) => setForm((f) => ({ ...f, comfort: appendExample(f.comfort, value) }))} />
      <Field label="Маленькая трудность · необязательно"><Textarea rows={2} value={form.growth ?? ""} onChange={set("growth")} maxLength={300} placeholder="Например, стесняется знакомиться или немного боится темноты" /></Field>
      <Button disabled={saving} variant="ghost" onClick={save} className="bg-gold shadow-gold mt-4 h-12 w-full rounded-full py-3 font-semibold text-primary-foreground">{saving ? "Сохраняем…" : "Сохранить"}</Button>
    </section>
  );
}

function FreshStart() {
  const reset = useServerFn(resetCloudUniverse);
  const refresh = useServerFn(loadUniverse);
  const queryClient = useQueryClient();
  const { user } = useAccount();
  const world = useUniverse();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try {
      await reset();
      const next = await refresh();
      if (next) {
        replaceUniverse(next);
        queryClient.setQueryData(["universe", user?.id], next);
      }
      await queryClient.invalidateQueries({ queryKey: ["universe"] });
      setOpen(false);
      toast.success("Вселенная начинается с чистого листа");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Не удалось начать заново"); }
    finally { setBusy(false); }
  }
  return <section className="border-b border-border pb-6">
    <h2 className="text-lg">Новая глава</h2>
    <Button variant="ghost" disabled={world.job?.status === "running"} onClick={() => setOpen(true)} className="mt-3 text-muted-foreground">Начать Вселенную с чистого листа</Button>
    <AlertDialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
        <AlertDialogHeader><AlertDialogTitle>Начать заново?</AlertDialogTitle><AlertDialogDescription>Все сказки, друзья, места и находки будут удалены без возможности восстановления. Профиль ребёнка и запись голоса сохранятся. Новую сказку можно будет создать сразу.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel><Button variant="destructive" disabled={busy} onClick={confirm}>{busy ? "Начинаем заново…" : "Удалить мир и начать заново"}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="mt-3 block"><span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{label}</span>{children}</label>;
}

function appendExample(current: string | undefined, example: string) {
  return (current?.trim() ? `${current.trim()}; ${example}` : example).slice(0, 300);
}

function ProfileDetail({ label, value, onChange, placeholder, examples, onExample }: { label: string; value: string; onChange: (event: { target: { value: string } }) => void; placeholder: string; examples: string[]; onExample: (value: string) => void }) {
  return <div>
    <Field label={label}><Textarea rows={2} value={value} onChange={onChange} placeholder={placeholder} maxLength={300} /></Field>
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1" aria-label={`Примеры: ${label}`}>
      {examples.map((example) => <Button key={example} variant="ghost" size="sm" type="button" disabled={value.includes(example) || value.length + example.length + 2 > 300} onClick={() => onExample(example)} className="h-auto min-h-9 max-w-full whitespace-normal px-0 text-left text-xs font-normal text-muted-foreground">+ {example}</Button>)}
    </div>
  </div>;
}

const SCRIPT = "Жил-был маленький фонарик, который боялся темноты. Каждый вечер он зажмуривался и светил изо всех сил — и тогда темнота становилась уютной, как одеяло. Спокойной ночи, мой хороший. Пусть тебе приснятся звёзды, драконы и тёплое молоко с мёдом.";

function VoiceStudio() {
  const persist = useServerFn(savePreferences);
  async function saveVoice(voice: import("@/lib/types").VoiceProfile) {
    try { await persist({ data: { voice } }); setState((s) => ({ ...s, voice })); }
    catch { toast.error("Не удалось сохранить запись. Повторите запись."); }
  }
  const u = useUniverse();
  const v = u.voice;
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(32).fill(4));
  const mr = useRef<MediaRecorder | null>(null);
  const stopFx = useRef<() => void>(() => {});

  useEffect(() => () => stopFx.current(), []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const ctx = new AudioContext();
      const an = ctx.createAnalyser(); an.fftSize = 64;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const t0 = Date.now();
      const iv = setInterval(() => {
        an.getByteFrequencyData(buf);
        setLevels(Array.from(buf).map((x) => 4 + (x / 255) * 40));
        setSecs(Math.floor((Date.now() - t0) / 1000));
      }, 80);
      const chunks: Blob[] = [];
      const m = new MediaRecorder(stream);
      m.ondataavailable = (e) => chunks.push(e.data);
      m.onstop = () => {
        const blob = new Blob(chunks, { type: m.mimeType });
        const dur = Math.floor((Date.now() - t0) / 1000);
        const r = new FileReader();
        r.onload = () => { void saveVoice({ status: "recorded", recordingUrl: String(r.result), durationSec: dur, recordedAt: new Date().toISOString() }); };
        r.readAsDataURL(blob);
      };
      stopFx.current = () => { clearInterval(iv); stream.getTracks().forEach((t) => t.stop()); ctx.close(); };
      m.start(); mr.current = m; setRec(true); setSecs(0);
    } catch {
      toast.error("Нет доступа к микрофону", { description: "Разрешите микрофон в настройках браузера" });
    }
  }
  function stop() { mr.current?.stop(); stopFx.current(); setRec(false); setLevels(Array(32).fill(4)); }
  function clone() {
    if ((v.durationSec ?? 0) < 20) { toast.error("Нужно хотя бы 20 секунд записи", { description: "Прочитайте текст целиком, спокойно и не спеша" }); return; }
    toast("Голос подготовлен к клонированию", { description: "Озвучка вашим голосом включится, когда будет подключён сервис клонирования голоса." });
  }

  return (
    <section className="border-b border-border pb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Студия голоса</h2>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", v.status === "none" ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary")}>
          {v.status === "none" ? "нет записи" : v.status === "cloned" ? "голос готов" : "записано"}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Прочитайте отрывок вслух в тихой комнате (30–60 секунд). По записи мы создадим ваш голос-рассказчик.</p>
      <blockquote className="mt-4 rounded-lg border-l-2 border-primary bg-night/40 p-4 text-[15px] leading-relaxed">{SCRIPT}</blockquote>

      <div className="mt-5 flex h-14 items-center justify-center gap-[3px]">
        {levels.map((h, i) => <span key={i} className={cn("w-1.5 rounded-full transition-all", rec ? "bg-primary" : "bg-muted-foreground/40")} style={{ height: h }} />)}
      </div>
      <div className="mt-2 text-center font-mono text-sm tabular-nums text-muted-foreground">{rec ? `● ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : v.durationSec ? `Запись: ${v.durationSec} сек` : "Готово к записи"}</div>

      <div className="mt-4 flex justify-center">
        <Button variant="ghost" onClick={rec ? stop : start} aria-label={rec ? "Остановить запись" : "Начать запись"} className={cn("grid h-16 w-16 place-items-center rounded-full transition active:scale-95", rec ? "bg-destructive text-destructive-foreground animate-pulse-ring" : "bg-gold text-primary-foreground shadow-gold")}>
          {rec ? <Square className="h-7 w-7 fill-current" /> : <Mic className="h-8 w-8" />}
        </Button>
      </div>

      {v.recordingUrl && !rec && (
        <div className="mt-5 space-y-3">
          <audio controls src={v.recordingUrl} className="w-full" />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={clone} className="bg-gold flex flex-1 items-center justify-center gap-2 rounded-full py-3 font-semibold text-primary-foreground"><Wand2 className="h-4 w-4" />Создать мой голос</Button>
            <Button variant="ghost" onClick={() => saveVoice({ status: "none" })} aria-label="Удалить запись" className="glass grid h-12 w-12 place-items-center rounded-full"><Trash2 className="h-4 w-4" /></Button>
          </div>
          <ul className="space-y-1 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5"><Check className="h-3 w-3 text-primary" />Голос героев остаётся постоянным в каждой сказке</li>
            <li className="flex items-center gap-1.5"><Check className="h-3 w-3 text-primary" />Музыка приглушается, пока звучит речь</li>
          </ul>
        </div>
      )}
    </section>
  );
}
