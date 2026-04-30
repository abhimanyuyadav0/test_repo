/**
 * Fetch IP and location
 * - If clientIp provided (and not local): geocode that IP
 * - Else: fetch server's public IP and location
 * Uses ipapi.co and ip-api.com as fallback (no API key needed)
 */
function isPrivateOrLocal(ip) {
  if (!ip || typeof ip !== 'string') return true;
  const s = ip.replace(/^::ffff:/i, '');
  return s === '127.0.0.1' || s === '::1' || s === 'localhost'
    || s.startsWith('192.168.') || s.startsWith('10.') || s.startsWith('172.');
}

export async function fetchIpAndLocation(clientIp = null) {
  const useClientIp = clientIp && !isPrivateOrLocal(clientIp);
  const ipToFetch = useClientIp ? clientIp : null;

  // Try ipapi.co first
  try {
    const url = ipToFetch
      ? `https://ipapi.co/${ipToFetch}/json/`
      : 'https://ipapi.co/json/';
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    if (data.error) throw new Error(data.reason || data.error);
    const location = [data.city, data.region, data.country_name].filter(Boolean).join(', ');
    return {
      ip: data.ip || ipToFetch || clientIp || null,
      location: location || null,
    };
  } catch {
    // Fallback: ip-api.com (returns "query" for IP)
    try {
      const url = ipToFetch
        ? `http://ip-api.com/json/${ipToFetch}?fields=status,query,city,regionName,country`
        : 'http://ip-api.com/json?fields=status,query,city,regionName,country';
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      if (data.status !== 'success') return { ip: null, location: null };
      const location = [data.city, data.regionName, data.country].filter(Boolean).join(', ');
      return {
        ip: data.query || ipToFetch || clientIp || null,
        location: location || null,
      };
    } catch {
      return { ip: clientIp || ipToFetch || null, location: null };
    }
  }
}
