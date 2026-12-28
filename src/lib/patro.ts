/** Today in the Nepali calendar (Bikram Sambat), from the API named in src/site.ts. */
import { site } from '../site';

const months: [RegExp, string, string][] = [
  [/^(bai|bes)/i, 'Baisakh', 'बैशाख'], [/^je/i, 'Jestha', 'जेठ'], [/^as(h?a|a)[dr]/i, 'Asar', 'असार'], [/^(shr|sha|sa|sr)/i, 'Shrawan', 'साउन'], [/^bh/i, 'Bhadra', 'भदौ'], [/^as(h?w|o)/i, 'Asoj', 'असोज'],
  [/^k/i, 'Kartik', 'कात्तिक'], [/^man/i, 'Mangsir', 'मंसिर'], [/^p/i, 'Poush', 'पुस'], [/^ma/i, 'Magh', 'माघ'], [/^(f|ph)/i, 'Falgun', 'फागुन'], [/^c/i, 'Chaitra', 'चैत'],
];
const days = ['आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'], short = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];
const inNepal = (options: Intl.DateTimeFormatOptions, locale = 'en-CA') => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Kathmandu', ...options });
/** 2083 as २०८३ */
export const digits = (n: string | number) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[+d]);

export interface Patro {
  /** The day it is in Nepal, as 2026-12-28. */
  day: string; weekday: string; weekdayNe: string; weekdayShort: string; date: string; dayTime: boolean;
  /** Missing when the calendar can't be reached. */
  bs?: { day: number; month: string; monthNe: string; year: string; tithi: string; event: string; holiday: boolean };
}
type BS = NonNullable<Patro['bs']>;
const words = (v: unknown) => (typeof v === 'string' ? v : Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : '').trim().slice(0, 160);
let kept: { key: string; bs?: BS; until: number } | undefined, asking: Promise<BS | undefined> | undefined;

async function ask(day: string): Promise<BS | undefined> {
  let sure = false, bs: BS | undefined;
  try {
    // The API remembers an answer for a day, so each day gets its own address.
    const r = await fetch(`${site.patroApi}?day=${day}${kept?.key === day ? `-${new Date().getUTCHours()}` : ''}`, { signal: AbortSignal.timeout(4000) }), { data } = await r.json();
    if (!r.ok || !data?.miti) throw new Error(`answered ${r.status}`);
    const { gatey, mahina, barsa } = data.miti, month = months.find(([m]) => m.test(mahina)), said = new Date(`${data.date.day} ${data.date.month} ${data.date.year} UTC`).toISOString().slice(0, 10), late = (Date.parse(day) - Date.parse(said)) / 864e5;
    bs = { day: +gatey, month: month?.[1] ?? words(mahina), monthNe: month?.[2] ?? words(mahina), year: words(String(barsa)), tithi: words(data.tithi), event: words(data.event?.name ?? data.event?.title ?? data.event), holiday: data.isHoliday === true };
    if (!(bs.day >= 1 && bs.day <= 32)) throw new Error('sent no date');
    sure = late === 0;
    // It can still be on yesterday just after midnight. Every month has 29 days, so the next one is safe to work out.
    if (late === 1 && bs.day < 29) bs = { ...bs, day: bs.day + 1, tithi: '', event: '', holiday: false }; else if (!sure) bs = undefined;
  } catch (e) { console.warn(`Nepali calendar: ${(e as Error).message}`); bs = kept?.key === day ? kept.bs : undefined; }
  kept = { key: day, bs, until: Date.now() + (sure ? 6 * 3600_000 : bs ? 10 * 60_000 : 30_000) };
  return bs;
}
export async function getPatro(): Promise<Patro> {
  const now = new Date(), day = inNepal({}).format(now), n = new Date(`${day}T00:00:00Z`).getUTCDay(), hour = +inNepal({ hour: '2-digit', hour12: false }, 'en-GB').format(now);
  const bs = kept?.key === day && Date.now() < kept.until ? kept.bs : await (asking ??= ask(day).finally(() => { asking = undefined; }));
  return { day, weekday: inNepal({ weekday: 'long' }, 'en-GB').format(now), weekdayNe: days[n], weekdayShort: short[n], date: inNepal({ day: 'numeric', month: 'long', year: 'numeric' }, 'en-GB').format(now), dayTime: hour >= 6 && hour < 18, bs };
}
/** Days until the next `month-day`, counted from a day in Nepal. 0 on the day itself. */
export function sleepsUntil(monthDay: string, day: string) {
  const y = +day.slice(0, 4), at = Date.parse(day), next = [y, y + 1].map((n) => Date.parse(`${n}-${monthDay}`)).find((d) => d >= at)!;
  return Math.round((next - at) / 864e5);
}
/** Seconds until the date changes in Nepal, which is 5 hours 45 minutes ahead of UTC all year. */
export const untilMidnight = () => 86400 - (Math.floor(Date.now() / 1000 + 20700) % 86400) + 5;
