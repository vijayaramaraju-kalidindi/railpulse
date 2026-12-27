export type TrainCategory =
  | 'vande_bharat'
  | 'rajdhani'
  | 'shatabdi'
  | 'express'
  | 'passenger'
  | 'suburban'
  | 'special'
  | 'parcel';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Station {
  code: string;
  name: string;
  hi?: string;
  state: string;
  zone: string;
  lat: number;
  lon: number;
  services: number;
  tier: 1 | 2 | 3;
  story?: string;
}

export interface TrainStop {
  code: string;
  name: string;
  arrMin: number | null;
  depMin: number | null;
  day: number;
  frac: number;
  distKm: number;
  pf: number;
}

export interface Train {
  number: string;
  name: string;
  category: TrainCategory;
  zone: string;
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  depMin: number;
  durMin: number;
  distanceKm: number;
  avgSpeed: number;
  maxSpeed: number;
  classes: string[];
  returnTrain: string;
  coords: [number, number][];
  stops: TrainStop[];
}

export interface LiveTrainState {
  number: string;
  active: boolean;
  lon: number;
  lat: number;
  heading: number;
  speedKmh: number;
  delayMin: number;
  progress: number;
  status: 'running' | 'halted' | 'upcoming' | 'completed';
  nextStop: TrainStop | null;
  prevStop: TrainStop | null;
  etaNextMin: number | null;
  coordIndex: number;
}

export interface DatasetMeta {
  generatedAt: string;
  source: string;
  totalSourceStations: number;
  totalSourceTrains: number;
  exportedStations: number;
  exportedTrains: number;
  vandeBharatAdded: number;
  categoryCounts: Partial<Record<TrainCategory, number>>;
  hasRealSchedules: boolean;
}

export interface FilterState {
  categories: TrainCategory[];
  movingOnly: boolean;
  minSpeed: number;
}

export interface MapLayerState {
  railNetwork: boolean;
  stations: boolean;
  delayHalos: boolean;
  placeNames: boolean;
  terrain: boolean;
  buildings3d: boolean;
}

export interface PassportJourney {
  id: string;
  trainNumber: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  date: string;
  distanceKm: number;
  travelClass: string;
}

export interface ScenicStory {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  accentFrom: string;
  accentTo: string;
  highlightTrain?: string;
}

export interface StationBoardRow {
  trainNumber: string;
  trainName: string;
  category: TrainCategory;
  eventType: 'dep' | 'arr' | 'pass';
  scheduledMin: number;
  estimatedMin: number;
  delayMin: number;
  pf: number;
  statusLabel: string;
  relMin: number;
  originCode: string;
  destCode: string;
}

export interface AskMapResult {
  query: string;
  title: string;
  subtitle: string;
  count: number;
  highlightBadge?: string;
  trains: Train[];
  stations?: Station[];
  focusCenter?: [number, number];
  focusZoom?: number;
}

export interface SavedItems {
  trains: string[];
  stations: string[];
}

export type ExplorerTab = 'explore' | 'nearby' | 'saved';

export type SelectedEntity =
  | { type: 'train'; number: string }
  | { type: 'station'; code: string }
  | { type: 'between'; fromCode?: string; toCode?: string }
  | { type: 'ask'; query: string }
  | { type: 'passport' }
  | { type: 'mystery' }
  | { type: 'search' }
  | null;
