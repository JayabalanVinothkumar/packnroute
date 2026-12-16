import { getLocal, setLocal } from './db';
import type { TemplateItem } from './model';

export interface DayWeather { code: number; min: number; max: number; rain: number; snow: number }
export interface Forecast { fetchedAt: number; days: Record<string, DayWeather> }

export function parseForecast(json: any, fetchedAt = Date.now()): Forecast {
  const d = json?.daily, days: Forecast['days'] = {};
  (d?.time ?? []).forEach((date: string, i: number) => {
    const code = d.weather_code?.[i], min = d.temperature_2m_min?.[i], max = d.temperature_2m_max?.[i];
    if (code == null || min == null || max == null) return; // never guess
    days[date] = { code, min, max, rain: d.rain_sum?.[i] ?? 0, snow: d.snowfall_sum?.[i] ?? 0 };
  });
  return { fetchedAt, days };
}

export async function getForecast(lat: number, lon: number): Promise<Forecast | undefined> {
  const k = `wx:${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = await getLocal<Forecast>(k);
  if (cached && Date.now() - cached.fetchedAt < 3 * 3600_000) return cached;
  if (!navigator.onLine) return cached;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=weather_code,temperature_2m_max,temperature_2m_min,rain_sum,snowfall_sum&timezone=auto&forecast_days=16`;
    const res = await fetch(u);
    if (!res.ok) return cached;
    const f = parseForecast(await res.json());
    await setLocal(k, f);
    return f;
  } catch { return cached; }
}

export function describe(code: number): [string, string] {
  if (code === 0) return ['☀️', 'Clear'];
  if (code <= 2) return ['🌤️', 'Partly cloudy'];
  if (code === 3) return ['☁️', 'Cloudy'];
  if (code <= 48) return ['🌫️', 'Fog'];
  if (code <= 57) return ['🌦️', 'Drizzle'];
  if (code <= 67) return ['🌧️', 'Rain'];
  if (code <= 77) return ['🌨️', 'Snow'];
  if (code <= 82) return ['🌧️', 'Showers'];
  if (code <= 86) return ['🌨️', 'Snow showers'];
  return ['⛈️', 'Thunderstorm'];
}

export function suggestions(days: DayWeather[]): { reason: string; item: TemplateItem }[] {
  const out: { reason: string; item: TemplateItem }[] = [];
  const add = (reason: string, ...names: string[]) => names.forEach((name) => {
    if (!out.some((s) => s.item.name === name)) out.push({ reason, item: { name, category: 'Clothes' } });
  });
  if (days.some((d) => d.snow > 0 || (d.code >= 71 && d.code <= 77) || d.code === 85 || d.code === 86)) add('Snow', 'Snow boots', 'Snow trousers', 'Gloves');
  if (days.some((d) => d.rain >= 1 || (d.code >= 61 && d.code <= 67) || (d.code >= 80 && d.code <= 82))) add('Rain', 'Rain jacket', 'Waterproof shoes');
  if (days.some((d) => d.min <= 3)) add('Cold', 'Warm hat', 'Gloves', 'Scarf', 'Thermal underwear');
  return out;
}
