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
}

const ERRORS = [];
function safe(label, fn) {
  try { return fn(); }
  catch (e) { ERRORS.push(label + ': ' + e.message); return 'Error'; }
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
    window.location.href = 'mailto:nnamdijulius@gmail.com?subject=' + subject + '&body=' + body;
  };
  document.body.appendChild(badge);
  return badge;
}

function renderErrors(badge) {
  const el = badge.querySelector('#etsy-badge-errors');
  if (el) el.textContent = ERRORS.length ? ('⚠ ' + ERRORS.join(' | ')) : '';
}

// === LISTING PAGE ===
if (window.location.pathname.includes('/listing/')) {
  const titleEl = document.querySelector('h1');
  const title = titleEl ? titleEl.innerText.trim() : 'Title not found';
const priceEl = document.querySelector('[data-buy-box-region="price"] p');
  const rawPrice = priceEl ? priceEl.innerText.replace('Price:', '').replace(/\s+/g, ' ').trim() : 'Price not found';
  // Collapse "Now USD 7.25" / "Sale Price USD 7.25" into just "USD 7.25"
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
        Download CSV (Excel)
      </button>
    `;
    badge.querySelector('#export-etsy-csv').onclick = () => {
      downloadCSV('etsy-listing-data.csv',
        ['Title', 'Price', 'Favourites', 'Shop', 'Category', 'Reviews', 'Listing Age', 'URL'],
        [[data.fullTitle, data.price, data.favourites, data.shop, data.category, data.reviews, data.age, window.location.href]]
      );
    };
    renderErrors(badge);
  }
  renderUI();
  let checks = 0;
  const interval = setInterval(() => { renderUI(); if (++checks >= 6) clearInterval(interval); }, 2000);
}

// === SEARCH RESULTS PAGE ===
if (window.location.pathname.startsWith('/search')) {
  const badge = makeBadge('Etsy Search Scanner v1.8');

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
        Export All to CSV
      </button>
    `;
    badge.querySelector('#export-search-csv').onclick = () => {
      downloadCSV('etsy-search-results.csv', ['Title', 'Shop', 'Price', 'URL'],
        rows.map(r => [r.title, r.shop, r.price, r.url]));
    };
    renderErrors(badge);
  }

  renderUI();
  let checks = 0;
  const interval = setInterval(() => { renderUI(); if (++checks >= 6) clearInterval(interval); }, 2000);
}