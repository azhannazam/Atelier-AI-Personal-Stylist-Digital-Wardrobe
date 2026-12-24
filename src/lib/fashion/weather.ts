/** Weather interpretation helpers (pure). Data comes from Open-Meteo via src/lib/services/weather.ts. */

export type TempBand = "hot" | "warm" | "mild" | "cool" | "cold";

export function tempBand(tempC: number): TempBand {
  if (tempC >= 28) return "hot";
  if (tempC >= 22) return "warm";
  if (tempC >= 16) return "mild";
  if (tempC >= 9) return "cool";
  return "cold";
}

/** Target insulation (top + outerwear + half the bottom) per temperature band. */
export const WARMTH_TARGET: Record<TempBand, [number, number]> = {
  hot: [1.5, 3],
  warm: [2, 4],
  mild: [3.5, 6],
  cool: [5.5, 8.5],
  cold: [7.5, 11],
};

const WMO: Record<number, string> = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Rime fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Rain showers", 81: "Rain showers", 82: "Violent rain showers",
  85: "Snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
};

export function describeWeatherCode(code: number | undefined): string {
  if (code === undefined || code === null) return "Unknown";
  return WMO[code] ?? "Unknown";
}

export function isRainy(code?: number, precipProbability?: number): boolean {
  if (precipProbability !== undefined && precipProbability >= 55) return true;
  if (code === undefined) return false;
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
}

export function isSunny(code?: number, isDay?: boolean): boolean {
  if (isDay === false) return false;
  return code !== undefined && code <= 1;
}

/** Map today's month to seasons; tropical locations (|lat| < 15) are treated as year-round summer. */
export function seasonsFor(date: Date, latitude?: number | null): string[] {
  if (latitude !== undefined && latitude !== null && Math.abs(latitude) < 15) return ["summer", "spring"];
  const m = date.getMonth();
  const north = latitude === undefined || latitude === null || latitude >= 0;
  const northern = m <= 1 || m === 11 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
  if (north) return [northern];
  const flip: Record<string, string> = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" };
  return [flip[northern]];
}
