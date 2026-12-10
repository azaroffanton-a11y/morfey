// Calendar data only: this never decides whether a statement is real or worth remembering.
export const EVENT_MEMORY_DAYS = 10;

// A dated event gets one follow-up opportunity on/after its day. Keep this
// decision identical in the opening and reference data, not in model wording.
export function eventWasCovered(text: string, date: string | null, spokenAt: number[], now: number, timeZone = "UTC") {
  const event = eventCalendar(text, date, now, timeZone);
  const eventDate = event.eventDate;
  if (!eventDate || event.relativeDay === null || event.relativeDay > 0 || !date) return false;
  const age = calendarDaysAgo(date, now, timeZone);
  if (age !== null && age > EVENT_MEMORY_DAYS) return true;
  const since = Date.parse(date);
  return spokenAt.some((at) => {
    const day = calendarDate(at, timeZone);
    return at >= since && day !== null && day >= eventDate;
  });
}
export function conversationTimeZone(zone = "UTC") {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function calendarDate(at: number, timeZone = "UTC") {
  if (!Number.isFinite(at)) return null;
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: conversationTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(at);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
export function calendarDaysAgo(date: string, now: number, timeZone = "UTC") {
  const then = calendarDate(Date.parse(date), timeZone);
  const today = calendarDate(now, timeZone);
  return then && today ? Math.max(0, dayNumber(today) - dayNumber(then)) : null;
}

// Only unambiguous calendar expressions are resolved. Multiple dates or a vague
// "weekend" remain unknown; source words are retained, never silently rewritten.
export function eventCalendar(text: string, date: string | null, now: number, timeZone = "UTC") {
  const sourceDate = date ? calendarDate(Date.parse(date), timeZone) : null;
  const today = calendarDate(now, timeZone);
  const references = [...text.toLowerCase().matchAll(/(?<![а-яё])(послезавтра|позавчера|завтра|сегодня|вчера)(?![а-яё])/gu)];
  const word = references.length === 1 ? references[0]?.[0] : undefined;
  const offsets: Record<string, number> = { позавчера: -2, вчера: -1, сегодня: 0, завтра: 1, послезавтра: 2 };
  const offset = word ? offsets[word] : undefined;
  if (!sourceDate || !today || offset === undefined)
    return { sourceDate, eventDate: null, relativeDay: null, guidance: "Срок события не определён: спроси о нём без предположения, что оно уже прошло." };
  const eventDay = dayNumber(sourceDate) + offset;
  const eventDate = new Date(eventDay * 86_400_000).toISOString().slice(0, 10);
  const relativeDay = eventDay - dayNumber(today);
  const label = relativeDay === 0 ? "сегодня" : relativeDay === -1 ? "вчера" : relativeDay === 1 ? "завтра" : eventDate;
  const guidance = relativeDay < 0
    ? `Срок события: ${label} (${eventDate}). Спроси, как всё прошло, не утверждая, что событие состоялось.`
    : relativeDay === 0
      ? `Срок события: сегодня (${eventDate}). Спроси о нём сегодня; время и завершение неизвестны.`
      : `Срок события: ${label} (${eventDate}), ещё впереди. Спроси, как он готовится.`;
  return { sourceDate, eventDate, relativeDay, guidance };
}