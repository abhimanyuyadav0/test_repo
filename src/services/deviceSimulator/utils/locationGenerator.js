/**
 * Generates consistent geo (location, IP) per profile
 * Same deviceId = same location; different deviceId = different location
 * Used so GA and similar services see each profile as a user in that location
 */

const LOCATIONS = [
  { city: 'New York', country: 'United States', lat: 40.7128, lng: -74.0060, timezone: 'America/New_York', ipPrefix: [104, 28] },
  { city: 'Los Angeles', country: 'United States', lat: 34.0522, lng: -118.2437, timezone: 'America/Los_Angeles', ipPrefix: [104, 28] },
  { city: 'London', country: 'United Kingdom', lat: 51.5074, lng: -0.1278, timezone: 'Europe/London', ipPrefix: [5, 62] },
  { city: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris', ipPrefix: [5, 62] },
  { city: 'Berlin', country: 'Germany', lat: 52.5200, lng: 13.4050, timezone: 'Europe/Berlin', ipPrefix: [5, 62] },
  { city: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo', ipPrefix: [110, 234] },
  { city: 'Mumbai', country: 'India', lat: 19.0760, lng: 72.8777, timezone: 'Asia/Kolkata', ipPrefix: [103, 21] },
  { city: 'Sydney', country: 'Australia', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney', ipPrefix: [1, 0] },
  { city: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore', ipPrefix: [103, 21] },
  { city: 'Toronto', country: 'Canada', lat: 43.6532, lng: -79.3832, timezone: 'America/Toronto', ipPrefix: [104, 28] },
  { city: 'São Paulo', country: 'Brazil', lat: -23.5505, lng: -46.6333, timezone: 'America/Sao_Paulo', ipPrefix: [177, 55] },
  { city: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708, timezone: 'Asia/Dubai', ipPrefix: [5, 62] },
  { city: 'Seoul', country: 'South Korea', lat: 37.5665, lng: 126.9780, timezone: 'Asia/Seoul', ipPrefix: [110, 234] },
  { city: 'Amsterdam', country: 'Netherlands', lat: 52.3676, lng: 4.9041, timezone: 'Europe/Amsterdam', ipPrefix: [5, 62] },
  { city: 'Mexico City', country: 'Mexico', lat: 19.4326, lng: -99.1332, timezone: 'America/Mexico_City', ipPrefix: [177, 55] },
];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * Generate a deterministic simulated IP for the location
 * Format: prefix[0].prefix[1].(hash%256).(hash2%256)
 */
function generateSimulatedIp(location, deviceId) {
  const h1 = hashString(deviceId + 'ip1');
  const h2 = hashString(deviceId + 'ip2');
  const [a, b] = location.ipPrefix;
  return `${a}.${b}.${h1 % 256}.${h2 % 256}`;
}

/**
 * Generate geo for a profile - same deviceId always returns same geo
 */
export function generateGeo(deviceId) {
  const idx = hashString(deviceId) % LOCATIONS.length;
  const loc = LOCATIONS[idx];
  const location = `${loc.city}, ${loc.country}`;
  const simulatedIp = generateSimulatedIp(loc, deviceId);
  return {
    latitude: loc.lat,
    longitude: loc.lng,
    city: loc.city,
    country: loc.country,
    timezone: loc.timezone,
    location,
    simulatedIp,
  };
}
