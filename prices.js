const TICKERS = ['APP', 'CRM', 'DASH', 'RDDT', 'SPOT'];

const YAHOO_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; StructuredProductTracker/1.0)',
  'Accept': 'application/json,text/plain,*/*'
};

function pctFrom(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function firstTradingPointOnOrAfter(points, unixSeconds) {
  return points.find(p => p.t >= unixSeconds)?.c ?? null;
}

function tradingPointOnOrBefore(points, unixSeconds) {
  for (let i = points.length - 1; i >= 0; i -= 1) {
    if (points[i].t <= unixSeconds) return points[i].c;
  }
  return null;
}

function dateToUnixSeconds(dateString) {
  return Math.floor(new Date(`${dateString}T23:59:59Z`).getTime() / 1000);
}

async function fetchChart(symbol, range = '5y') {
  const url = `${YAHOO_BASE}/${encodeURIComponent(symbol)}?interval=1d&range=${range}`;
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) {
    throw new Error(`Yahoo request failed for ${symbol}: ${response.status}`);
  }
  const json = await response.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    const yahooError = json?.chart?.error?.description || 'No chart result returned';
    throw new Error(`${symbol}: ${yahooError}`);
  }
  return result;
}

function parseStockChart(ticker, result) {
  const closes = result?.indicators?.quote?.[0]?.close || [];
  const timestamps = result?.timestamp || [];
  const valid = closes
    .map((close, i) => ({ c: close, t: timestamps[i] }))
    .filter(x => Number.isFinite(x.c) && Number.isFinite(x.t));

  const n = valid.length;
  if (n === 0) throw new Error(`${ticker}: No valid prices found`);

  const current = Number.isFinite(result?.meta?.regularMarketPrice)
    ? result.meta.regularMarketPrice
    : valid[n - 1].c;

  const yearStart = Math.floor(new Date(new Date().getFullYear(), 0, 1).getTime() / 1000);
  const ytdPrice = firstTradingPointOnOrAfter(valid, yearStart);

  const history = Object.fromEntries(
    valid.map(point => [new Date(point.t * 1000).toISOString().slice(0, 10), point.c])
  );

  return {
    ticker,
    name: result?.meta?.longName || result?.meta?.shortName || ticker,
    currency: result?.meta?.currency || 'USD',
    exchangeTimezoneName: result?.meta?.exchangeTimezoneName || null,
    marketState: result?.meta?.marketState || null,
    price: current,
    previousClose: Number.isFinite(result?.meta?.chartPreviousClose)
      ? result.meta.chartPreviousClose
      : valid[n - 2]?.c ?? null,
    prev1d: valid[n - 2]?.c ?? null,
    prev5d: valid[n - 6]?.c ?? null,
    prev1m: valid[n - 22]?.c ?? null,
    prevYtd: ytdPrice,
    prev1y: valid[0]?.c ?? null,
    lastTradingDate: new Date(valid[n - 1].t * 1000).toISOString().slice(0, 10),
    history,
    changes: {
      d1: pctFrom(current, valid[n - 2]?.c),
      d5: pctFrom(current, valid[n - 6]?.c),
      m1: pctFrom(current, valid[n - 22]?.c),
      ytd: pctFrom(current, ytdPrice),
      y1: pctFrom(current, valid[0]?.c)
    }
  };
}

function parseFxChart(result) {
  const closes = result?.indicators?.quote?.[0]?.close || [];
  const timestamps = result?.timestamp || [];
  const valid = closes
    .map((close, i) => ({ c: close, t: timestamps[i] }))
    .filter(x => Number.isFinite(x.c) && Number.isFinite(x.t));
  const current = Number.isFinite(result?.meta?.regularMarketPrice)
    ? result.meta.regularMarketPrice
    : valid.at(-1)?.c;
  if (!Number.isFinite(current)) throw new Error('USD/ILS: No valid FX price found');
  return {
    symbol: 'ILS=X',
    rate: current,
    lastTradingDate: valid.length ? new Date(valid.at(-1).t * 1000).toISOString().slice(0, 10) : null,
    marketState: result?.meta?.marketState || null
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const stockCharts = await Promise.all(
      TICKERS.map(async ticker => parseStockChart(ticker, await fetchChart(ticker, '5y')))
    );
    const fx = parseFxChart(await fetchChart('ILS=X', '1mo'));

    return res.status(200).json({
      ok: true,
      fetchedAt: new Date().toISOString(),
      provider: 'Yahoo Finance chart endpoint via serverless proxy',
      stocks: stockCharts,
      usdils: fx.rate,
      fx
    });
  } catch (error) {
    return res.status(502).json({
      ok: false,
      error: error.message || 'Unable to fetch market data'
    });
  }
}
