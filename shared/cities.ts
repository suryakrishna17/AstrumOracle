export interface CityPreset {
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  timezone?: string;
}

export const CITY_PRESETS: CityPreset[] = [
  { name: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Bengaluru', country: 'India', latitude: 12.9716, longitude: 77.5946, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Chennai', country: 'India', latitude: 13.0827, longitude: 80.2707, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Kolkata', country: 'India', latitude: 22.5726, longitude: 88.3639, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Hyderabad', country: 'India', latitude: 17.385, longitude: 78.4867, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Pune', country: 'India', latitude: 18.5204, longitude: 73.8567, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Ahmedabad', country: 'India', latitude: 23.0225, longitude: 72.5714, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Jaipur', country: 'India', latitude: 26.9124, longitude: 75.7873, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Lucknow', country: 'India', latitude: 26.8467, longitude: 80.9462, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Patna', country: 'India', latitude: 25.5941, longitude: 85.1376, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Varanasi', country: 'India', latitude: 25.3176, longitude: 82.9739, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Ballia', admin1: 'Uttar Pradesh', country: 'India', latitude: 25.7584, longitude: 84.1489, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Chandigarh', country: 'India', latitude: 30.7333, longitude: 76.7794, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Kochi', country: 'India', latitude: 9.9312, longitude: 76.2673, timezoneOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { name: 'Kathmandu', country: 'Nepal', latitude: 27.7172, longitude: 85.324, timezoneOffsetHours: 5.75, timezone: 'Asia/Kathmandu' },
  { name: 'London', country: 'UK', latitude: 51.5072, longitude: -0.1276, timezoneOffsetHours: 0, timezone: 'Europe/London' },
  { name: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.006, timezoneOffsetHours: -5, timezone: 'America/New_York' },
  { name: 'Los Angeles', country: 'USA', latitude: 34.0522, longitude: -118.2437, timezoneOffsetHours: -8, timezone: 'America/Los_Angeles' },
  { name: 'Chicago', country: 'USA', latitude: 41.8781, longitude: -87.6298, timezoneOffsetHours: -6, timezone: 'America/Chicago' },
  { name: 'San Francisco', country: 'USA', latitude: 37.7749, longitude: -122.4194, timezoneOffsetHours: -8, timezone: 'America/Los_Angeles' },
  { name: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, timezoneOffsetHours: -5, timezone: 'America/Toronto' },
  { name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezoneOffsetHours: 1, timezone: 'Europe/Paris' },
  { name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405, timezoneOffsetHours: 1, timezone: 'Europe/Berlin' },
  { name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, timezoneOffsetHours: 9, timezone: 'Asia/Tokyo' },
  { name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezoneOffsetHours: 8, timezone: 'Asia/Singapore' },
  { name: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, timezoneOffsetHours: 4, timezone: 'Asia/Dubai' },
  { name: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timezoneOffsetHours: 10, timezone: 'Australia/Sydney' },
];

/**
 * Computes the UTC offset in decimal hours (e.g. 5.5, -4, 5.75) for an IANA timezone
 * on a specific date/time, automatically respecting historical DST rules.
 */
export function resolveTimezoneOffsetHours(
  timeZone: string,
  dateStr: string = '2000-01-01',
  timeStr: string = '12:00',
): number {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [hh, mm] = timeStr.split(':').map(Number);
    const probe = new Date(Date.UTC(y || 2000, (m || 1) - 1, d || 1, hh || 12, mm || 0));
    const part = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(probe)
      .find((p) => p.type === 'timeZoneName')?.value;

    if (!part || part === 'GMT' || part === 'UTC') return 0;
    const match = part.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const hours = Number(match[2]);
    const mins = Number(match[3] || 0);
    return Number((sign * (hours + mins / 60)).toFixed(2));
  } catch {
    return 0;
  }
}
