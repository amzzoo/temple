// Local display preview only. Never changes Date, Room, cooldowns or network messages.
import { skyAt, mix } from './sky.js';

export const WEATHER_TYPES = Object.freeze(['clear', 'overcast', 'rain', 'fog']);
const validWeather = (value) => WEATHER_TYPES.includes(value) ? value : 'clear';
const parseHour = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(24, n)) % 24 : null;
};

export function createEnvironment({ initialHour = null, initialWeather = 'clear', now = () => new Date() } = {}) {
  let preview = parseHour(initialHour), weather = validWeather(initialWeather);
  return {
    hour() {
      if (preview !== null) return preview;
      const d = now();
      return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    },
    setHour(value) { const h = parseHour(value); if (h !== null) preview = h; },
    setWeather(value) { weather = validWeather(value); },
    reset() { preview = null; weather = 'clear'; },
    get weather() { return weather; },
    get manualTime() { return preview !== null; },
    get previewing() { return preview !== null || weather !== 'clear'; },
  };
}

export function formatHour(hour) {
  const minutes = ((Math.round(hour * 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

// Preserve the existing day/night palette; weather modulates it instead of
// replacing night with a fixed, bright daytime gray.
export function environmentAt(hour, weather = 'clear') {
  const k = skyAt(hour);
  if (validWeather(weather) === 'clear') return { ...k, fogNear: 30, fogFar: 90, rainOpacity: 0 };
  const day = Math.max(0, Math.min(1, (k.hemi - 0.55) / 1.2));
  const foggy = weather === 'fog', rainy = weather === 'rain';
  const gray = mix(0x111926, foggy ? 0xb4bec4 : 0x83929e, day);
  return {
    ...k,
    sky: mix(k.sky, gray, 0.8), fog: mix(k.fog, gray, 0.9),
    hemiSky: mix(k.hemiSky, gray, 0.5), hemi: k.hemi * (rainy ? 0.75 : 0.9),
    sun: mix(k.sun, gray, 0.35), sunI: k.sunI * (rainy ? 0.12 : foggy ? 0.3 : 0.22),
    stars: 0,
    fogNear: foggy ? 5 : rainy ? 18 : 30,
    fogFar: foggy ? 34 : rainy ? 65 : 90,
    rainOpacity: rainy ? 0.15 + day * 0.3 : 0,
  };
}
