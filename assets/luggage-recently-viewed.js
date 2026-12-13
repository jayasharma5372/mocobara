document.addEventListener('DOMContentLoaded', async () => {
  const section = document.querySelector('[data-wl-recent-section]');
  if (!section) return;

  const STORAGE_KEY = 'wl-luggage-recently-viewed';
  const MAX_ITEMS = 12;
  const currentHandle = section.dataset.currentHandle?.trim();
  const container = section.querySelector('[data-wl-recent-container]');

  const readHandles = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((h) => typeof h === 'string' && h.trim()) : [];
    } catch {
      return [];
    }
  };

  const saveHandle = (handle) => {
    if (!handle) return;
    const deduped = [handle, ...readHandles().filter((h) => h !== handle)].slice(0, MAX_ITEMS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
    } catch (e) {
      console.warn('[LuggageRecentlyViewed] Storage write failed:', e);
    }
  };

  // Record current luggage PDP visit
  if (currentHandle) {
    saveHandle(currentHandle);
  }

  // Filter out current product handle and deduplicate
  const displayHandles = [...new Set(readHandles())].filter((h) => h && h !== currentHandle);
  if (!displayHandles.length || !container) {
    section.hidden = true;
    return;
  }

  const root = window.Shopify?.routes?.root || '/';
  const handlesParam = displayHandles.slice(0, 8).map(encodeURIComponent).join(',');

  try {
    const res = await fetch(`${root}?sections=luggage-recently-viewed-items&handles=${handlesParam}`);
    if (!res.ok) return;
    const data = await res.json();
    const html = data['luggage-recently-viewed-items'];
    if (!html) return;

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const grid = doc.getElementById('wl-recently-viewed-items-grid');
    if (grid && grid.children.length > 0) {
      container.innerHTML = '';
      container.appendChild(grid);
      section.hidden = false;
    } else {
      section.hidden = true;
    }
  } catch (err) {
    console.warn('[LuggageRecentlyViewed] Fetch failed:', err);
  }
});
