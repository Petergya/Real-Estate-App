import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { requiredEnv } from '../_shared/http.ts';

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  published_at: string;
  updated_at: string;
}

interface PropertyRow {
  id: string;
  title: string;
  location: { city?: string; state?: string } | null;
  price: { usd?: number; ngn?: number } | null;
  property_type: string;
  images: unknown;
  created_at: string;
  updated_at: string;
}

interface ExchangeRateRow {
  rate: number | string;
  fetched_at: string;
}

interface DailyRate {
  rate: number;
  date: Date;
  day: string;
}

interface FeedItem {
  date: Date;
  xml: string;
}

function escapeXml(value: unknown) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function validDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function formatPrice(value: unknown, currency: 'NGN' | 'USD') {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 'Price unavailable';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
}

function imageMimeType(imageUrl: string) {
  const pathname = new URL(imageUrl).pathname.toLowerCase();
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  if (pathname.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

function makeItem(input: {
  title: string;
  link: string;
  description: string;
  date: Date;
  guid: string;
  enclosure?: { url: string; type: string };
}) {
  const enclosure = input.enclosure
    ? `<enclosure url="${escapeXml(input.enclosure.url)}" length="0" type="${escapeXml(input.enclosure.type)}" />`
    : '';
  return {
    date: input.date,
    xml: [
      '<item>',
      `<title>${escapeXml(input.title)}</title>`,
      `<link>${escapeXml(input.link)}</link>`,
      `<description>${escapeXml(input.description)}</description>`,
      `<pubDate>${input.date.toUTCString()}</pubDate>`,
      `<guid isPermaLink="false">${escapeXml(input.guid)}</guid>`,
      enclosure,
      '</item>',
    ].filter(Boolean).join(''),
  };
}

function sha256(value: string) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
}

async function createEtag(value: string) {
  const digest = new Uint8Array(await sha256(value));
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `"sha256-${hash}"`;
}

function feedResponseHeaders(etag: string, lastModified: string) {
  return {
    'Content-Type': 'application/rss+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=600',
    'Last-Modified': lastModified,
    ETag: etag,
  };
}

Deno.serve(async (request) => {
  if (request.method !== 'GET') {
    return new Response('Method not allowed.', { status: 405 });
  }

  try {
    const rawSiteUrl = requiredEnv('SITE_URL');
    const parsedSiteUrl = new URL(rawSiteUrl);
    if (!['http:', 'https:'].includes(parsedSiteUrl.protocol)) {
      throw new Error('SITE_URL must use HTTP or HTTPS.');
    }
    const siteUrl = parsedSiteUrl.toString().replace(/\/+$/, '');
    const supabaseUrl = requiredEnv('SUPABASE_URL').replace(/\/+$/, '');
    const client = createClient(
      supabaseUrl,
      requiredEnv('SUPABASE_SERVICE_ROLE_KEY'),
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const [announcementsResult, propertiesResult, exchangeRateResult] = await Promise.all([
      client
        .from('announcements')
        .select('id,title,body,published_at,updated_at')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(20),
      client
        .from('properties')
        .select('id,title,location,price,property_type,images,created_at,updated_at')
        .eq('approval_status', 'approved')
        .order('created_at', { ascending: false })
        .limit(20),
      client
        .from('exchange_rates')
        .select('rate,fetched_at')
        .eq('base_currency', 'USD')
        .eq('target_currency', 'NGN')
        .gte('fetched_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .order('fetched_at', { ascending: false })
        .limit(3000),
    ]);

    if (announcementsResult.error) throw announcementsResult.error;
    if (propertiesResult.error) throw propertiesResult.error;
    if (exchangeRateResult.error) throw exchangeRateResult.error;

    const announcements = (announcementsResult.data || []) as AnnouncementRow[];
    const properties = (propertiesResult.data || []) as PropertyRow[];
    const exchangeRateRows = (exchangeRateResult.data || []) as ExchangeRateRow[];
    const items: FeedItem[] = [];
    const sourceModifiedDates: Date[] = [];

    announcements.forEach((announcement) => {
      const date = validDate(announcement.published_at);
      if (!date) return;
      const updatedAt = validDate(announcement.updated_at);
      if (updatedAt) sourceModifiedDates.push(updatedAt);
      items.push(makeItem({
        title: announcement.title,
        link: `${siteUrl}/news#announcement-${encodeURIComponent(announcement.id)}`,
        description: announcement.body,
        date,
        guid: `announcement-${announcement.id}`,
      }));
    });

    properties.forEach((property) => {
      const date = validDate(property.created_at);
      if (!date) return;
      const updatedAt = validDate(property.updated_at);
      if (updatedAt) sourceModifiedDates.push(updatedAt);
      const location = [property.location?.city, property.location?.state].filter(Boolean).join(', ');
      const price = `${formatPrice(property.price?.ngn, 'NGN')} / ${formatPrice(property.price?.usd, 'USD')}`;
      const description = [
        `Location: ${location || 'Not specified'}`,
        `Price: ${price}`,
        `Property type: ${property.property_type}`,
      ].join(' | ');
      const rawImage = Array.isArray(property.images)
        ? property.images.find((image): image is string => typeof image === 'string' && image.trim() !== '')
        : undefined;
      let enclosure: { url: string; type: string } | undefined;
      if (rawImage) {
        try {
          const imageUrl = new URL(rawImage, `${siteUrl}/`).toString();
          if (!['http:', 'https:'].includes(new URL(imageUrl).protocol)) {
            throw new Error('Listing image URL must use HTTP or HTTPS.');
          }
          enclosure = { url: imageUrl, type: imageMimeType(imageUrl) };
        } catch (error) {
          console.error('Skipping invalid listing image URL in RSS feed.', error);
        }
      }

      items.push(makeItem({
        title: property.title,
        link: `${siteUrl}/property/${encodeURIComponent(property.id)}`,
        description,
        date,
        guid: `property-${property.id}`,
        enclosure,
      }));
    });

    const dailyRates = new Map<string, DailyRate>();
    exchangeRateRows.forEach((row) => {
      const rate = Number(row.rate);
      const date = validDate(row.fetched_at);
      if (!Number.isFinite(rate) || rate <= 0 || !date) return;
      const day = date.toISOString().slice(0, 10);
      if (!dailyRates.has(day)) dailyRates.set(day, { rate, date, day });
    });

    const dailyRateItems = Array.from(dailyRates.values());
    dailyRateItems.forEach(({ rate, date, day }) => {
      sourceModifiedDates.push(date);
      const approximateRate = rate.toLocaleString('en-NG', { maximumFractionDigits: 2 });
      const rateText = `USD/NGN approximately ${approximateRate} as of ${date.toUTCString()} (estimate)`;
      items.push(makeItem({
        title: 'Daily rate update',
        link: `${siteUrl}/news#daily-rate-update`,
        description: rateText,
        date,
        guid: `daily-rate-update-${day}`,
      }));
    });

    let channelDescription = 'Latest announcements and approved property listings from Habixa Properties.';
    const latestRate = dailyRateItems[0];
    if (latestRate) {
      const approximateRate = latestRate.rate.toLocaleString('en-NG', { maximumFractionDigits: 2 });
      channelDescription = `${channelDescription} USD/NGN approximately ${approximateRate} as of ${latestRate.date.toUTCString()} (estimate).`;
    } else {
      channelDescription = `${channelDescription} USD/NGN rate unavailable.`;
    }

    items.sort((first, second) => second.date.getTime() - first.date.getTime());
    const lastBuildDate = sourceModifiedDates.reduce(
      (latest, date) => date.getTime() > latest.getTime() ? date : latest,
      items[0]?.date || new Date(),
    );
    const lastModified = lastBuildDate.toUTCString();
    const selfUrl = `${supabaseUrl}/functions/v1/rss-feed`;
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '<channel>',
      '<title>Habixa Properties News &amp; Updates</title>',
      `<link>${escapeXml(`${siteUrl}/`)}</link>`,
      `<description>${escapeXml(channelDescription)}</description>`,
      '<language>en</language>',
      `<lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>`,
      '<ttl>10</ttl>',
      `<atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`,
      ...items.map((item) => item.xml),
      '</channel>',
      '</rss>',
    ].join('');
    const etag = await createEtag(xml);
    const headers = feedResponseHeaders(etag, lastModified);
    const ifNoneMatch = request.headers.get('if-none-match');
    const etagMatches = ifNoneMatch?.split(',').some((value) => value.trim() === '*' || value.trim() === etag);
    const ifModifiedSince = request.headers.get('if-modified-since');
    const notModifiedSince = ifModifiedSince
      ? Number.isFinite(Date.parse(ifModifiedSince))
        && Math.floor(lastBuildDate.getTime() / 1000) * 1000 <= Date.parse(ifModifiedSince)
      : false;

    if (etagMatches || (!ifNoneMatch && notModifiedSince)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(xml, { headers });
  } catch (error) {
    console.error('RSS feed generation failed.', error);
    return new Response('RSS feed temporarily unavailable.', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
});
