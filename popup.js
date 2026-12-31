const ORG_ID = 'd07d563c-ae4a-4cd3-90bb-80e5b23b408a';
const BENEFIT_ID = '1cc15342-0fbd-4478-a130-1a14dc92203e';
const CHECKOUT_URL = 'https://buy.polar.sh/polar_cl_BFncSXg0NwANtRp1gaygbciUHJJC7dsFbo7h72kRPXR';

const statusEl = document.getElementById('status');
const proBox = document.getElementById('pro-box');
const upgradeBtn = document.getElementById('upgrade-btn');
const licenseInput = document.getElementById('license-key');
const activateBtn = document.getElementById('activate-btn');
const activateMsg = document.getElementById('activate-msg');

async function refreshStatus() {
  const { licenseKey } = await chrome.storage.local.get('licenseKey');
  if (!licenseKey) {
    statusEl.textContent = 'Free tier';
    upgradeBtn.style.display = 'block';
    proBox.style.display = 'block';
    return;
  }
  statusEl.textContent = 'Pro (checking...)';
  upgradeBtn.style.display = 'none';
  const ok = await validateKey(licenseKey);
  statusEl.textContent = ok ? 'Pro — active' : 'License invalid';
  if (!ok) {
    upgradeBtn.style.display = 'block';
    proBox.style.display = 'block';
  }
}

async function validateKey(key) {
  try {
    const res = await fetch('https://api.polar.sh/v1/customer-portal/license-keys/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, organization_id: ORG_ID, benefit_id: BENEFIT_ID })
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'granted';
  } catch (e) { return false; }
}

upgradeBtn.onclick = () => chrome.tabs.create({ url: CHECKOUT_URL });

activateBtn.onclick = async () => {
  const key = licenseInput.value.trim();
  if (!key) return;
  activateMsg.textContent = 'Checking...';
  const ok = await validateKey(key);
  if (ok) {
    await chrome.storage.local.set({ licenseKey: key });
    activateMsg.textContent = 'Activated!';
    refreshStatus();
  } else {
    activateMsg.textContent = 'Invalid key.';
  }
};

chrome.storage.local.get('lastExport', (r) => {
  const el = document.getElementById('last-export');
  if (r.lastExport) {
    el.innerHTML = `<strong>Last export:</strong><br>${r.lastExport.file}<br>${r.lastExport.rows} row(s)<br>${new Date(r.lastExport.time).toLocaleString()}`;
  }
});

refreshStatus();