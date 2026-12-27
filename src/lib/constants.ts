import type { ScenicStory, TrainCategory } from './types';

export interface CategoryMeta {
  id: TrainCategory;
  label: string;
  shortLabel: string;
  color: string;
  darkColor: string;
  softBg: string;
  darkSoftBg: string;
  loco: string;
  formation: string;
}

export const TRAIN_CATEGORIES: CategoryMeta[] = [
  {
    id: 'vande_bharat',
    label: 'Vande Bharat',
    shortLabel: 'Vande Bharat',
    color: '#0066ff',
    darkColor: '#3b82f6',
    softBg: 'rgba(0, 102, 255, 0.12)',
    darkSoftBg: 'rgba(59, 130, 246, 0.20)',
    loco: 'Train 18 EMU (Self-propelled)',
    formation: '16-car / 8-car aerodynamic EMU rake',
  },
  {
    id: 'rajdhani',
    label: 'Rajdhani',
    shortLabel: 'Rajdhani',
    color: '#e11d48',
    darkColor: '#fb7185',
    softBg: 'rgba(225, 29, 72, 0.12)',
    darkSoftBg: 'rgba(251, 113, 133, 0.20)',
    loco: 'WAP-7 (3-phase Electric)',
    formation: 'LHB AC Premier Rake (1A, 2A, 3A, PC)',
  },
  {
    id: 'shatabdi',
    label: 'Shatabdi',
    shortLabel: 'Shatabdi',
    color: '#7c3aed',
    darkColor: '#a78bfa',
    softBg: 'rgba(124, 58, 237, 0.12)',
    darkSoftBg: 'rgba(167, 139, 250, 0.20)',
    loco: 'WAP-5 / WAP-7 (Electric)',
    formation: 'LHB Intercity Chair Car (EC, CC)',
  },
  {
    id: 'express',
    label: 'Express',
    shortLabel: 'Express',
    color: '#ea580c',
    darkColor: '#fb923c',
    softBg: 'rgba(234, 88, 12, 0.12)',
    darkSoftBg: 'rgba(251, 146, 60, 0.20)',
    loco: 'WAP-7 / WAP-4 / WDP-4D',
    formation: 'LHB / ICF Mail & Superfast Rake',
  },
  {
    id: 'passenger',
    label: 'Passenger',
    shortLabel: 'Passenger',
    color: '#16a34a',
    darkColor: '#4ade80',
    softBg: 'rgba(22, 163, 74, 0.12)',
    darkSoftBg: 'rgba(74, 222, 128, 0.20)',
    loco: 'WAP-4 / WDM-3A',
    formation: 'Unreserved & Second Sitting Rake',
  },
  {
    id: 'suburban',
    label: 'Suburban',
    shortLabel: 'Suburban',
    color: '#0d9488',
    darkColor: '#2dd4bf',
    softBg: 'rgba(13, 148, 136, 0.12)',
    darkSoftBg: 'rgba(45, 212, 191, 0.20)',
    loco: '12-car / 15-car EMU / MEMU',
    formation: 'High-acceleration commuter rake',
  },
  {
    id: 'special',
    label: 'Special',
    shortLabel: 'Special',
    color: '#db2777',
    darkColor: '#f472b6',
    softBg: 'rgba(219, 39, 119, 0.12)',
    darkSoftBg: 'rgba(244, 114, 182, 0.20)',
    loco: 'WAP-7 / WDP-4',
    formation: 'Seasonal & Festival Special Rake',
  },
  {
    id: 'parcel',
    label: 'Parcel',
    shortLabel: 'Parcel',
    color: '#92400e',
    darkColor: '#d97706',
    softBg: 'rgba(146, 64, 14, 0.14)',
    darkSoftBg: 'rgba(217, 119, 6, 0.22)',
    loco: 'WAG-9 / WAP-4',
    formation: 'High-capacity VPH Parcel Vans',
  },
];

export const CATEGORY_MAP: Record<TrainCategory, CategoryMeta> = Object.fromEntries(
  TRAIN_CATEGORIES.map((c) => [c.id, c])
) as Record<TrainCategory, CategoryMeta>;

export const ALL_CATEGORIES: TrainCategory[] = TRAIN_CATEGORIES.map((c) => c.id);

export const INDIA_VIEW = {
  center: [78.9629, 22.0] as [number, number],
  zoom: 4.35,
  pitch: 0,
  bearing: 0,
};

export interface CityPreset {
  name: string;
  state: string;
  center: [number, number];
  zoom: number;
  code: string;
}

export const CITY_PRESETS: CityPreset[] = [
  { name: 'Mumbai', state: 'Maharashtra', center: [72.8777, 19.076], zoom: 9.2, code: 'CSMT' },
  { name: 'Bengaluru', state: 'Karnataka', center: [77.5946, 12.9716], zoom: 9.2, code: 'SBC' },
  { name: 'New Delhi', state: 'Delhi', center: [77.209, 28.6139], zoom: 9.4, code: 'NDLS' },
  { name: 'Chennai', state: 'Tamil Nadu', center: [80.2707, 13.0827], zoom: 9.3, code: 'MAS' },
  { name: 'Kolkata', state: 'West Bengal', center: [88.3639, 22.5726], zoom: 9.4, code: 'HWH' },
  { name: 'Hyderabad', state: 'Telangana', center: [78.4867, 17.385], zoom: 9.2, code: 'SC' },
  { name: 'Pune', state: 'Maharashtra', center: [73.8567, 18.5204], zoom: 9.2, code: 'PUNE' },
  { name: 'Goa', state: 'Goa', center: [73.958, 15.2993], zoom: 9.0, code: 'MAO' },
];

export const NEARBY_PRESETS = [
  { label: 'Borivali', code: 'BVI', lat: 19.2288, lon: 72.8569 },
  { label: 'KSR Bengaluru', code: 'SBC', lat: 12.9781, lon: 77.5696 },
  { label: 'New Delhi', code: 'NDLS', lat: 28.6429, lon: 77.2191 },
  { label: 'Tambaram', code: 'TBM', lat: 12.9249, lon: 80.1197 },
  { label: 'Howrah', code: 'HWH', lat: 22.5839, lon: 88.3426 },
];

export const SCENIC_STORIES: ScenicStory[] = [
  {
    id: 'india-by-rail',
    title: 'India by rail',
    subtitle: 'Seven iconic corridors across the subcontinent',
    tag: 'Showcase',
    center: [78.5, 22.2],
    zoom: 4.5,
    pitch: 24,
    bearing: -6,
    accentFrom: '#0f2b5b',
    accentTo: '#0ea5e9',
    highlightTrain: '22436',
  },
  {
    id: 'chenab-bridge',
    title: 'Above the Chenab',
    subtitle: 'Himalayan engineering en route to Katra',
    tag: '3D Terrain',
    center: [74.93, 33.15],
    zoom: 9.4,
    pitch: 58,
    bearing: 32,
    accentFrom: '#1e3a5f',
    accentTo: '#38bdf8',
    highlightTrain: '22439',
  },
  {
    id: 'pamban-sea',
    title: 'Over the sea',
    subtitle: 'Crossing the Palk Strait toward Rameswaram',
    tag: 'Coastal',
    center: [79.22, 9.28],
    zoom: 9.6,
    pitch: 52,
    bearing: -42,
    accentFrom: '#0c4a6e',
    accentTo: '#2dd4bf',
  },
  {
    id: 'konkan-coast',
    title: 'The Konkan coast',
    subtitle: '91 tunnels & sea viaducts to Madgaon',
    tag: 'Scenic',
    center: [73.55, 16.5],
    zoom: 7.4,
    pitch: 48,
    bearing: 16,
    accentFrom: '#064e3b',
    accentTo: '#f97316',
    highlightTrain: '22229',
  },
  {
    id: 'mumbai-motion',
    title: 'Mumbai in motion',
    subtitle: 'Dense suburban EMUs & trunk departures',
    tag: 'Metro Pulse',
    center: [72.86, 19.08],
    zoom: 10.6,
    pitch: 50,
    bearing: -20,
    accentFrom: '#312e81',
    accentTo: '#f43f5e',
    highlightTrain: '20901',
  },
  {
    id: 'beyond-mysuru',
    title: 'Beyond Mysuru',
    subtitle: 'Deccan plateau expressway to Chennai',
    tag: 'Vande Bharat',
    center: [77.15, 12.65],
    zoom: 8.6,
    pitch: 45,
    bearing: 65,
    accentFrom: '#4c1d95',
    accentTo: '#3b82f6',
    highlightTrain: '20607',
  },
];

export const ASK_SUGGESTIONS = [
  'Fastest train in India right now',
  'Fastest train in Goa right now',
  'Vande Bharat trains in Maharashtra',
  'How many trains are near Bengaluru?',
  'Rajdhani trains running now',
  'Longest routes across India',
];

export interface MysteryClue {
  code: string;
  name: string;
  state: string;
  zone: string;
  hint1: string;
  hint2: string;
  description: string;
  palette: [string, string, string];
  platforms: number;
  river?: boolean;
}

export const MYSTERY_STATIONS: MysteryClue[] = [
  {
    code: 'HWH',
    name: 'Howrah Junction',
    state: 'West Bengal',
    zone: 'ER',
    hint1: 'It sits directly beside a famous eastern river opposite India’s oldest steel cantilever bridge.',
    hint2: 'With 23 platforms, it is India’s oldest and largest railway station complex (opened 1854).',
    description: 'Twin-shed crimson brick terminus angled toward a wide riverfront and massive urban bridge.',
    palette: ['#7f1d1d', '#94a3b8', '#0284c7'],
    platforms: 23,
    river: true,
  },
  {
    code: 'CSMT',
    name: 'Chhatrapati Shivaji Maharaj Terminus',
    state: 'Maharashtra',
    zone: 'CR',
    hint1: 'This western terminal is a UNESCO World Heritage Site featuring Victorian Gothic domes.',
    hint2: 'Suburban Harbour & Main lines fan out beside an iconic 1888 stone landmark in Mumbai.',
    description: 'Fan of curved commuter tracks pouring into a grand central domed heritage building near the Arabian Sea.',
    palette: ['#92400e', '#cbd5e1', '#0ea5e9'],
    platforms: 18,
  },
  {
    code: 'NDLS',
    name: 'New Delhi',
    state: 'Delhi',
    zone: 'NR',
    hint1: 'Nearly every Rajdhani corridor across India originates or terminates at this northern hub.',
    hint2: 'Flanked by Ajmeri Gate on one side and Paharganj on the other, with 16 parallel platforms.',
    description: 'Sixteen crisp parallel tracks slicing straight north-south through dense capital street grids.',
    palette: ['#1e3a8a', '#e2e8f0', '#475569'],
    platforms: 16,
  },
  {
    code: 'MAO',
    name: 'Madgaon Junction',
    state: 'Goa',
    zone: 'KR',
    hint1: 'The operational nerve center of the Konkan Railway surrounded by lush palm ridges.',
    hint2: 'Located in South Goa, it connects Mumbai CSMT Vande Bharat services southward to Kerala.',
    description: 'Green coastal foothills curving around a compact junction yard lined with red-tiled roofs.',
    palette: ['#065f46', '#fde68a', '#0284c7'],
    platforms: 6,
  },
  {
    code: 'MAS',
    name: 'MGR Chennai Central',
    state: 'Tamil Nadu',
    zone: 'SR',
    hint1: 'Its iconic red-brick Indo-Saracenic clock tower welcomes trains from the Coromandel coast.',
    hint2: 'Origin of South India’s Vande Bharat corridor running west to Bengaluru and Mysuru.',
    description: 'Bright terracotta terminal complex facing a bustling boulevard beside the Bay of Bengal.',
    palette: ['#991b1b', '#fed7aa', '#0369a1'],
    platforms: 17,
  },
  {
    code: 'NGP',
    name: 'Nagpur Junction',
    state: 'Maharashtra',
    zone: 'CR',
    hint1: 'Known for the legendary Diamond Crossing where north–south and east–west trunk lines intersect.',
    hint2: 'Located at the exact geographic Zero Mile center of India.',
    description: 'Symmetric steel yard radiating in four cardinal directions across dry central plains.',
    palette: ['#b45309', '#d6d3d1', '#64748b'],
    platforms: 8,
  },
];

export const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};
