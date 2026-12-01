import crypto from 'crypto';
import {
  RAW_NEWSAPI_ARTICLES,
  RAW_GNEWS_ARTICLES,
  EXTRA_CATEGORY_ARTICLES,
} from '../data/fallbackArticles.js';

const CATEGORY_MAP = {
  Tech: { newsapi: 'technology', gnews: 'technology' },
  Finance: { newsapi: 'business', gnews: 'business' },
  Global: { newsapi: 'general', gnews: 'world' },
  Sports: { newsapi: 'sports', gnews: 'sports' },
  Politics: { newsapi: 'general', gnews: 'nation' },
  Business: { newsapi: 'business', gnews: 'business' },
  Lifestyle: { newsapi: 'general', gnews: 'general' },
  Travel: { newsapi: 'general', gnews: 'world' },
  Entertainment: { newsapi: 'entertainment', gnews: 'entertainment' },
  Science: { newsapi: 'science', gnews: 'science' },
  Health: { newsapi: 'health', gnews: 'health' },
};

export const VALID_CATEGORIES = [
  'All',
  'Tech',
  'Finance',
  'Global',
  'Sports',
  'Politics',
  'Business',
  'Lifestyle',
  'Travel',
  'Entertainment',
  'Science',
  'Health',
];

const TRENDING_HASHTAGS = [
  { tag: '#OpenWeightAI', category: 'Tech', engagements: '28,500' },
  { tag: '#ASEANClimate', category: 'Politics', engagements: '21,300' },
  { tag: '#RatePause2026', category: 'Finance', engagements: '18,700' },
  { tag: '#PerovskiteSolar', category: 'Science', engagements: '14,900' },
  { tag: '#NightTrainsEU', category: 'Travel', engagements: '11,650' },
];

const feedCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_INFINITE_ITEMS = 240;

function createStableId(urlOrTitle) {
  return crypto.createHash('sha1').update(String(urlOrTitle)).digest('hex').slice(0, 16);
}

function estimateReadTime(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.min(8, Math.ceil(words / 180) + 1));
}

function detectSentiment(text) {
  const lower = String(text || '').toLowerCase();
  const positiveSignals = [
    'surge', 'rebound', 'milestone', 'break', 'launch', 'gain',
    'cut emissions', 'slashing', 'rallied', 'maturity', 'resilience', 'expansion', 'surpass',
  ];
  const cautionSignals = ['warn', 'delay', 'risk', 'turmoil', 'decline', 'drop', 'crisis', 'shortage', 'bottleneck'];

  let score = 0;
  for (const w of positiveSignals) if (lower.includes(w)) score += 1;
  for (const w of cautionSignals) if (lower.includes(w)) score -= 1;

  if (score >= 1) return 'Constructive';
  if (score <= -1) return 'Cautious';
  return 'Analytical';
}

const CATEGORY_CONTEXT = {
  Tech: {
    backdrop:
      'Across enterprise engineering and developer platforms, teams are re-evaluating architecture trade-offs around latency, local-first reliability, and infrastructure efficiency.',
    outlook:
      'Analysts expect early adopters to publish production benchmarks over the next two quarters as tooling ecosystems standardize around open specifications.',
  },
  Finance: {
    backdrop:
      'Institutional desks and household allocators alike are recalibrating positioning as interest-rate expectations, capital expenditure cycles, and cross-border liquidity shift.',
    outlook:
      'Market strategists will be watching upcoming central bank minutes, quarterly guidance, and sovereign yield spreads for confirmation of the trend.',
  },
  Global: {
    backdrop:
      'Regional policymakers, multilateral lenders, and municipal planners are increasingly pairing long-term climate resilience with cross-border infrastructure investment.',
    outlook:
      'Implementation milestones over the coming year will test whether pooled financing and regulatory alignment can scale smoothly across partner regions.',
  },
  Sports: {
    backdrop:
      'Front offices and coaching staffs are combining live biomechanical telemetry with spatial analytics to gain marginal advantages across grueling regular-season schedules.',
    outlook:
      'Supporters and league officials will track how these tactical adjustments hold up under postseason pressure and broadcast scrutiny.',
  },
  Politics: {
    backdrop:
      'Lawmakers and policy analysts note that cross-party consensus on infrastructure and regulatory modernization has become a decisive factor in accelerating implementation.',
    outlook:
      'Committee hearings and bilateral working groups over the next quarter will determine the final enforcement rules and funding allocations.',
  },
  Business: {
    backdrop:
      'Operations leaders are balancing supply-chain resilience with disciplined capital allocation, favoring modular systems and focused team cadences over legacy overhead.',
    outlook:
      'Industry benchmarks in the upcoming earnings cycle will clarify how quickly mid-market competitors adopt similar operating models.',
  },
  Lifestyle: {
    backdrop:
      'Cultural researchers point to a broader shift toward intentional routines, quieter neighborhood spaces, and healthier boundaries around always-on digital feeds.',
    outlook:
      'Designers and hospitality operators expect demand for calm, analog-friendly experiences to keep expanding well into next year.',
  },
  Travel: {
    backdrop:
      'Transit agencies and eco-tourism boards are investing in rail modernization and lower-emission corridors to meet surging demand for slower, scenic journeys.',
    outlook:
      'Peak-season booking data and cross-border ticketing integration will shape route expansions across major corridors.',
  },
  Entertainment: {
    backdrop:
      'Independent creators and distribution platforms are finding stronger global audiences by pairing regional authenticity with elevated production craft.',
    outlook:
      'Festival acquisitions and streaming performance over the coming months will signal how widely distributors back similar slates.',
  },
  Science: {
    backdrop:
      'Research consortia are bridging laboratory breakthroughs and field-scale deployment by prioritizing durability, open datasets, and reproducible validation.',
    outlook:
      'Peer-reviewed follow-up studies and pilot manufacturing runs will establish commercial readiness timelines.',
  },
  Health: {
    backdrop:
      'Clinicians and public-health researchers are increasingly pairing continuous biometric monitoring with preventative, community-level care programs.',
    outlook:
      'Longitudinal outcome studies and regulatory transparency guidelines will guide broader clinical adoption.',
  },
};

function cleanContent(rawContent, description, meta = {}) {
  const base = (rawContent || description || '').replace(/\[\+\d+\s*chars\]$/i, '').trim();
  const paragraphs = [];

  if (base) paragraphs.push(base);

  if (base.length < 750) {
    const cat = CATEGORY_CONTEXT[meta.category] || CATEGORY_CONTEXT.Global;
    paragraphs.push(
      `${cat.backdrop} Reporting from ${meta.sourceName || 'the editorial desk'} underscores why "${meta.title || 'this development'}" is drawing close attention from sector specialists and decision-makers.`
    );
    paragraphs.push(
      `Key stakeholders point to practical execution details—including cost predictability, ecosystem compatibility, and measurable near-term outcomes—as the main factors separating durable shifts from short-lived headlines. ${meta.description ? `Specifically, ${meta.description.charAt(0).toLowerCase()}${meta.description.slice(1)}` : ''}`.trim()
    );
    paragraphs.push(
      `${cat.outlook} Follow-up dispatches from ${meta.author || meta.sourceName || 'correspondents'} will monitor early implementation metrics and stakeholder responses.`
    );
  }

  return paragraphs.join('\n\n');
}

export function normalizeNewsApiArticle(raw, category = 'Global') {
  const title = raw.title?.trim() || 'Untitled Report';
  const description = raw.description?.trim() || '';
  const resolvedCategory = raw._category || category;
  const sourceName = raw.source?.name || 'NewsAPI Wire';
  const author = raw.author || sourceName || 'Editorial Desk';
  const content = cleanContent(raw.content, description, {
    title,
    description,
    category: resolvedCategory,
    sourceName,
    author,
  });

  return {
    id: createStableId(raw.url || title),
    title,
    description,
    content,
    url: raw.url || '',
    imageUrl: raw.urlToImage || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=900&q=80',
    sourceName,
    provider: raw._provider || 'NewsAPI',
    category: resolvedCategory,
    author,
    publishedAt: raw.publishedAt || new Date().toISOString(),
    readTimeMinutes: estimateReadTime(content),
    sentiment: detectSentiment(`${title} ${description}`),
  };
}

export function normalizeGNewsArticle(raw, category = 'Global') {
  const title = raw.title?.trim() || 'Untitled Report';
  const description = raw.description?.trim() || '';
  const resolvedCategory = raw._category || category;
  const sourceName = raw.source?.name || 'GNews Wire';
  const author = raw.author || sourceName || 'Correspondent';
  const content = cleanContent(raw.content, description, {
    title,
    description,
    category: resolvedCategory,
    sourceName,
    author,
  });

  return {
    id: createStableId(raw.url || title),
    title,
    description,
    content,
    url: raw.url || '',
    imageUrl: raw.image || 'https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=900&q=80',
    sourceName,
    provider: raw._provider || 'GNews',
    category: resolvedCategory,
    author,
    publishedAt: raw.publishedAt || new Date().toISOString(),
    readTimeMinutes: estimateReadTime(content),
    sentiment: detectSentiment(`${title} ${description}`),
  };
}

async function fetchFromNewsApi(category) {
  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) return [];

  const apiCategory = CATEGORY_MAP[category]?.newsapi || 'general';
  const endpoint = `https://newsapi.org/v2/top-headlines?language=en&category=${apiCategory}&pageSize=15&apiKey=${apiKey}`;

  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.articles)) return [];
    return data.articles
      .filter((a) => a.title && a.title !== '[Removed]')
      .map((a) => normalizeNewsApiArticle(a, category === 'All' ? 'Global' : category));
  } catch (err) {
    console.warn(`[Aggregator] NewsAPI fetch skipped: ${err.message}`);
    return [];
  }
}

async function fetchFromGNews(category) {
  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) return [];

  const apiCategory = CATEGORY_MAP[category]?.gnews || 'general';
  const endpoint = `https://gnews.io/api/v4/top-headlines?lang=en&category=${apiCategory}&max=10&apikey=${apiKey}`;

  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.articles)) return [];
    return data.articles.map((a) => normalizeGNewsArticle(a, category === 'All' ? 'Global' : category));
  } catch (err) {
    console.warn(`[Aggregator] GNews fetch skipped: ${err.message}`);
    return [];
  }
}

function getAllNormalizedFallback() {
  const normalizedNewsApi = RAW_NEWSAPI_ARTICLES.map((a) => normalizeNewsApiArticle(a, a._category));
  const normalizedGNews = RAW_GNEWS_ARTICLES.map((a) => normalizeGNewsArticle(a, a._category));
  const normalizedExtra = EXTRA_CATEGORY_ARTICLES.map((a) =>
    a._provider === 'GNews'
      ? normalizeGNewsArticle({ ...a, image: a.urlToImage }, a._category)
      : normalizeNewsApiArticle(a, a._category)
  );
  return [...normalizedNewsApi, ...normalizedGNews, ...normalizedExtra];
}

function deduplicateArticles(articles) {
  const seen = new Set();
  const result = [];
  for (const article of articles) {
    const key = article.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(article);
  }
  return result;
}

/**
 * Generates archive-edition slices by explicit offset & limit so infinite scroll
 * never skips or duplicates items across variable batch sizes.
 */
function buildPaginatedSlice(items, offset, limit) {
  if (items.length === 0) {
    return { articles: [], hasMore: false };
  }

  const result = [];
  for (let i = 0; i < limit; i++) {
    const globalIdx = offset + i;
    if (globalIdx >= MAX_INFINITE_ITEMS) break;

    const base = items[globalIdx % items.length];
    const cycle = Math.floor(globalIdx / items.length);

    if (cycle === 0) {
      result.push(base);
    } else {
      const shiftedDate = new Date(new Date(base.publishedAt).getTime() - cycle * 6 * 3600 * 1000).toISOString();
      result.push({
        ...base,
        id: `${base.id}-ed${cycle}`,
        publishedAt: shiftedDate,
        title: `${base.title} — Edition #${cycle + 1}`,
      });
    }
  }

  return {
    articles: result,
    hasMore: offset + result.length < MAX_INFINITE_ITEMS,
  };
}

export async function getAggregatedFeed({
  category = 'All',
  page = 1,
  limit = 6,
  offset,
  search = '',
  tab = 'for-you',
}) {
  const safeCategory = VALID_CATEGORIES.includes(category) ? category : 'All';
  const cacheKey = safeCategory;

  let items;
  let providersUsed = [];
  const cached = feedCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    items = cached.items;
    providersUsed = cached.providersUsed;
  } else {
    const categoriesToFetch = safeCategory === 'All' ? ['Tech', 'Finance', 'Global', 'Sports'] : [safeCategory];
    const liveResults = [];

    if (process.env.NEWSAPI_KEY || process.env.GNEWS_API_KEY) {
      const fetches = categoriesToFetch.flatMap((cat) => [fetchFromNewsApi(cat), fetchFromGNews(cat)]);
      const settled = await Promise.all(fetches);
      for (const batch of settled) liveResults.push(...batch);
    }

    const allFallback = getAllNormalizedFallback();
    const categoryFallback =
      safeCategory === 'All'
        ? allFallback
        : allFallback.filter((item) => item.category.toLowerCase() === safeCategory.toLowerCase());

    const merged = deduplicateArticles([...liveResults, ...categoryFallback]).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    providersUsed = Array.from(new Set(merged.map((m) => m.provider)));
    items = merged;
    feedCache.set(cacheKey, { items, providersUsed, timestamp: Date.now() });
  }

  let ordered = [...items];
  if (tab === 'trending') {
    ordered.sort((a, b) => (b.sentiment === 'Constructive' ? 1 : 0) - (a.sentiment === 'Constructive' ? 1 : 0));
  } else if (tab === 'topics') {
    ordered.sort((a, b) => a.category.localeCompare(b.category));
  }

  let filtered = ordered;
  if (search.trim()) {
    const q = search.trim().replace(/^#/, '').toLowerCase();
    filtered = ordered.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(20, Number(limit) || 6));
  const safeOffset =
    offset !== undefined && offset !== null && offset !== ''
      ? Math.max(0, Number(offset) || 0)
      : (safePage - 1) * safeLimit;

  const { articles: paginated, hasMore } = search.trim()
    ? {
        articles: filtered.slice(safeOffset, safeOffset + safeLimit),
        hasMore: safeOffset + safeLimit < filtered.length,
      }
    : buildPaginatedSlice(filtered, safeOffset, safeLimit);

  const allStories = getAllNormalizedFallback().sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return {
    articles: paginated,
    pagination: {
      page: safePage,
      offset: safeOffset,
      limit: safeLimit,
      total: search.trim() ? filtered.length : MAX_INFINITE_ITEMS,
      hasMore,
    },
    sidebar: {
      latestNews: allStories.slice(0, 4),
      trendingHashtags: TRENDING_HASHTAGS,
    },
    meta: {
      category: safeCategory,
      categories: VALID_CATEGORIES,
      providers: providersUsed,
      liveApiActive: Boolean(process.env.NEWSAPI_KEY || process.env.GNEWS_API_KEY),
    },
  };
}
