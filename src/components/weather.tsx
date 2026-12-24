"use client";
import { Cloud, CloudRain, CloudSun, MapPin, Snowflake, Sun } from "lucide-react";
import * as React from "react";
import type { WeatherContext } from "@/lib/fashion/types";

/**
 * Browser location, only with permission. If permission was already granted we use it
 * silently; otherwise the user taps "Use my location". Falls back to the profile city server-side.
 */
export function useCoords() {
  const [coords, setCoords] = React.useState<{ lat: number; lon: number } | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [denied, setDenied] = React.useState(false);

  const request = React.useCallback(() => new Promise<void>((resolve) => {
    if (!navigator.geolocation) { setDenied(true); setChecked(true); return resolve(); }
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100 }); setChecked(true); resolve(); },
      () => { setDenied(true); setChecked(true); resolve(); },
      { timeout: 8000, maximumAge: 30 * 60_000 },
    );
  }), []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const status = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
        if (status?.state === "granted" && !cancelled) { await request(); return; }
        if (status?.state === "denied") setDenied(true);
      } catch { /* permissions API unsupported */ }
      if (!cancelled) setChecked(true);
    })();
    return () => { cancelled = true; };
  }, [request]);

  return { coords, checked, denied, request };
}

function Icon({ w }: { w: WeatherContext }) {
  const c = w.weatherCode ?? 0;
  const cls = "h-5 w-5";
  if (c >= 71 && c <= 86) return <Snowflake className={cls} />;
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 99)) return <CloudRain className={cls} />;
  if (c === 0 || c === 1) return w.isDay === false ? <Cloud className={cls} /> : <Sun className={cls} />;
  if (c === 2) return <CloudSun className={cls} />;
  return <Cloud className={cls} />;
}

export function WeatherBadge({ weather, onLocate, locating, denied }: { weather: WeatherContext | null; onLocate?: () => void; locating?: boolean; denied?: boolean }) {
  if (!weather) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-ivory px-4 py-3 text-[13px] text-muted">
        <MapPin className="h-4 w-4" />
        <span>{denied ? "Location is off — set a city in My Profile for weather-aware outfits." : "Add your location for weather-aware outfits."}</span>
        {onLocate && !denied && <button onClick={onLocate} disabled={locating} className="font-medium text-ink underline-offset-4 hover:underline">{locating ? "Locating…" : "Use my location"}</button>}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-ivory px-4 py-3">
      <span className="rounded-full bg-sand-soft p-2 text-ink-soft"><Icon w={weather} /></span>
      <div className="leading-tight">
        <p className="text-[15px] font-medium tabular-nums">{Math.round(weather.temperatureC)}°C <span className="font-normal text-muted">· feels {Math.round(weather.apparentC ?? weather.temperatureC)}°</span></p>
        <p className="text-xs text-muted">
          {weather.description}{weather.precipitationProbability !== undefined ? ` · ${weather.precipitationProbability}% rain` : ""}{weather.location ? ` · ${weather.location}` : ""}
        </p>
      </div>
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="ml-auto self-end text-[10px] text-faint hover:text-muted">Open-Meteo</a>
    </div>
  );
}
