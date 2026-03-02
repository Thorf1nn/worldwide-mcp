// === RSS / News ===
export interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  source?: string;
  category?: string;
  description?: string;
}

// === Vessel / AIS ===
export interface VesselData {
  mmsi: string;
  name?: string;
  lat: number;
  lon: number;
  speed?: number;
  course?: number;
  type?: string;
  flag?: string;
  destination?: string;
  lastSeen?: string;
}

// === Aviation / OpenSky ===
export interface FlightData {
  icao24: string;
  callsign?: string;
  originCountry?: string;
  lat?: number;
  lon?: number;
  altitude?: number;
  velocity?: number;
  heading?: number;
  onGround?: boolean;
  squawk?: string;
}

// === Earthquakes / USGS ===
export interface EarthquakeData {
  id: string;
  place: string;
  magnitude: number;
  depth: number;
  time: string;
  lat: number;
  lon: number;
  url: string;
  tsunami: boolean;
}

// === ACLED Conflicts ===
export interface ConflictEvent {
  event_id_cnty: string;
  event_date: string;
  event_type: string;
  sub_event_type?: string;
  actor1?: string;
  actor2?: string;
  country: string;
  admin1?: string;
  location?: string;
  latitude: number;
  longitude: number;
  fatalities?: number;
  notes?: string;
}

// === NASA FIRMS Fires ===
export interface FireData {
  latitude: number;
  longitude: number;
  brightness: number;
  confidence: string | number;
  acq_date: string;
  acq_time: string;
  satellite: string;
  frp?: number;
}

// === Polymarket ===
export interface PredictionMarket {
  id: string;
  title: string;
  slug?: string;
  probability?: number;
  volume?: number;
  category?: string;
  endDate?: string;
}

// === FRED Economic ===
export interface FredObservation {
  date: string;
  value: string;
}

export interface FredSeries {
  id: string;
  title: string;
  units: string;
  frequency: string;
  observations: FredObservation[];
}

// === Static data ===
export interface MilitaryBase {
  name: string;
  country: string;
  lat: number;
  lon: number;
  type?: string;
  branch?: string;
  operator?: string;
}

export interface UnderseaCable {
  name: string;
  landingPoints?: string[];
  lengthKm?: number;
  owners?: string[];
  rfsDate?: string;
}

export interface NuclearFacility {
  name: string;
  country: string;
  lat: number;
  lon: number;
  type?: string;
  status?: string;
  capacity?: string;
}
