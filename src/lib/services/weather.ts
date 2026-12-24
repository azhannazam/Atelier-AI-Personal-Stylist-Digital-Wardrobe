import "server-only";
import type { WeatherContext } from "@/lib/fashion/types";
import { describeWeatherCode } from "@/lib/fashion/weather";

/**
 * Open-Meteo (free, no API key, non-commercial use; data CC BY 4.0).
 * https://open-meteo.com — attribution shown in the UI.
 */
const cache = new Map<string, { at: number; data: WeatherContext }>();

export async function getWeather(lat: number, lon: number, location?: string): Promise<WeatherContext | null> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 15 * 60_000) return { ...hit.data, location: location ?? hit.data.location };
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=precipitation_probability&forecast_days=1&timezone=auto`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      current?: { temperature_2m: number; apparent_temperature: number; weather_code: number; is_day: number; time: string };
      hourly?: { time: string[]; precipitation_probability: number[] };
    };
    if (!j.current) return null;
    // max precipitation probability over the next ~10 hours
    let precip: number | undefined;
    if (j.hourly?.time?.length) {
      const nowIdx = Math.max(0, j.hourly.time.findIndex((t) => t >= j.current!.time.slice(0, 13)));
      const window = j.hourly.precipitation_probability.slice(nowIdx, nowIdx + 10).filter((v) => typeof v === "number");
      if (window.length) precip = Math.max(...window);
    }
    const data: WeatherContext = {
      temperatureC: Math.round(j.current.temperature_2m * 10) / 10,
      apparentC: Math.round(j.current.apparent_temperature * 10) / 10,
      weatherCode: j.current.weather_code,
      isDay: j.current.is_day === 1,
      precipitationProbability: precip,
      description: describeWeatherCode(j.current.weather_code),
      location,
    };
    cache.set(key, { at: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

export interface GeoResult {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export async function geocode(query: string): Promise<GeoResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const j = (await res.json()) as { results?: GeoResult[] };
    return (j.results ?? []).map((r) => ({ name: r.name, country: r.country, admin1: r.admin1, latitude: r.latitude, longitude: r.longitude }));
  } catch {
    return [];
  }
}

const dailyCache = new Map<string, { at: number; data: Record<string, WeatherContext> }>();

/**
 * Daily forecast (up to 16 days ahead) keyed by local date YYYY-MM-DD.
 * The planner dresses each day for a "daytime" temperature: 60% of the high + 40% of the low.
 */
export async function getDailyForecast(lat: number, lon: number, location?: string): Promise<Record<string, WeatherContext>> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = dailyCache.get(key);
  if (hit && Date.now() - hit.at < 60 * 60_000) return location ? Object.fromEntries(Object.entries(hit.data).map(([d, w]) => [d, { ...w, location }])) : hit.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,weather_code,precipitation_probability_max&forecast_days=16&timezone=auto`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) return {};
    const j = (await res.json()) as { daily?: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; apparent_temperature_max: number[]; weather_code: number[]; precipitation_probability_max: (number | null)[] } };
    const d = j.daily;
    if (!d?.time?.length) return {};
    const out: Record<string, WeatherContext> = {};
    d.time.forEach((date, i) => {
      const hi = d.temperature_2m_max[i], lo = d.temperature_2m_min[i];
      if (typeof hi !== "number" || typeof lo !== "number") return;
      const p = d.precipitation_probability_max[i];
      out[date] = {
        temperatureC: Math.round((hi * 0.6 + lo * 0.4) * 10) / 10,
        weatherCode: d.weather_code[i],
        isDay: true,
        precipitationProbability: typeof p === "number" ? p : undefined,
        description: describeWeatherCode(d.weather_code[i]),
        location,
        high: Math.round(hi),
        low: Math.round(lo),
      };
    });
    dailyCache.set(key, { at: Date.now(), data: out });
    return out;
  } catch {
    return {};
  }
}
