import { describe, expect, it } from 'vitest';
import {
  bearingDeg,
  buildSpeedProfile,
  buildStationBoard,
  compassLabel,
  findNearbyTrains,
  findTrainsBetween,
  haversineKm,
  interpolateTrainState,
  parseNaturalQuery,
} from '../rail-engine';
import type { LiveTrainState, Station, Train } from '../types';

const SAMPLE_TRAINS: Train[] = [
  {
    number: '22436',
    name: 'New Delhi – Varanasi Vande Bharat Express',
    category: 'vande_bharat',
    zone: 'NR',
    fromCode: 'NDLS',
    fromName: 'New Delhi',
    toCode: 'BSB',
    toName: 'Varanasi Jn',
    depMin: 360, // 06:00
    durMin: 480, // 8h
    distanceKm: 759,
    avgSpeed: 95,
    maxSpeed: 130,
    classes: ['CC', 'EC'],
    returnTrain: '22435',
    coords: [
      [77.219, 28.643],
      [80.351, 26.454],
      [81.834, 25.445],
      [82.987, 25.327],
    ],
    stops: [
      { code: 'NDLS', name: 'New Delhi', arrMin: null, depMin: 360, day: 1, frac: 0, distKm: 0, pf: 16 },
      { code: 'CNB', name: 'Kanpur Central', arrMin: 608, depMin: 610, day: 1, frac: 0.52, distKm: 440, pf: 1 },
      { code: 'PRYJ', name: 'Prayagraj Jn', arrMin: 728, depMin: 730, day: 1, frac: 0.77, distKm: 635, pf: 4 },
      { code: 'BSB', name: 'Varanasi Jn', arrMin: 840, depMin: null, day: 1, frac: 1, distKm: 759, pf: 1 },
    ],
  },
  {
    number: '22229',
    name: 'Mumbai CSMT – Madgaon Vande Bharat Express',
    category: 'vande_bharat',
    zone: 'CR',
    fromCode: 'CSMT',
    fromName: 'Mumbai CSMT',
    toCode: 'MAO',
    toName: 'Madgaon',
    depMin: 325,
    durMin: 465,
    distanceKm: 586,
    avgSpeed: 76,
    maxSpeed: 120,
    classes: ['CC', 'EC'],
    returnTrain: '22230',
    coords: [
      [72.835, 18.94],
      [73.309, 17.0],
      [73.958, 15.299],
    ],
    stops: [
      { code: 'CSMT', name: 'Mumbai CSMT', arrMin: null, depMin: 325, day: 1, frac: 0, distKm: 0, pf: 7 },
      { code: 'RN', name: 'Ratnagiri', arrMin: 560, depMin: 565, day: 1, frac: 0.55, distKm: 330, pf: 2 },
      { code: 'MAO', name: 'Madgaon', arrMin: 790, depMin: null, day: 1, frac: 1, distKm: 586, pf: 1 },
    ],
  },
];

const SAMPLE_STATIONS: Station[] = [
  { code: 'NDLS', name: 'New Delhi', state: 'Delhi', zone: 'NR', lat: 28.643, lon: 77.219, services: 312, tier: 1 },
  { code: 'BSB', name: 'Varanasi Jn', state: 'Uttar Pradesh', zone: 'NR', lat: 25.327, lon: 82.987, services: 120, tier: 1 },
  { code: 'MAO', name: 'Madgaon', state: 'Goa', zone: 'KR', lat: 15.299, lon: 73.958, services: 80, tier: 1 },
];

describe('rail-engine geospatial helpers', () => {
  it('computes realistic haversine distance between New Delhi and Mumbai', () => {
    const km = haversineKm(28.643, 77.219, 18.94, 72.835);
    expect(km).toBeGreaterThan(1100);
    expect(km).toBeLessThan(1200);
  });

  it('computes compass bearings correctly', () => {
    expect(compassLabel(bearingDeg(20, 75, 22, 75))).toBe('N');
    expect(compassLabel(bearingDeg(20, 75, 20, 77))).toBe('E');
    expect(compassLabel(bearingDeg(22, 75, 20, 75))).toBe('S');
  });
});

describe('interpolateTrainState', () => {
  it('marks train active mid-journey with sensible coordinates & heading', () => {
    const state = interpolateTrainState(SAMPLE_TRAINS[0], 600, 0); // 10:00 IST
    expect(state.active).toBe(true);
    expect(state.progress).toBeGreaterThan(0.4);
    expect(state.progress).toBeLessThan(0.6);
    expect(state.speedKmh).toBeGreaterThanOrEqual(0);
    expect(state.lon).toBeGreaterThan(77.2);
    expect(state.lon).toBeLessThan(83.0);
  });

  it('generates a speed profile curve starting and ending at 0', () => {
    const profile = buildSpeedProfile(SAMPLE_TRAINS[0], 20);
    expect(profile.length).toBe(21);
    expect(profile[0].speed).toBe(0);
    expect(profile[profile.length - 1].speed).toBe(0);
    expect(Math.max(...profile.map((p) => p.speed))).toBeGreaterThan(80);
  });
});

describe('search, between-stations, nearby, and station board', () => {
  it('finds direct trains between origin/intermediate/destination stations', () => {
    expect(findTrainsBetween(SAMPLE_TRAINS, 'NDLS', 'BSB')).toHaveLength(1);
    expect(findTrainsBetween(SAMPLE_TRAINS, 'CNB', 'BSB')).toHaveLength(1);
    expect(findTrainsBetween(SAMPLE_TRAINS, 'BSB', 'NDLS')).toHaveLength(0);
  });

  it('builds upcoming station board entries within 4-hour window', () => {
    const rows = buildStationBoard('NDLS', SAMPLE_TRAINS, 330, 0, 'all'); // 05:30 IST
    expect(rows.length).toBe(1);
    expect(rows[0].trainNumber).toBe('22436');
    expect(rows[0].eventType).toBe('dep');
  });

  it('matches nearby trains inside radius', () => {
    const states = new Map<string, LiveTrainState>();
    const st = interpolateTrainState(SAMPLE_TRAINS[0], 600, 0);
    states.set(SAMPLE_TRAINS[0].number, st);
    const res = findNearbyTrains(SAMPLE_TRAINS, states, st.lat, st.lon, 50);
    expect(res.matches).toHaveLength(1);
    expect(res.matches[0].distanceKm).toBeLessThan(1);
  });

  it('parses natural-language Ask the Map queries', () => {
    const states = new Map<string, LiveTrainState>();
    for (const t of SAMPLE_TRAINS) {
      // 12:20 IST (740m): 22229 is approaching Madgaon in Goa; 22436 is approaching Varanasi
      states.set(t.number, interpolateTrainState(t, 740, 0));
    }
    const vbRes = parseNaturalQuery('Vande Bharat trains in Goa', SAMPLE_TRAINS, SAMPLE_STATIONS, states);
    expect(vbRes.trains.some((t) => t.number === '22229')).toBe(true);

    const fastRes = parseNaturalQuery('Fastest train in India right now', SAMPLE_TRAINS, SAMPLE_STATIONS, states);
    expect(fastRes.highlightBadge).toBe('Fastest');
    expect(fastRes.trains.length).toBe(2);
  });
});
