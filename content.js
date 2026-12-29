if (window.location.pathname.includes('/listing/')) {
  const titleEl = document.querySelector('h1');
  const title = titleEl ? titleEl.innerText.trim() : 'Title not found';

  const priceEl = document.querySelector('[data-buy-box-region="price"] p');
  const price = priceEl ? priceEl.innerText.replace('Price:', '').trim() : 'Price not found';

  function getEtsyTags() {
    let foundTags = [];
    const mainArea = document.querySelector('main') || document.body;

    // Look for tag pills / related search links inside <main> (ignoring header/nav)
    const links = mainArea.querySelectorAll('a');
    links.forEach(el => {
      if (el.closest('header') || el.closest('nav') || el.closest('footer')) return;
      const href = el.getAttribute('href') || '';
      const txt = el.innerText.trim();

      // Etsy tag & related search links usually point to /market/, /search?, or /featured/
      const isTagUrl = href.includes('/market/') || href.includes('/search?q=') || href.includes('ref=l2-');
      if (isTagUrl && txt.length > 2 && txt.length < 45 && !txt.includes('\n') && !txt.includes('$')) {
        foundTags.push(txt);
      }
    });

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
        <span style="color: #f1641e; font-weight: bold; font-size: 14px;">Etsy Tag Extractor v1.5</span>
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="background:#333; padding:2px 6px; border-radius:4px; font-size:11px;">${tags.length}/13 tags</span>
          <button id="close-etsy-badge" title="Close" style="background:none; border:none; color:#aaa; font-size:16px; cursor:pointer; padding:0 4px;">✕</button>
        </div>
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

    const closeBtn = badge.querySelector('#close-etsy-badge');
    if (closeBtn) closeBtn.onclick = () => badge.remove();

    const exportBtn = badge.querySelector('#export-etsy-csv');
    if (exportBtn) exportBtn.onclick = () => downloadCSV(title, price, tags);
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