/**
 * Fetch sitemap.xml and extract all URLs
 * Handles sitemap index (nested sitemaps) and urlset
 */
const LOC_REGEX = /<loc[^>]*>([^<]+)<\/loc>/gi;

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DeviceSimulator/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  return res.text();
}

function extractUrls(xml) {
  const urls = [];
  let m;
  LOC_REGEX.lastIndex = 0;
  while ((m = LOC_REGEX.exec(xml)) !== null) {
    urls.push(m[1].trim());
  }
  return urls;
}

function isSitemapIndex(xml) {
  return /<sitemapindex/i.test(xml) || /<sitemap\s/i.test(xml);
}

export async function extractAllUrls(baseUrl) {
  const origin = new URL(baseUrl).origin;
  const candidates = [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/sitemap-index.xml`];
  let xml;
  let sitemapUrl;

  for (const url of candidates) {
    try {
      xml = await fetchText(url);
      sitemapUrl = url;
      break;
    } catch {
      continue;
    }
  }
  if (!xml) throw new Error('No sitemap found');

  const fetchedSitemaps = new Set();
  const pageUrls = new Set();
  const toFetch = [{ url: sitemapUrl, xml }];

  while (toFetch.length > 0) {
    const { url, xml: xmlContent } = toFetch.shift();
    if (fetchedSitemaps.has(url)) continue;
    fetchedSitemaps.add(url);

    const urls = extractUrls(xmlContent);

    if (isSitemapIndex(xmlContent)) {
      for (const u of urls) {
        if (u.endsWith('.xml') && !fetchedSitemaps.has(u)) {
          try {
            const childXml = await fetchText(u);
            toFetch.push({ url: u, xml: childXml });
          } catch (err) {
            console.error(`Sitemap fetch failed: ${u}`, err.message);
          }
        }
      }
    } else {
      for (const u of urls) {
        if (!u.endsWith('.xml')) pageUrls.add(u);
      }
    }
  }

  return [...pageUrls].sort();
}
