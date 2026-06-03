const PRODUCT = {
  notional: 30000,
  entryFx: 2.8365,
  quarterlyCouponRate: 0.04225,
  stocks: [
    { ticker: 'APP', name: 'AppLovin Corp', strike: 452.50, barrier: 226.25 },
    { ticker: 'CRM', name: 'Salesforce Inc', strike: 179.45, barrier: 89.725 },
    { ticker: 'DASH', name: 'DoorDash Inc', strike: 158.81, barrier: 79.405 },
    { ticker: 'RDDT', name: 'Reddit Inc', strike: 161.06, barrier: 80.53 },
    { ticker: 'SPOT', name: 'Spotify Technology', strike: 421.34, barrier: 210.67 }
  ],
  coupons: [
    { q: 1, obs: '2026-09-01', pay: '2026-09-09', cumulativeRate: 0.04225 },
    { q: 2, obs: '2026-12-02', pay: '2026-12-09', cumulativeRate: 0.08450 },
    { q: 3, obs: '2027-03-04', pay: '2027-03-11', cumulativeRate: 0.12675 },
    { q: 4, obs: '2027-06-01', pay: '2027-06-08', cumulativeRate: 0.16900 },
    { q: 5, obs: '2027-09-01', pay: '2027-09-09', cumulativeRate: 0.21125 },
    { q: 6, obs: '2027-12-02', pay: '2027-12-09', cumulativeRate: 0.25350 },
    { q: 7, obs: '2028-03-03', pay: '2028-03-10', cumulativeRate: 0.29575 },
    { q: 8, obs: '2028-06-01', pay: '2028-06-08', cumulativeRate: 0.33800 }
  ],
  autocalls: [
    { obs: '2026-12-02', trigger: 0.75 },
    { obs: '2027-03-04', trigger: 0.70 },
    { obs: '2027-06-01', trigger: 0.65 },
    { obs: '2027-09-01', trigger: 0.60 },
    { obs: '2027-12-02', trigger: 0.55 },
    { obs: '2028-03-03', trigger: 0.50 },
    { obs: '2028-06-01', trigger: 0.50 }
  ]
};

const $ = id => document.getElementById(id);
const fmtUsd = value => Number.isFinite(value) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value) : '—';
const fmtIls = value => Number.isFinite(value) ? new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 }).format(value) : '—';
const fmtPct = value => Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${value.toFixed(2)}%` : '—';
const fmtDate = value => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00Z`));
const todayIso = () => new Date().toISOString().slice(0, 10);

function productByTicker(ticker) {
  return PRODUCT.stocks.find(stock => stock.ticker === ticker);
}

function classForRatio(ratio) {
  if (ratio < 0.5) return 'bad';
  if (ratio < 0.65) return 'warn';
  return 'good';
}

function changeClass(value) {
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return 'neutral';
  return value > 0 ? 'positive' : 'negative';
}

function setPill(el, text, type) {
  el.className = `pill ${type}`;
  el.textContent = text;
}

function historyCloseOnOrBefore(stock, obsDate) {
  if (!stock.history) return null;
  const target = new Date(`${obsDate}T23:59:59Z`).getTime();
  const sortedDates = Object.keys(stock.history).sort();
  for (let i = sortedDates.length - 1; i >= 0; i -= 1) {
    const date = sortedDates[i];
    if (new Date(`${date}T23:59:59Z`).getTime() <= target) return stock.history[date];
  }
  return null;
}

function buildTickerStrip() {
  $('tickerStrip').innerHTML = PRODUCT.stocks
    .map(s => `<span class="ticker-pill">${s.ticker} · strike ${fmtUsd(s.strike)}</span>`)
    .join('');
}

function renderStockCards(stocks) {
  const template = $('stockCardTemplate');
  const container = $('stockCards');
  container.innerHTML = '';

  PRODUCT.stocks.forEach(staticStock => {
    const live = stocks.find(s => s.ticker === staticStock.ticker) || {};
    const price = live.price;
    const ratio = price / staticStock.strike;
    const type = classForRatio(ratio);
    const progress = Math.max(0, Math.min(100, ((ratio - 0.5) / 0.5) * 100));
    const clone = template.content.cloneNode(true);

    clone.querySelector('.stock-ticker').textContent = staticStock.ticker;
    clone.querySelector('.stock-name').textContent = staticStock.name;
    clone.querySelector('.live-price').textContent = fmtUsd(price);
    clone.querySelector('.change-1d').textContent = fmtPct(live.changes?.d1);
    clone.querySelector('.change-1d').className = `change-1d ${changeClass(live.changes?.d1)}`;
    clone.querySelector('.strike').textContent = fmtUsd(staticStock.strike);
    clone.querySelector('.barrier').textContent = fmtUsd(staticStock.barrier);
    clone.querySelector('.vs-strike').textContent = fmtPct((ratio - 1) * 100);
    clone.querySelector('.vs-strike').className = changeClass((ratio - 1) * 100);
    clone.querySelector('.status-dot').className = `status-dot ${type}`;
    clone.querySelector('.progress-fill').className = `progress-fill ${type}`;
    clone.querySelector('.progress-fill').style.width = `${progress}%`;
    clone.querySelector('.stock-caption').textContent = Number.isFinite(price)
      ? `${(ratio * 100).toFixed(1)}% of strike. ${type === 'good' ? 'Above coupon barrier.' : type === 'warn' ? 'Above barrier but inside warning zone.' : 'Below 50% barrier.'}`
      : 'Live price unavailable.';

    container.appendChild(clone);
  });
}

function renderPeriodTable(stocks) {
  $('periodTable').innerHTML = PRODUCT.stocks.map(staticStock => {
    const live = stocks.find(s => s.ticker === staticStock.ticker) || {};
    const vsStrike = Number.isFinite(live.price) ? ((live.price / staticStock.strike) - 1) * 100 : null;
    const cells = [live.changes?.d1, live.changes?.d5, live.changes?.m1, live.changes?.ytd, live.changes?.y1, vsStrike]
      .map(value => `<td class="${changeClass(value)}">${fmtPct(value)}</td>`)
      .join('');
    return `<tr><td><strong>${staticStock.ticker}</strong></td>${cells}</tr>`;
  }).join('');
}

function renderProtection(stocks) {
  const enriched = PRODUCT.stocks.map(staticStock => {
    const live = stocks.find(s => s.ticker === staticStock.ticker) || {};
    return { ...staticStock, price: live.price, ratio: live.price / staticStock.strike };
  });
  const worst = enriched.reduce((a, b) => (a.ratio < b.ratio ? a : b));
  const allAboveBarrier = enriched.every(s => Number.isFinite(s.ratio) && s.ratio >= 0.5);
  const anyAtOrAboveStrike = enriched.some(s => Number.isFinite(s.ratio) && s.ratio >= 1);

  setPill($('couponStatus'), allAboveBarrier ? 'Coupon protected' : 'Coupon at risk', allAboveBarrier ? 'good' : 'bad');
  $('couponStatusText').textContent = Number.isFinite(worst?.ratio)
    ? `Worst-of now: ${worst.ticker} at ${(worst.ratio * 100).toFixed(1)}% of strike.`
    : 'Live prices are unavailable.';

  if (anyAtOrAboveStrike) {
    setPill($('principalStatus'), 'Star rescue active', 'good');
    $('principalStatusText').textContent = 'At least one stock is currently ≥ 100% of strike.';
  } else if (allAboveBarrier) {
    setPill($('principalStatus'), 'Principal protected', 'good');
    $('principalStatusText').textContent = 'All stocks are currently above the 50% maturity barrier.';
  } else {
    setPill($('principalStatus'), 'Principal at risk', 'bad');
    $('principalStatusText').textContent = `${worst.ticker} is currently below the 50% barrier.`;
  }

  const nextAuto = PRODUCT.autocalls.find(a => a.obs >= todayIso()) || PRODUCT.autocalls.at(-1);
  const autoMet = enriched.every(s => Number.isFinite(s.ratio) && s.ratio >= nextAuto.trigger);
  setPill($('autocallStatus'), autoMet ? 'Trigger currently met' : 'Not currently met', autoMet ? 'good' : 'warn');
  $('autocallStatusText').textContent = `${fmtDate(nextAuto.obs)} trigger: ${(nextAuto.trigger * 100).toFixed(0)}%. Worst-of now: ${Number.isFinite(worst?.ratio) ? (worst.ratio * 100).toFixed(1) : '—'}%.`;
}

function renderFx(usdils) {
  const entryIls = PRODUCT.notional * PRODUCT.entryFx;
  const nowIls = PRODUCT.notional * usdils;
  const change = nowIls - entryIls;
  $('currentFx').textContent = Number.isFinite(usdils) ? `₪${usdils.toFixed(4)}` : '—';
  $('ilsValue').textContent = fmtIls(nowIls);
  $('ilsChange').textContent = Number.isFinite(change)
    ? `Entry value: ${fmtIls(entryIls)} · change: ${change >= 0 ? '+' : ''}${fmtIls(change)}`
    : `Entry value: ${fmtIls(entryIls)}`;
}

function couponObservationStatus(coupon, stocks) {
  const now = todayIso();
  if (coupon.obs > now) return { status: 'Future', type: 'muted', paid: false };

  const closes = PRODUCT.stocks.map(staticStock => {
    const live = stocks.find(s => s.ticker === staticStock.ticker) || {};
    return { ...staticStock, close: historyCloseOnOrBefore(live, coupon.obs) };
  });

  if (closes.some(s => !Number.isFinite(s.close))) {
    return { status: 'Unknown history', type: 'warn', paid: false };
  }

  const met = closes.every(s => s.close >= s.barrier);
  const worst = closes.reduce((a, b) => (a.close / a.strike < b.close / b.strike ? a : b));
  return {
    status: met ? 'Barrier met' : `Missed; worst ${worst.ticker}`,
    type: met ? 'good' : 'bad',
    paid: met
  };
}

function renderCoupons(stocks, usdils) {
  const next = PRODUCT.coupons.find(c => c.obs >= todayIso()) || PRODUCT.coupons.at(-1);
  const quarterUsd = PRODUCT.notional * PRODUCT.quarterlyCouponRate;
  const quarterIls = quarterUsd * usdils;
  const currentTrack = PRODUCT.stocks.every(staticStock => {
    const live = stocks.find(s => s.ticker === staticStock.ticker) || {};
    return Number.isFinite(live.price) && live.price >= staticStock.barrier;
  });

  $('nextCouponTitle').textContent = `Q${next.q} · ${fmtDate(next.obs)}`;
  $('nextCouponText').textContent = `Payment date ${fmtDate(next.pay)}. Memory coupon pays if all five stocks close above 50% of strike on the observation date.`;
  $('nextCouponUsd').textContent = fmtUsd(quarterUsd);
  $('nextCouponIls').textContent = fmtIls(quarterIls);
  setPill($('nextCouponStatus'), currentTrack ? 'Currently on track' : 'Currently not on track', currentTrack ? 'good' : 'bad');

  let accumulatedPaid = 0;
  $('couponTable').innerHTML = PRODUCT.coupons.map(coupon => {
    const obsStatus = couponObservationStatus(coupon, stocks);
    if (obsStatus.paid && coupon.obs <= todayIso()) accumulatedPaid = coupon.cumulativeRate * PRODUCT.notional;
    return `<tr>
      <td><strong>Q${coupon.q}</strong></td>
      <td>${fmtDate(coupon.obs)}</td>
      <td>${fmtDate(coupon.pay)}</td>
      <td>${(coupon.cumulativeRate * 100).toFixed(3)}% · ${fmtUsd(coupon.cumulativeRate * PRODUCT.notional)}</td>
      <td><span class="pill ${obsStatus.type}">${obsStatus.status}</span></td>
    </tr>`;
  }).join('') + `<tr>
    <td colspan="4"><strong>Accumulated paid / unlocked so far</strong></td>
    <td><strong>${fmtUsd(accumulatedPaid)} · ${fmtIls(accumulatedPaid * usdils)}</strong></td>
  </tr>`;
}

function showError(message) {
  const existing = document.querySelector('.error-banner');
  if (existing) existing.remove();
  const banner = document.createElement('div');
  banner.className = 'error-banner';
  banner.textContent = message;
  document.querySelector('.hero').appendChild(banner);
}

async function loadData() {
  const btn = $('refreshBtn');
  btn.disabled = true;
  btn.textContent = 'Refreshing…';
  document.querySelector('.error-banner')?.remove();

  try {
    const response = await fetch('/api/prices', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || 'Price API failed');

    const stocks = data.stocks || [];
    renderStockCards(stocks);
    renderPeriodTable(stocks);
    renderProtection(stocks);
    renderFx(data.usdils);
    renderCoupons(stocks, data.usdils);
    $('fxDate').textContent = data.fx?.lastTradingDate ? `Last FX trading date: ${data.fx.lastTradingDate}` : 'Yahoo Finance ticker ILS=X';
    $('lastUpdated').textContent = `Updated ${new Date(data.fetchedAt).toLocaleString()}`;
  } catch (error) {
    showError(`Could not load live data: ${error.message}. Check Vercel function logs or try again.`);
    $('lastUpdated').textContent = 'Live data unavailable';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Refresh live data';
  }
}

buildTickerStrip();
$('refreshBtn').addEventListener('click', loadData);
loadData();
