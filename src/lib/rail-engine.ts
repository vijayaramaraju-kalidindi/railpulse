import type {
  AskMapResult,
  LiveTrainState,
  Station,
  StationBoardRow,
  Train,
  TrainCategory,
  TrainStop,
} from './types';
import { hashString } from './utils';

const EARTH_RADIUS_KM = 6371;

export function getIstNowMinutes(): number {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600 * 1000;
  const d = new Date(istMs);
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

export function compassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

// Deterministic realistic delay per train/day so simulated telemetry stays coherent
export function computeSimulatedDelay(train: Train, dayOffset = 0): number {
  const seed = hashString(`${train.number}-${dayOffset}`);
  const roll = seed % 100;
  if (train.category === 'vande_bharat') return roll < 78 ? 0 : (seed % 9) + 1;
  if (train.category === 'rajdhani' || train.category === 'shatabdi') {
    return roll < 58 ? 0 : roll < 88 ? (seed % 18) + 3 : (seed % 42) + 18;
  }
  if (train.category === 'suburban') return roll < 72 ? 0 : (seed % 10) + 1;
  if (train.category === 'express') {
    return roll < 42 ? 0 : roll < 78 ? (seed % 26) + 5 : (seed % 85) + 25;
  }
  return roll < 38 ? 0 : (seed % 50) + 6;
}

// Interpolate train position along polyline with realistic stop/accel/cruise speed profile
export function interpolateTrainState(
  train: Train,
  minuteOfDay: number,
  dayOffset = 0
): LiveTrainState {
  const coords = train.coords;
  const delayMin = computeSimulatedDelay(train, dayOffset);
  const effectiveDep = train.depMin + delayMin;

  // Daily recurring window: check today and previous days if duration > 24h
  const maxDaysBack = Math.ceil((train.durMin + delayMin) / 1440) + 1;
  let elapsed = -1;
  for (let back = 0; back <= maxDaysBack; back++) {
    const start = effectiveDep - back * 1440;
    const candidate = minuteOfDay - start;
    if (candidate >= 0 && candidate <= train.durMin) {
      elapsed = candidate;
      break;
    }
  }

  // Fallback for non-active trains: snap to origin
  if (elapsed < 0 || coords.length < 2) {
    const start = coords[0] ?? [78, 22];
    const next = coords[1] ?? start;
    const minsUntilDep = ((train.depMin - minuteOfDay) % 1440 + 1440) % 1440;
    return {
      number: train.number,
      active: false,
      lon: start[0],
      lat: start[1],
      heading: bearingDeg(start[1], start[0], next[1], next[0]),
      speedKmh: 0,
      delayMin,
      progress: 0,
      status: minsUntilDep < 180 ? 'upcoming' : 'completed',
      nextStop: train.stops[1] ?? train.stops[0] ?? null,
      prevStop: train.stops[0] ?? null,
      etaNextMin: minsUntilDep,
      coordIndex: 0,
    };
  }

  const progress = Math.max(0, Math.min(1, elapsed / train.durMin));

  // Polyline arc-length interpolation
  const segCount = coords.length - 1;
  const scaled = progress * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const p1 = coords[idx];
  const p2 = coords[idx + 1];
  const lon = p1[0] + (p2[0] - p1[0]) * localT;
  const lat = p1[1] + (p2[1] - p1[1]) * localT;
  const heading = bearingDeg(p1[1], p1[0], p2[1], p2[0]);

  // Identify surrounding stops
  let prevStop: TrainStop | null = train.stops[0] ?? null;
  let nextStop: TrainStop | null = train.stops[train.stops.length - 1] ?? null;
  let nearStopDist = 1;
  for (let i = 0; i < train.stops.length; i++) {
    const st = train.stops[i];
    const d = Math.abs(st.frac - progress);
    if (d < nearStopDist) nearStopDist = d;
    if (st.frac <= progress) prevStop = st;
    if (st.frac > progress) {
      nextStop = st;
      break;
    }
  }

  // Realistic speed envelope (accel/decel around stops + mild cruise jitter)
  const stopWindow = train.stops.length > 2 ? 0.014 : 0.04;
  const isHalted = nearStopDist < 0.0055 && progress > 0.002 && progress < 0.998;
  let speedKmh = 0;
  if (!isHalted) {
    const ramp = Math.min(1, nearStopDist / stopWindow);
    const wave = 0.88 + 0.22 * Math.sin(progress * Math.PI * 11 + hashString(train.number));
    const cruiseTarget = Math.min(train.maxSpeed, Math.max(train.avgSpeed * 1.15, 38));
    speedKmh = Math.round(Math.max(12, cruiseTarget * (0.28 + 0.72 * ramp) * wave));
  }

  const etaNextMin = nextStop
    ? Math.max(1, Math.round((nextStop.frac - progress) * train.durMin))
    : 0;

  return {
    number: train.number,
    active: true,
    lon,
    lat,
    heading,
    speedKmh,
    delayMin,
    progress,
    status: isHalted ? 'halted' : 'running',
    nextStop,
    prevStop,
    etaNextMin,
    coordIndex: idx,
  };
}

export function buildSpeedProfile(train: Train, points = 36): { pct: number; speed: number; label: string }[] {
  const out: { pct: number; speed: number; label: string }[] = [];
  const stopFracs = train.stops.map((s) => s.frac);
  const seed = hashString(train.number);
  for (let i = 0; i <= points; i++) {
    const pct = i / points;
    let minD = 1;
    for (const sf of stopFracs) {
      const d = Math.abs(sf - pct);
      if (d < minD) minD = d;
    }
    const ramp = i === 0 || i === points ? 0 : Math.min(1, minD / 0.07);
    const cruise = Math.min(train.maxSpeed, Math.max(train.avgSpeed * 1.16, 45));
    const ripple = 0.9 + 0.14 * Math.sin(pct * Math.PI * 9 + seed);
    const speed = Math.round(cruise * ramp * ripple);
    out.push({
      pct: Math.round(pct * 100),
      speed,
      label: `${Math.round(pct * train.distanceKm)} km`,
    });
  }
  return out;
}

export function buildRecentPunctuality(train: Train): { day: string; delay: number; onTime: boolean }[] {
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return labels.map((day, idx) => {
    const delay = computeSimulatedDelay(train, idx - 6);
    return { day, delay, onTime: delay <= 15 };
  });
}

export function findTrainsBetween(trains: Train[], fromCode: string, toCode: string): Train[] {
  const from = fromCode.trim().toUpperCase();
  const to = toCode.trim().toUpperCase();
  if (!from || !to || from === to) return [];

  const matches: Train[] = [];
  for (const t of trains) {
    if (t.fromCode === from && t.toCode === to) {
      matches.push(t);
      continue;
    }
    let fromIdx = -1;
    let toIdx = -1;
    for (let i = 0; i < t.stops.length; i++) {
      if (t.stops[i].code === from && fromIdx === -1) fromIdx = i;
      if (t.stops[i].code === to && fromIdx !== -1) {
        toIdx = i;
        break;
      }
    }
    if (fromIdx !== -1 && toIdx !== -1 && toIdx > fromIdx) {
      matches.push(t);
    }
  }
  return matches.sort((a, b) => a.depMin - b.depMin);
}

export function buildStationBoard(
  stationCode: string,
  trains: Train[],
  minuteOfDay: number,
  dayOffset = 0,
  tab: 'all' | 'dep' | 'arr' | 'pass' = 'all'
): StationBoardRow[] {
  const code = stationCode.trim().toUpperCase();
  const rows: StationBoardRow[] = [];

  for (const t of trains) {
    for (let i = 0; i < t.stops.length; i++) {
      const stop = t.stops[i];
      if (stop.code !== code) continue;
      const isOrigin = i === 0;
      const isDest = i === t.stops.length - 1;
      const eventType: 'dep' | 'arr' | 'pass' = isOrigin ? 'dep' : isDest ? 'arr' : 'pass';
      if (tab !== 'all' && tab !== eventType) continue;

      const scheduledMin = isDest ? (stop.arrMin ?? t.depMin) : (stop.depMin ?? stop.arrMin ?? t.depMin);
      const delayMin = computeSimulatedDelay(t, dayOffset);
      const estimatedMin = (scheduledMin + delayMin) % 1440;

      // Signed relative minutes within [-15, +240]
      let relMin = scheduledMin - minuteOfDay;
      if (relMin < -720) relMin += 1440;
      if (relMin > 720) relMin -= 1440;
      if (relMin < -20 || relMin > 240) continue;

      let statusLabel = 'On time';
      if (delayMin > 5) statusLabel = `≈ +${delayMin}m ${eventType === 'arr' ? 'Arr' : 'Dep'}`;
      else if (relMin >= 0 && relMin <= 15) statusLabel = `In ${Math.max(1, Math.round(relMin))}m`;
      else if (relMin < 0) statusLabel = eventType === 'arr' ? 'Arrived' : 'Departed';

      rows.push({
        trainNumber: t.number,
        trainName: t.name,
        category: t.category,
        eventType,
        scheduledMin,
        estimatedMin,
        delayMin,
        pf: stop.pf || 1,
        statusLabel,
        relMin,
        originCode: t.fromCode,
        destCode: t.toCode,
      });
      break;
    }
  }

  return rows.sort((a, b) => a.relMin - b.relMin).slice(0, 40);
}

export interface NearbyTrainMatch {
  train: Train;
  state: LiveTrainState;
  distanceKm: number;
  bucket: 'just_passed' | 'nearby' | 'coming_up';
}

export function findNearbyTrains(
  trains: Train[],
  liveStates: Map<string, LiveTrainState>,
  lat: number,
  lon: number,
  radiusKm: number
): { matches: NearbyTrainMatch[]; closestStations?: Station[] } {
  const matches: NearbyTrainMatch[] = [];
  for (const t of trains) {
    const st = liveStates.get(t.number);
    if (!st || !st.active) continue;
    const d = haversineKm(lat, lon, st.lat, st.lon);
    if (d <= radiusKm) {
      let bucket: NearbyTrainMatch['bucket'] = 'nearby';
      if (d <= radiusKm * 0.25) bucket = 'just_passed';
      else {
        // Check bearing towards vs away from user pin
        const toPin = bearingDeg(st.lat, st.lon, lat, lon);
        const diff = Math.abs(((toPin - st.heading + 540) % 360) - 180);
        bucket = diff < 80 ? 'coming_up' : 'just_passed';
      }
      matches.push({ train: t, state: st, distanceKm: d, bucket });
    }
  }
  matches.sort((a, b) => a.distanceKm - b.distanceKm);
  return { matches: matches.slice(0, 35) };
}

const REGION_CENTERS: Record<string, { lat: number; lon: number; radius: number; label: string; zoom: number }> = {
  goa: { lat: 15.2993, lon: 73.958, radius: 130, label: 'Goa', zoom: 8.6 },
  maharashtra: { lat: 19.6, lon: 75.5, radius: 420, label: 'Maharashtra', zoom: 6.3 },
  mumbai: { lat: 19.076, lon: 72.8777, radius: 110, label: 'Mumbai', zoom: 9.0 },
  bengaluru: { lat: 12.9716, lon: 77.5946, radius: 120, label: 'Bengaluru', zoom: 9.0 },
  bangalore: { lat: 12.9716, lon: 77.5946, radius: 120, label: 'Bengaluru', zoom: 9.0 },
  delhi: { lat: 28.6139, lon: 77.209, radius: 130, label: 'New Delhi', zoom: 9.0 },
  chennai: { lat: 13.0827, lon: 80.2707, radius: 120, label: 'Chennai', zoom: 9.0 },
  kolkata: { lat: 22.5726, lon: 88.3639, radius: 120, label: 'Kolkata', zoom: 9.0 },
  hyderabad: { lat: 17.385, lon: 78.4867, radius: 130, label: 'Hyderabad', zoom: 8.8 },
  pune: { lat: 18.5204, lon: 73.8567, radius: 120, label: 'Pune', zoom: 8.9 },
  kerala: { lat: 10.4, lon: 76.4, radius: 260, label: 'Kerala', zoom: 7.1 },
  gujarat: { lat: 22.4, lon: 71.8, radius: 320, label: 'Gujarat', zoom: 6.7 },
  rajasthan: { lat: 26.9, lon: 74.0, radius: 360, label: 'Rajasthan', zoom: 6.3 },
  karnataka: { lat: 14.5, lon: 75.8, radius: 360, label: 'Karnataka', zoom: 6.5 },
};

export function parseNaturalQuery(
  rawQuery: string,
  trains: Train[],
  stations: Station[],
  liveStates: Map<string, LiveTrainState>
): AskMapResult {
  const q = rawQuery.trim().toLowerCase();

  // Detect optional category filter
  let catFilter: TrainCategory | null = null;
  if (q.includes('vande bharat') || q.includes('vb ')) catFilter = 'vande_bharat';
  else if (q.includes('rajdhani')) catFilter = 'rajdhani';
  else if (q.includes('shatabdi') || q.includes('gatimaan') || q.includes('tejas')) catFilter = 'shatabdi';
  else if (q.includes('suburban') || q.includes('local') || q.includes('emu')) catFilter = 'suburban';
  else if (q.includes('passenger')) catFilter = 'passenger';
  else if (q.includes('special')) catFilter = 'special';
  else if (q.includes('parcel') || q.includes('freight')) catFilter = 'parcel';

  // Detect region
  const regionEntry = Object.entries(REGION_CENTERS).find(([k]) => q.includes(k));
  const region = regionEntry ? regionEntry[1] : null;

  let pool = trains;
  if (catFilter) {
    pool = pool.filter((t) => t.category === catFilter);
  }
  if (region) {
    pool = pool.filter((t) => {
      const st = liveStates.get(t.number);
      if (st && st.active) {
        return haversineKm(region.lat, region.lon, st.lat, st.lon) <= region.radius;
      }
      return t.coords.some((c) => haversineKm(region.lat, region.lon, c[1], c[0]) <= region.radius);
    });
  }

  // Intent: Fastest
  if (q.includes('fastest') || q.includes('speed')) {
    const ranked = [...pool].sort((a, b) => {
      const sa = liveStates.get(a.number)?.speedKmh ?? 0;
      const sb = liveStates.get(b.number)?.speedKmh ?? 0;
      return sb - sa || b.avgSpeed - a.avgSpeed;
    });
    return {
      query: rawQuery,
      title: `Fastest now${region ? ` · ${region.label}` : ''}`,
      subtitle: `${ranked.length} matching trains ranked by current estimated speed`,
      count: ranked.length,
      highlightBadge: 'Fastest',
      trains: ranked.slice(0, 20),
      focusCenter: region ? [region.lon, region.lat] : undefined,
      focusZoom: region?.zoom,
    };
  }

  // Intent: Longest
  if (q.includes('longest') || q.includes('farthest')) {
    const ranked = [...pool].sort((a, b) => b.distanceKm - a.distanceKm);
    return {
      query: rawQuery,
      title: 'Longest routes across India',
      subtitle: 'Ranked by total track distance from origin to terminus',
      count: ranked.length,
      highlightBadge: 'Longest',
      trains: ranked.slice(0, 20),
    };
  }

  // Intent: Delayed
  if (q.includes('delay') || q.includes('late')) {
    const ranked = [...pool].sort((a, b) => {
      const da = liveStates.get(a.number)?.delayMin ?? 0;
      const db = liveStates.get(b.number)?.delayMin ?? 0;
      return db - da;
    });
    return {
      query: rawQuery,
      title: 'Most delayed services',
      subtitle: 'Simulated variance vs published timetable',
      count: ranked.length,
      highlightBadge: 'Delayed',
      trains: ranked.slice(0, 20),
    };
  }

  // Intent: Count / Near / Category
  if (catFilter || region || q.includes('how many') || q.includes('near')) {
    const activeCount = pool.filter((t) => liveStates.get(t.number)?.active).length;
    return {
      query: rawQuery,
      title: catFilter
        ? `${catFilter.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}${region ? ` · ${region.label}` : ''}`
        : region
        ? `Trains near ${region.label}`
        : 'Network matches',
      subtitle: `${activeCount} active right now · ${pool.length} scheduled services`,
      count: pool.length,
      trains: pool
        .sort((a, b) => (liveStates.get(b.number)?.active ? 1 : 0) - (liveStates.get(a.number)?.active ? 1 : 0))
        .slice(0, 24),
      focusCenter: region ? [region.lon, region.lat] : undefined,
      focusZoom: region?.zoom,
    };
  }

  // General keyword search across trains & stations
  const matchingStations = stations
    .filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q)
    )
    .slice(0, 8);

  const matchingTrains = trains
    .filter(
      (t) =>
        t.number.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.fromName.toLowerCase().includes(q) ||
        t.toName.toLowerCase().includes(q) ||
        t.fromCode.toLowerCase().includes(q) ||
        t.toCode.toLowerCase().includes(q)
    )
    .slice(0, 20);

  return {
    query: rawQuery,
    title: `Results for "${rawQuery}"`,
    subtitle: `${matchingTrains.length} trains · ${matchingStations.length} stations`,
    count: matchingTrains.length + matchingStations.length,
    trains: matchingTrains,
    stations: matchingStations,
    focusCenter: matchingStations[0] ? [matchingStations[0].lon, matchingStations[0].lat] : undefined,
    focusZoom: matchingStations[0] ? 8.5 : undefined,
  };
}
