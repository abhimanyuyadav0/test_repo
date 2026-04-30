/**
 * Fetch real proxies from Geonode free proxy API
 * Used when creating profiles - provides working proxies by default
 */

const COUNTRY_TO_ISO = {
  'United States': 'US',
  'United Kingdom': 'GB',
  'France': 'FR',
  'Germany': 'DE',
  'Japan': 'JP',
  'India': 'IN',
  'Australia': 'AU',
  'Singapore': 'SG',
  'Canada': 'CA',
  'Brazil': 'BR',
  'United Arab Emirates': 'AE',
  'South Korea': 'KR',
  'Netherlands': 'NL',
  'Mexico': 'MX',
  'Russia': 'RU',
  'China': 'CN',
  'Hong Kong': 'HK',
};

const GEONODE_API = 'https://proxylist.geonode.com/api/proxy-list';

/**
 * Fetch a random proxy for the given country (by full name e.g. "United States")
 * Returns { server: "http://ip:port" } or null on failure
 */
export async function fetchProxyForCountry(countryName) {
  const code = COUNTRY_TO_ISO[countryName] || countryName?.slice(0, 2)?.toUpperCase();
  if (!code) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `${GEONODE_API}?limit=5&page=1&country=${code}&sort_by=lastChecked&sort_type=desc`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;

    const json = await res.json();
    const list = json?.data;
    if (!Array.isArray(list) || list.length === 0) return null;

    const proxy = list[Math.floor(Math.random() * list.length)];
    const protocol = proxy.protocols?.[0] || 'http';
    const port = proxy.port || 80;
    const server = `${protocol}://${proxy.ip}:${port}`;

    return { server };
  } catch {
    return null;
  }
}
