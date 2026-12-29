if (window.location.pathname.includes('/listing/')) {
  const titleEl = document.querySelector('h1');
  const title = titleEl ? titleEl.innerText.trim() : 'Title not found';

  const priceEl = document.querySelector('[data-buy-box-region="price"] p');
  const price = priceEl ? priceEl.innerText.replace('Price:', '').trim() : 'Price not found';

  function getEtsyTags() {
    let foundTags = [];

    // 1. Look ONLY inside the main page body (ignore top header/nav menus!)
    const mainArea = document.querySelector('main') || document.body;
    const tagLinks = mainArea.querySelectorAll(
      '[data-appears-component-name="listing_tags"] a, .wt-action-group a.wt-action-group__item, a[href*="/market/"]'
    );

    tagLinks.forEach(el => {
      // Skip anything inside header/nav
      if (el.closest('header') || el.closest('nav')) return;
      const txt = el.innerText.trim();
      if (txt.length > 1 && txt.length < 45 && !txt.includes('\n') && !txt.includes('$')) {
        foundTags.push(txt);
      }
    });

    // 2. Fallback: Scan Etsy's embedded JSON scripts for "tags":[...]
    if (foundTags.length === 0) {
      document.querySelectorAll('script').forEach(script => {
        const content = script.textContent || '';
        const match = content.match(/"tags"\s*:\s*\[(.*?)\]/);
        if (match && match[1]) {
          const items = match[1].match(/"([^"]+)"/g);
          if (items) {
            items.forEach(item => {
              const clean = item.replace(/"/g, '').trim();
              if (clean.length > 1 && clean.length < 45) foundTags.push(clean);
            });
          }
        }
      });
    }

    return [...new Set(foundTags)].slice(0, 13);
  }

  function downloadCSV(productTitle, productPrice, tagsArray) {
    const csvRows = [
      ['Product Title', 'Price', 'URL', 'Extracted Tags'],
      [
        `"${productTitle.replace(/"/g, '""')}"`,
        `"${productPrice.replace(/"/g, '""')}"`,
        `"${window.location.href}"`,
        `"${tagsArray.join(', ').replace(/"/g, '""')}"`
      ]
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'etsy-listing-tags.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const badge = document.createElement('div');
  badge.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: #1e1e1e;
    color: #ffffff;
    padding: 16px;
    border-radius: 12px;
    font-family: Arial, sans-serif;
    font-size: 13px;
    z-index: 999999;
    box-shadow: 0 6px 20px rgba(0,0,0,0.45);
    width: 330px;
    line-height: 1.5;
  `;

  function renderUI() {
    const tags = getEtsyTags();
    badge.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="color: #f1641e; font-weight: bold; font-size: 14px;">Etsy Tag Extractor v1.4</span>
        <span style="background:#333; padding:2px 6px; border-radius:4px; font-size:11px;">${tags.length}/13 tags</span>
      </div>
      <div style="margin-bottom: 4px;"><strong>Title:</strong> ${title.slice(0, 52)}...</div>
      <div style="margin-bottom: 8px;"><strong>Price:</strong> ${price}</div>
      <div style="background: #2d2d2d; padding: 8px; border-radius: 6px; margin-bottom: 10px; font-size: 12px; color: #ffd1b3; max-height: 90px; overflow-y: auto;">
        ${tags.length > 0 ? tags.join(', ') : 'Scroll down near reviews to load seller tags...'}
      </div>
      <button id="export-etsy-csv" style="width:100%; background:#f1641e; color:#fff; border:none; padding:9px; border-radius:6px; font-weight:bold; cursor:pointer;">
        Download CSV (Excel)
      </button>
    `;

    const btn = badge.querySelector('#export-etsy-csv');
    if (btn) btn.onclick = () => downloadCSV(title, price, tags);
  }

  document.body.appendChild(badge);
  renderUI();

  let checks = 0;
  const interval = setInterval(() => {
    renderUI();
    checks++;
    if (checks >= 6) clearInterval(interval);
  }, 2000);
}