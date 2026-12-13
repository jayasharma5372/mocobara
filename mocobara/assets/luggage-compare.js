document.addEventListener('DOMContentLoaded', () => {
  const section = document.querySelector('[data-wl-compare-section]');
  if (!section) return;

  const poolEl = section.querySelector('[data-wl-compare-pool]');
  if (!poolEl) return;

  let poolData = { products: [] };
  try {
    poolData = JSON.parse(poolEl.textContent);
  } catch (e) {
    console.error('[LuggageCompare] Failed to parse pool JSON:', e);
    return;
  }

  const productsById = new Map();
  const productsByHandle = new Map();
  const registerProduct = (prod) => {
    if (!prod?.id) return;
    productsById.set(Number(prod.id), prod);
    if (prod.handle) productsByHandle.set(prod.handle, prod);
  };

  (poolData.products || []).forEach(registerProduct);

  let currentProduct = productsById.get(Number(section.dataset.currentProductId)) || poolData.products?.[0];
  let selectedCompare = productsById.get(Number(section.dataset.defaultCompareId)) || poolData.products?.[1] || currentProduct;

  // Column 1 & 3 elements (Current PDP product)
  const curImg = section.querySelector('[data-wl-cmp-current-img]');
  const curTitle = section.querySelector('[data-wl-cmp-current-title]');
  const curPrice = section.querySelector('[data-wl-cmp-current-price]');
  const curCompare = section.querySelector('[data-wl-cmp-current-compare]');
  const curWeight = section.querySelector('[data-wl-cmp-current-weight]');
  const curCapacity = section.querySelector('[data-wl-cmp-current-capacity]');
  const curDims = section.querySelector('[data-wl-cmp-current-dims]');
  const curSizeWrap = section.querySelector('[data-wl-cmp-current-size-wrap]');
  const curSizeImg = section.querySelector('[data-wl-cmp-current-size-img]');

  // Column 2 & 4 elements (Selected comparison product)
  const selImg = section.querySelector('[data-wl-cmp-selected-img]');
  const selTitle = section.querySelector('[data-wl-cmp-selected-title]');
  const selPrice = section.querySelector('[data-wl-cmp-selected-price]');
  const selCompare = section.querySelector('[data-wl-cmp-selected-compare]');
  const selWeight = section.querySelector('[data-wl-cmp-selected-weight]');
  const selCapacity = section.querySelector('[data-wl-cmp-selected-capacity]');
  const selDims = section.querySelector('[data-wl-cmp-selected-dims]');
  const selSizeWrap = section.querySelector('[data-wl-cmp-selected-size-wrap]');
  const selSizeImg = section.querySelector('[data-wl-cmp-selected-size-img]');

  // Search dropdown elements
  const picker = section.querySelector('[data-wl-cmp-picker]');
  const toggleBtn = section.querySelector('[data-wl-cmp-dropdown-toggle]');
  const dropdown = section.querySelector('[data-wl-cmp-dropdown]');
  const searchInput = section.querySelector('[data-wl-cmp-search-input]');
  const resultsEl = section.querySelector('[data-wl-cmp-results]');

  const renderColumn = (prod, variant, targets) => {
    if (!prod) return;
    const v = variant || prod.variants?.find((x) => x.available) || prod.variants?.[0];
    if (targets.img) {
      targets.img.src = v?.image || prod.featured_image || '';
      targets.img.alt = prod.title || '';
    }
    if (targets.title) targets.title.textContent = prod.title || '';
    if (targets.price && v) targets.price.textContent = v.price_formatted || '';
    if (targets.compare && v) {
      if (v.compare_at_price > v.price && v.compare_at_price_formatted) {
        targets.compare.textContent = v.compare_at_price_formatted;
        targets.compare.hidden = false;
      } else {
        targets.compare.hidden = true;
      }
    }

    const cmp = prod.compare || {};
    if (targets.weight) targets.weight.textContent = cmp.weight || '—';
    if (targets.capacity) targets.capacity.textContent = cmp.capacity || '—';
    if (targets.dims) targets.dims.textContent = cmp.external_dimensions || '—';
    if (targets.sizeWrap && targets.sizeImg) {
      if (cmp.size_guide_image) {
        targets.sizeImg.src = cmp.size_guide_image;
        targets.sizeImg.alt = cmp.size_guide_alt || `${prod.title} dimensions`;
        targets.sizeWrap.hidden = false;
      } else {
        targets.sizeWrap.hidden = true;
      }
    }

    // Recalculate accordion maxHeight if currently open
    const accContent = section.querySelector('[data-accordion-content]');
    if (accContent && accContent.getAttribute('aria-hidden') === 'false') {
      requestAnimationFrame(() => {
        accContent.style.maxHeight = `${accContent.scrollHeight}px`;
      });
    }
  };

  // Listen for PDP product/variant changes
  document.addEventListener('wl:luggage-product-changed', (e) => {
    const { product, variant } = e.detail || {};
    if (!product) return;
    registerProduct(product);
    currentProduct = product;
    renderColumn(product, variant, {
      img: curImg,
      title: curTitle,
      price: curPrice,
      compare: curCompare,
      weight: curWeight,
      capacity: curCapacity,
      dims: curDims,
      sizeWrap: curSizeWrap,
      sizeImg: curSizeImg,
    });
  });

  // Searchable dropdown logic
  let searchTimer = null;
  let abortCtrl = null;

  const renderDropdownItems = (list) => {
    if (!resultsEl) return;
    if (!list.length) {
      resultsEl.innerHTML = '<p class="px-2 py-3 text-center text-xs text-muted">No matching luggage found.</p>';
      return;
    }

    resultsEl.innerHTML = list
      .map(
        (prod) => `
        <button
          type="button"
          class="wl-compare__dropdown-item"
          data-wl-cmp-choice="${prod.id}"
          role="option"
          aria-selected="${Number(prod.id) === Number(selectedCompare?.id) ? 'true' : 'false'}"
        >
          ${
            prod.featured_image
              ? `<img src="${prod.featured_image}" alt="${escapeHtml(prod.title)}" width="32" height="32" loading="lazy" class="h-8 w-8 flex-shrink-0 rounded object-contain bg-background-alt">`
              : ''
          }
          <span class="min-w-0 flex-1 truncate font-medium">${escapeHtml(prod.title)}</span>
        </button>
      `
      )
      .join('');
  };

  const openDropdown = () => {
    if (!dropdown || !toggleBtn) return;
    dropdown.hidden = false;
    toggleBtn.setAttribute('aria-expanded', 'true');
    const localMatches = [...productsById.values()];
    renderDropdownItems(localMatches);
    if (searchInput) {
      searchInput.value = '';
      setTimeout(() => searchInput.focus(), 40);
    }
  };

  const closeDropdown = () => {
    if (!dropdown || !toggleBtn) return;
    dropdown.hidden = true;
    toggleBtn.setAttribute('aria-expanded', 'false');
  };

  toggleBtn?.addEventListener('click', () => {
    if (dropdown?.hidden) openDropdown();
    else closeDropdown();
  });

  document.addEventListener('click', (e) => {
    if (picker && !picker.contains(e.target)) {
      closeDropdown();
    }
  });

  resultsEl?.addEventListener('click', (e) => {
    const item = e.target.closest('[data-wl-cmp-choice]');
    if (!item) return;
    const prod = productsById.get(Number(item.dataset.wlCmpChoice));
    if (!prod) return;

    selectedCompare = prod;
    renderColumn(prod, null, {
      img: selImg,
      title: selTitle,
      price: selPrice,
      compare: selCompare,
      weight: selWeight,
      capacity: selCapacity,
      dims: selDims,
      sizeWrap: selSizeWrap,
      sizeImg: selSizeImg,
    });
    closeDropdown();
  });

  const fetchLuggageDetailsByHandle = async (handle, signal) => {
    if (productsByHandle.has(handle)) return productsByHandle.get(handle);
    const root = window.Shopify?.routes?.root || '/';
    const res = await fetch(`${root}products/${encodeURIComponent(handle)}?section_id=luggage-compare-data`, {
      signal,
    });
    if (!res.ok) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const script = doc.querySelector('[data-wl-compare-product-payload]');
    if (!script) return null;
    const payload = JSON.parse(script.textContent);
    if (!payload.enable_luggage_pdp || !payload.product) return null;
    registerProduct(payload.product);
    return payload.product;
  };

  searchInput?.addEventListener('input', () => {
    const query = searchInput.value.trim().toLowerCase();
    const localFiltered = [...productsById.values()].filter((p) =>
      (p.title || '').toLowerCase().includes(query)
    );
    renderDropdownItems(localFiltered);

    if (query.length < 2) return;

    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      if (abortCtrl) abortCtrl.abort();
      abortCtrl = new AbortController();

      try {
        const root = window.Shopify?.routes?.root || '/';
        const suggestUrl = `${root}search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=6`;
        const res = await fetch(suggestUrl, { signal: abortCtrl.signal });
        if (!res.ok) return;
        const json = await res.json();
        const suggestions = json?.resources?.results?.products || [];

        const handles = suggestions
          .map((s) => s.handle || (s.url?.match(/\/products\/([^/?]+)/)?.[1] ?? null))
          .filter(Boolean);

        const loaded = await Promise.all(
          handles.map((h) => fetchLuggageDetailsByHandle(h, abortCtrl.signal).catch(() => null))
        );

        const mergedMap = new Map();
        localFiltered.forEach((p) => mergedMap.set(Number(p.id), p));
        loaded.filter(Boolean).forEach((p) => mergedMap.set(Number(p.id), p));
        renderDropdownItems([...mergedMap.values()]);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('[LuggageCompare] Search error:', err);
        }
      }
    }, 260);
  });

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
});
