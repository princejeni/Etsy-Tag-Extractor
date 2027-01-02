// === Shared helpers ===
function downloadCSV(filename, headers, rows) {
  const csv = [
    headers.map(h => `"${h}"`).join(','),
    ...rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  chrome.storage.local.set({
    lastExport: { file: filename, rows: rows.length, time: new Date().toISOString() }
  });
}

const ERRORS = [];
function safe(label, fn) {
  try { return fn(); }
  catch (e) { ERRORS.push(label + ': ' + e.message); return 'Error'; }
}

const ORG_ID = 'd07d563c-ae4a-4cd3-90bb-80e5b23b408a';
const BENEFIT_ID = '1cc15342-0fbd-4478-a130-1a14dc92203e';
const CHECKOUT_URL = 'https://buy.polar.sh/polar_cl_BFncSXg0NwANtRp1gaygbciUHJJC7dsFbo7h72kRPXR';

async function isPro() {
  const { licenseKey } = await chrome.storage.local.get('licenseKey');
  if (!licenseKey) return false;
  try {
    const res = await fetch('https://api.polar.sh/v1/customer-portal/license-keys/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: licenseKey, organization_id: ORG_ID, benefit_id: BENEFIT_ID })
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'granted';
  } catch (e) { return false; }
}

async function getFreeRemaining() {
  const today = new Date().toISOString().slice(0, 10);
  const { freeUsage } = await chrome.storage.local.get('freeUsage');
  if (!freeUsage || freeUsage.date !== today) return 2;
  return Math.max(0, 2 - freeUsage.count);
}

async function consumeFreeDownload() {
  const today = new Date().toISOString().slice(0, 10);
  const { freeUsage } = await chrome.storage.local.get('freeUsage');
  const count = (freeUsage && freeUsage.date === today) ? freeUsage.count + 1 : 1;
  await chrome.storage.local.set({ freeUsage: { date: today, count } });
}

function makeBadge(titleText) {
  const badge = document.createElement('div');
  badge.style.cssText = `
    position: fixed; bottom: 20px; right: 20px; background: #1e1e1e; color: #fff;
    padding: 16px; border-radius: 12px; font-family: Arial, sans-serif; font-size: 13px;
    z-index: 999999; box-shadow: 0 6px 20px rgba(0,0,0,0.45); width: 340px; line-height: 1.5;
  `;
  badge.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span style="color:#f1641e; font-weight:bold; font-size:14px;">${titleText}</span>
      <button id="close-etsy-badge" style="background:none; border:none; color:#aaa; font-size:16px; cursor:pointer; padding:0 4px;">✕</button>
    </div>
    <div id="etsy-badge-body"></div>
    <div id="etsy-badge-errors" style="color:#ff6b6b; font-size:11px; margin-top:6px;"></div>
    <div style="margin-top:8px; text-align:center;">
      <a id="report-glitch" href="#" style="color:#888; font-size:11px; text-decoration:underline;">Something look off? Report a glitch</a>
    </div>
  `;
  badge.querySelector('#close-etsy-badge').onclick = () => badge.remove();
  badge.querySelector('#report-glitch').onclick = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent('Etsy Extension Glitch: ' + titleText);
    const body = encodeURIComponent(
      'Page URL: ' + window.location.href + '\n' +
      'Time: ' + new Date().toISOString() + '\n' +
      'Errors: ' + (ERRORS.join(' | ') || 'none') + '\n\n' +
      'What looked wrong:\n'
    );
    window.location.href = 'mailto:princejeni01@gmail.com?subject=' + subject + '&body=' + body;
  };
  document.body.appendChild(badge);
  return badge;
}

function renderErrors(badge) {
  const el = badge.querySelector('#etsy-badge-errors');
  if (el) el.textContent = ERRORS.length ? ('⚠ ' + ERRORS.join(' | ')) : '';
}

async function handleDownload(badge, filename, headers, rows) {
  const pro = await isPro();
  if (pro) {
    downloadCSV(filename, headers, rows);
    return;
  }
  const remaining = await getFreeRemaining();
  if (remaining > 0) {
    await consumeFreeDownload();
    downloadCSV(filename, headers, rows);
    const msg = badge.querySelector('#pro-status');
    if (msg) {
      const left = remaining - 1;
      msg.textContent = left > 0 ? `Free download used. ${left} left today.` : 'No free downloads left today. Upgrade for unlimited.';
    }
  } else {
    window.open(CHECKOUT_URL, '_blank');
  }
}

// === LISTING PAGE ===
if (window.location.pathname.includes('/listing/')) {
  const titleEl = document.querySelector('h1');
  const title = titleEl ? titleEl.innerText.trim() : 'Title not found';
  const priceEl = document.querySelector('[data-buy-box-region="price"] p');
  const rawPrice = priceEl ? priceEl.innerText.replace('Price:', '').replace(/\s+/g, ' ').trim() : 'Price not found';
  const price = rawPrice.replace(/^(Now|Sale Price)\s*/i, '').replace(/\s{2,}/g, ' ').trim() || 'Price not found';

  const getFavourites = () => safe('favourites', () => {
    const m = document.body.innerText.match(/(\d[\d,]*)\s*favourites?/i);
    return m ? m[0] : 'Not found';
  });
  const getShopName = () => safe('shop', () => {
    const el = document.querySelector('a[href*="/shop/"]');
    return el ? el.innerText.trim() : 'Not found';
  });
  const getCategoryPath = () => safe('category', () => {
    const main = document.querySelector('main') || document.body;
    const links = [...main.querySelectorAll('a')].filter(a => {
      const href = a.getAttribute('href') || '';
      return href.includes('/c/') || href.includes('/market/') || href.includes('ref=breadcrumb');
    });
    const parts = links.map(a => a.innerText.trim())
      .filter(t => t && t.length < 40 && !t.includes('\n') && t.toLowerCase() !== 'homepage');
    return [...new Set(parts)].slice(0, 6).join(' › ') || 'Not found';
  });
  const getReviews = () => safe('reviews', () => {
    const m = document.body.innerText.match(/([\d,]+)\s*reviews?/i);
    return m ? m[0] : 'Not found';
  });
  const getListingAge = () => safe('age', () => {
    const m = document.body.innerText.match(/Listed on\s+(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4})/i);
    if (!m) return 'Not found';
    const date = new Date(m[1]);
    if (isNaN(date)) return m[1];
    const days = Math.floor((Date.now() - date) / 86400000);
    return `${m[1]} (${days} days ago)`;
  });

  const badge = makeBadge('Etsy Listing Snapshot v1.8');

  function renderUI() {
    const data = {
      title: title.slice(0, 60),
      fullTitle: title,
      price,
      favourites: getFavourites(),
      shop: getShopName(),
      category: getCategoryPath(),
      reviews: getReviews(),
      age: getListingAge()
    };
    badge.querySelector('#etsy-badge-body').innerHTML = `
      <div style="margin-bottom:4px;"><strong>Title:</strong> ${data.title}...</div>
      <div style="margin-bottom:4px;"><strong>Price:</strong> ${data.price}</div>
      <div style="margin-bottom:4px;"><strong>Favourites:</strong> ${data.favourites}</div>
      <div style="margin-bottom:4px;"><strong>Shop:</strong> ${data.shop}</div>
      <div style="margin-bottom:4px;"><strong>Reviews:</strong> ${data.reviews}</div>
      <div style="margin-bottom:4px;"><strong>Listed:</strong> ${data.age}</div>
      <div style="margin-bottom:10px; font-size:12px; color:#ffd1b3;"><strong>Category:</strong> ${data.category}</div>
      <button id="export-etsy-csv" style="width:100%; background:#f1641e; color:#fff; border:none; padding:9px; border-radius:6px; font-weight:bold; cursor:pointer;">
        Download CSV <span id="pro-tag" style="font-size:10px; opacity:0.85;"></span>
      </button>
      <div id="pro-status" style="font-size:11px; color:#888; text-align:center; margin-top:6px;"></div>
    `;
    badge.querySelector('#export-etsy-csv').onclick = () => handleDownload(badge,
      'etsy-listing-data.csv',
      ['Title', 'Price', 'Favourites', 'Shop', 'Category', 'Reviews', 'Listing Age', 'URL'],
      [[data.fullTitle, data.price, data.favourites, data.shop, data.category, data.reviews, data.age, window.location.href]]
    );
    Promise.all([isPro(), getFreeRemaining()]).then(([pro, remaining]) => {
      const tag = badge.querySelector('#pro-tag');
      const status = badge.querySelector('#pro-status');
      if (tag) tag.textContent = pro ? '· Unlimited' : `· 2 free/day`;
      if (status) status.textContent = pro ? 'Pro active' : `Free: ${remaining} download(s) left today · Pro $19/mo unlimited`;
    });
    renderErrors(badge);
  }
  renderUI();
  let checks = 0;
  const interval = setInterval(() => { renderUI(); if (++checks >= 6) clearInterval(interval); }, 2000);
}

// === SEARCH / CATEGORY / MARKET PAGES ===
if (window.location.pathname.startsWith('/search') || window.location.pathname.startsWith('/c/') || window.location.pathname.startsWith('/market/')) {
  const badge = makeBadge('Etsy Page Scanner v1.8');

  function getCards() {
    const seen = new Set();
    return [...document.querySelectorAll('div[data-listing-id]')]
      .filter(card => card.querySelector('a[href*="/listing/"]'))
      .filter(card => {
        const a = card.querySelector('a[href*="/listing/"]');
        const url = a.href.split('?')[0];
        if (seen.has(url)) return false;
        seen.add(url);
        return true;
      });
  }

  function parseCard(card) {
    return safe('parseCard', () => {
      const link = card.querySelector('a[href*="/listing/"]');
      const url = link ? link.href.split('?')[0] : '';
      const lines = card.innerText.split('\n').map(s => s.trim()).filter(Boolean);
      const skip = /^(Etsy.s Pick|Digital download|Ad|By |Ad from shop|Sale Price|Original Price|USD|£|€|\$)/i;
      let title = '';
      for (const line of lines) {
        if (line.length > title.length && !skip.test(line) && !/^[\d.,\s$£€]+$/.test(line)) title = line;
      }
      const shopLine = lines.find(l => /^(By |Ad from shop )/i.test(l));
      const shop = shopLine ? shopLine.replace(/^(By |Ad from shop )/i, '').trim() : '';
      const priceLine = lines.find(l => /USD\s*[\d.,]+/i.test(l));
      const price = priceLine ? priceLine.replace(/\s+/g, ' ').trim() : '';
      return { title, shop, price, url };
    });
  }

  function renderUI() {
    const cards = getCards();
    const rows = cards.map(parseCard).filter(r => r && r.title);
    badge.querySelector('#etsy-badge-body').innerHTML = `
      <div style="margin-bottom:10px;"><strong>${rows.length}</strong> listings found on this page.</div>
      <button id="export-search-csv" style="width:100%; background:#f1641e; color:#fff; border:none; padding:9px; border-radius:6px; font-weight:bold; cursor:pointer;">
        Download All to CSV <span id="pro-tag" style="font-size:10px; opacity:0.85;"></span>
      </button>
      <div id="pro-status" style="font-size:11px; color:#888; text-align:center; margin-top:6px;"></div>
    `;
    badge.querySelector('#export-search-csv').onclick = () => handleDownload(badge,
      'etsy-search-results.csv',
      ['Title', 'Shop', 'Price', 'URL'],
      rows.map(r => [r.title, r.shop, r.price, r.url])
    );
    Promise.all([isPro(), getFreeRemaining()]).then(([pro, remaining]) => {
      const tag = badge.querySelector('#pro-tag');
      const status = badge.querySelector('#pro-status');
      if (tag) tag.textContent = pro ? '· Unlimited' : `· 2 free/day`;
      if (status) status.textContent = pro ? 'Pro active' : `Free: ${remaining} download(s) left today · Pro $19/mo unlimited`;
    });
    renderErrors(badge);
  }

  renderUI();
  let checks = 0;
  const interval = setInterval(() => { renderUI(); if (++checks >= 6) clearInterval(interval); }, 2000);
}