document.addEventListener('DOMContentLoaded', () => {
  const section = document.querySelector('[data-wl-pdp-section]');
  if (!section) return;

  const catalogEl = section.querySelector('[data-wl-luggage-catalog]');
  if (!catalogEl) return;

  let catalogData = null;
  try {
    catalogData = JSON.parse(catalogEl.textContent);
  } catch (e) {
    console.error('[LuggagePDP] Failed to parse catalog JSON:', e);
    return;
  }

  const productsById = new Map();
  for (const prod of catalogData.products || []) {
    productsById.set(Number(prod.id), prod);
  }

  const state = {
    activeProduct: productsById.get(Number(section.dataset.initialProductId)) || catalogData.products?.[0],
    activeVariant: null,
    activeMedia: [],
    lightboxIndex: 0,
    engravingRaw: '',
  };

  if (!state.activeProduct) return;

  function getEngravingOptionIndex(prod) {
    const options = prod?.options || [];
    return options.findIndex((opt) => {
      const name = (opt.name || '').toLowerCase().trim();
      return name === 'personalisation' || name === 'personalization' || name === 'engraving';
    });
  }

  function isEngravedOptionValue(val) {
    const v = String(val || '').toLowerCase().trim();
    if (!v) return false;
    return v === 'yes' || v === 'true' || v.startsWith('with ') || v === 'engraved' || v === 'personalised' || v === 'personalized';
  }

  const findMatchingVariant = (prod, preferredColorName = null, wantsEngraving = false) => {
    const variants = prod?.variants || [];
    const colorIdx = getColorOptionIndex(prod);
    const engIdx = getEngravingOptionIndex(prod);

    const matchesEng = (v) => (engIdx === -1 ? true : isEngravedOptionValue(v.options?.[engIdx]) === Boolean(wantsEngraving));
    const matchesColor = (v) => (colorIdx !== -1 && preferredColorName ? v.options?.[colorIdx] === preferredColorName : true);

    return (
      variants.find((v) => matchesColor(v) && matchesEng(v) && v.available) ||
      variants.find((v) => matchesColor(v) && matchesEng(v)) ||
      variants.find((v) => matchesColor(v) && v.available) ||
      variants.find((v) => matchesColor(v)) ||
      variants.find((v) => v.available) ||
      variants[0] ||
      null
    );
  };

  const findInitialVariant = (prod, preferredVariantId, preferredColorName = null) => {
    const variants = prod.variants || [];
    const engIdx = getEngravingOptionIndex(prod);
    if (preferredVariantId && engIdx === -1) {
      const byId = variants.find((v) => Number(v.id) === Number(preferredVariantId));
      if (byId) return byId;
    }
    const colorIdx = getColorOptionIndex(prod);
    let targetColor = preferredColorName;
    if (!targetColor && preferredVariantId && colorIdx !== -1) {
      const byId = variants.find((v) => Number(v.id) === Number(preferredVariantId));
      if (byId) targetColor = byId.options?.[colorIdx];
    }
    return findMatchingVariant(prod, targetColor, state.engravingRaw.trim().length > 0);
  };

  function getColorOptionIndex(prod) {
    const options = prod?.options || [];
    return options.findIndex((opt) => {
      const name = (opt.name || '').toLowerCase().trim();
      return name === 'color' || name === 'colour';
    });
  }

  state.activeVariant = findInitialVariant(state.activeProduct, section.dataset.initialVariantId);

  // DOM References
  const desktopGrid = section.querySelector('[data-wl-gallery-grid]');
  const mobileTrack = section.querySelector('[data-wl-mobile-track]');
  const mobileCounter = section.querySelector('[data-wl-mobile-counter]');
  const titleEl = section.querySelector('[data-wl-product-title]');
  const breadcrumbTitleEl = section.querySelector('[data-wl-breadcrumb-title]');
  const coverWrap = section.querySelector('[data-wl-cover-wrap]');
  const coverTrigger = section.querySelector('[data-wl-cover-trigger]');
  const coverBadgeEl = section.querySelector('[data-wl-cover-badge]');
  const coverHeadingEl = section.querySelector('[data-wl-cover-heading]');
  const coverShortEl = section.querySelector('[data-wl-cover-short]');
  const swatchesEl = section.querySelector('[data-wl-swatches]');
  const optionBtns = [...section.querySelectorAll('[data-wl-option-product]')];
  const priceEl = section.querySelector('[data-wl-price]');
  const comparePriceEl = section.querySelector('[data-wl-compare-price]');
  const installmentEl = section.querySelector('[data-wl-installment-price]');
  const tabBtns = [...section.querySelectorAll('[data-wl-tab]')];
  const personalizeTabBtn = section.querySelector('[data-wl-tab="personalize"]');
  const personalizeModal = section.querySelector('[data-wl-personalize-modal]');
  const personalizeModalTitle = section.querySelector('[data-wl-pmodal-title]');
  const personalizeModalPrice = section.querySelector('[data-wl-pmodal-price]');
  const personalizeModalCompare = section.querySelector('[data-wl-pmodal-compare-price]');
  const personalizeModalTagText = section.querySelector('[data-wl-pmodal-tag-text]');
  const personalizeInput = section.querySelector('[data-wl-personalize-input]');
  const personalizeCounter = section.querySelector('[data-wl-personalize-counter]');
  const personalizeClear = section.querySelector('[data-wl-personalize-clear]');
  const personalizeApply = section.querySelector('[data-wl-personalize-apply]');
  const personalizeHint = section.querySelector('[data-wl-personalize-hint]');
  const personalizeError = section.querySelector('[data-wl-personalize-error]');
  const personalizeCta = section.querySelector('[data-wl-personalize-cta]');
  const personalizeCtaLabel = section.querySelector('[data-wl-personalize-cta-label]');
  const variantIdInput = section.querySelector('[data-wl-variant-id]');
  const pieceCountInput = section.querySelector('[data-wl-piece-count]');
  const atcForm = section.querySelector('[data-wl-atc-form]');
  const atcBtn = section.querySelector('[data-wl-atc-btn]');
  const mobileAtcBtn = section.querySelector('[data-wl-mobile-atc-trigger]');
  const atcTextEls = [...section.querySelectorAll('[data-wl-atc-text]')];
  const atcSpinner = section.querySelector('[data-wl-atc-spinner]');
  const atcError = section.querySelector('[data-wl-atc-error]');
  const descEl = section.querySelector('[data-wl-dynamic-description]');
  const zoomIconHtml = section.querySelector('[data-wl-icon-zoom]')?.innerHTML || '';
  const editIconHtml = section.querySelector('[data-wl-icon-edit]')?.innerHTML || '';

  // Lightbox elements
  const lightbox = section.querySelector('[data-wl-lightbox]');
  const lightboxImg = section.querySelector('[data-wl-lightbox-img]');
  const lightboxCounter = section.querySelector('[data-wl-lightbox-counter]');
  const lightboxPrev = section.querySelector('[data-wl-lightbox-prev]');
  const lightboxNext = section.querySelector('[data-wl-lightbox-next]');

  // Cover Modal elements
  const coverModal = section.querySelector('[data-wl-cover-modal]');
  const modalBadge = section.querySelector('[data-wl-modal-badge]');
  const modalTitle = section.querySelector('[data-wl-modal-title]');
  const modalImgWrap = section.querySelector('[data-wl-modal-image-wrap]');
  const modalImg = section.querySelector('[data-wl-modal-image]');
  const modalDesc = section.querySelector('[data-wl-modal-desc]');
  const modalRich = section.querySelector('[data-wl-modal-rich]');
  const modalExtra = section.querySelector('[data-wl-modal-extra]');

  // ---------------------------------------------------------------------------
  // 1. Media Filtering & Gallery Rendering
  // ---------------------------------------------------------------------------
  const getVariantMedia = (prod, variant) => {
    const allImages = (prod.media || []).filter((m) => m.media_type === 'image');
    if (!allImages.length) return [];
    if (!variant?.featured_media_id) return allImages;

    const allFeaturedIds = new Set(
      (prod.variants || []).map((v) => v.featured_media_id).filter((id) => id != null)
    );
    const startIdx = allImages.findIndex((m) => Number(m.id) === Number(variant.featured_media_id));
    if (startIdx === -1) return allImages;

    const result = [allImages[startIdx]];
    for (let i = startIdx + 1; i < allImages.length; i++) {
      if (allFeaturedIds.has(allImages[i].id)) break;
      result.push(allImages[i]);
    }
    return result;
  };

  const getTagPositions = (prod) => {
    const rawCoords = prod?.tag_coords;
    const defaults = {
      top: parseFloat(section.dataset.tagTop) || 43,
      left: parseFloat(section.dataset.tagLeft) || 66,
      rotate: parseFloat(section.dataset.tagRotate) || 0,
      size: section.dataset.tagSize || '1.05vw',
      sizeMobile: section.dataset.tagSizeMobile || '2.4vw',
      color: section.dataset.tagColor || '#e5c158',
    };

    if (!rawCoords) return [defaults];

    try {
      const parsed = typeof rawCoords === 'string' ? JSON.parse(rawCoords) : rawCoords;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p) => ({ ...defaults, ...p }));
      }
      if (parsed && typeof parsed === 'object') {
        return [{ ...defaults, ...parsed }];
      }
    } catch (e) {
      console.warn('[LuggagePDP] Invalid personalize_tag_coords JSON:', e);
    }
    return [defaults];
  };

  const renderTagOverlays = () => {
    const clean = state.engravingRaw.trim().toUpperCase();
    const layers = section.querySelectorAll('[data-wl-tag-layer]');
    const positions = getTagPositions(state.activeProduct);

    layers.forEach((layer) => {
      layer.innerHTML = '';
      if (!clean) return;

      positions.forEach((pos) => {
        const span = document.createElement('span');
        span.className = 'wl-personalize__tag-text';
        span.setAttribute('data-wl-tag-text', '');
        span.textContent = clean;
        span.style.setProperty('--wl-tag-top', `${pos.top}%`);
        span.style.setProperty('--wl-tag-left', `${pos.left}%`);
        span.style.setProperty('--wl-tag-rotate', `${pos.rotate || 0}deg`);
        if (pos.size) span.style.setProperty('--wl-tag-size', pos.size);
        if (pos.sizeMobile) span.style.setProperty('--wl-tag-size-mobile', pos.sizeMobile);
        if (pos.color) span.style.setProperty('--wl-tag-color', pos.color);
        layer.appendChild(span);
      });
    });
  };

  const renderGallery = () => {
    const mediaList = getVariantMedia(state.activeProduct, state.activeVariant);
    state.activeMedia = mediaList;

    if (desktopGrid) {
      desktopGrid.innerHTML = mediaList
        .map((m, idx) => {
          const isHero = idx === 0;
          return `
            <div
              class="wl-gallery__item${isHero ? ' wl-gallery__item--hero' : ''}"
              data-wl-gallery-item
              data-media-id="${m.id}"
              data-media-index="${idx}"
              role="button"
              tabindex="0"
              aria-label="Open full-screen image ${idx + 1}"
            >
              <img
                src="${m.src_desktop}"
                alt="${escapeHtml(m.alt || state.activeProduct.title)}"
                width="${m.width || 1200}"
                height="${m.height || 1200}"
                loading="${isHero ? 'eager' : 'lazy'}"
                class="wl-gallery__img"
              >
              ${isHero ? '<div class="wl-personalize__tag-layer" data-wl-tag-layer aria-hidden="true"></div>' : ''}
              <span class="wl-gallery__zoom-btn" aria-hidden="true">${zoomIconHtml}</span>
            </div>
          `;
        })
        .join('');
    }

    if (mobileTrack) {
      mobileTrack.innerHTML = mediaList
        .map((m, idx) => {
          const isHero = idx === 0;
          return `
            <div
              class="wl-gallery__mobile-slide"
              data-wl-gallery-item
              data-media-id="${m.id}"
              data-media-index="${idx}"
            >
              <img
                src="${m.src_mobile || m.src_desktop}"
                alt="${escapeHtml(m.alt || state.activeProduct.title)}"
                width="${m.width || 900}"
                height="${m.height || 900}"
                loading="${isHero ? 'eager' : 'lazy'}"
                class="wl-gallery__img"
              >
              ${isHero ? '<div class="wl-personalize__tag-layer" data-wl-tag-layer aria-hidden="true"></div>' : ''}
            </div>
          `;
        })
        .join('');
      mobileTrack.scrollLeft = 0;
    }

    if (mobileCounter) {
      mobileCounter.textContent = mediaList.length > 0 ? `1/${mediaList.length}` : '0/0';
    }

    renderTagOverlays();
  };

  // Sync mobile counter on scroll
  mobileTrack?.addEventListener(
    'scroll',
    () => {
      if (!mobileCounter || !state.activeMedia.length) return;
      const w = mobileTrack.clientWidth || 1;
      const idx = Math.min(state.activeMedia.length, Math.max(1, Math.round(mobileTrack.scrollLeft / w) + 1));
      mobileCounter.textContent = `${idx}/${state.activeMedia.length}`;
    },
    { passive: true }
  );

  // ---------------------------------------------------------------------------
  // 2. Product Info, Cover Popup, Swatches & Options Rendering
  // ---------------------------------------------------------------------------
  const renderCoverSection = (prod) => {
    const cp = prod.cover_popup || {};
    const visible = Boolean(prod.enable_cover_popup && cp.title);
    if (coverWrap) coverWrap.hidden = !visible;
    if (!visible) return;

    if (coverBadgeEl) {
      coverBadgeEl.textContent = cp.badge || '';
      coverBadgeEl.hidden = !cp.badge;
    }
    if (coverHeadingEl) coverHeadingEl.textContent = cp.title || '';
    if (coverShortEl) coverShortEl.textContent = cp.short_description || '';

    if (modalBadge) {
      modalBadge.textContent = cp.badge || '';
      modalBadge.hidden = !cp.badge;
    }
    if (modalTitle) modalTitle.textContent = cp.title || '';
    if (modalImgWrap && modalImg) {
      if (cp.image) {
        modalImg.src = cp.image;
        modalImg.alt = cp.title || prod.title;
        modalImgWrap.hidden = false;
      } else {
        modalImgWrap.hidden = true;
      }
    }
    if (modalDesc) {
      modalDesc.textContent = cp.description || '';
      modalDesc.hidden = !cp.description;
    }
    if (modalRich) {
      modalRich.innerHTML = cp.rich_text || '';
      modalRich.hidden = !cp.rich_text;
    }
    if (modalExtra) {
      modalExtra.textContent = cp.additional_info || '';
      modalExtra.hidden = !cp.additional_info;
    }
  };

  const renderSwatches = () => {
    if (!swatchesEl) return;
    const prod = state.activeProduct;
    const colorIdx = getColorOptionIndex(prod);
    if (colorIdx === -1) {
      swatchesEl.hidden = true;
      swatchesEl.innerHTML = '';
      return;
    }

    const colorOpt = prod.options[colorIdx];
    const activeColor = state.activeVariant?.options?.[colorIdx];
    swatchesEl.hidden = false;

    swatchesEl.innerHTML = (colorOpt.values || [])
      .map((val) => {
        const matchVariant =
          (prod.variants || []).find((v) => v.options?.[colorIdx] === val && v.available) ||
          (prod.variants || []).find((v) => v.options?.[colorIdx] === val);
        const isSelected = val === activeColor;
        const isSoldOut = !matchVariant?.available;
        const img = matchVariant?.image || prod.featured_image || '';
        return `
          <button
            type="button"
            class="wl-swatches__btn${isSelected ? ' is-selected' : ''}${isSoldOut ? ' is-sold-out' : ''}"
            data-wl-swatch
            data-color-value="${escapeHtml(val)}"
            aria-label="Color: ${escapeHtml(val)}"
            aria-pressed="${isSelected ? 'true' : 'false'}"
            title="${escapeHtml(val)}"
          >
            ${img ? `<img src="${img}" alt="${escapeHtml(val)}" width="56" height="64" loading="eager">` : ''}
            ${
              isSelected
                ? `<span class="wl-swatches__edit-badge" aria-hidden="true">${editIconHtml}</span>`
                : ''
            }
          </button>
        `;
      })
      .join('');
  };

  const renderPriceAndAvailability = () => {
    const v = state.activeVariant;
    if (!v) return;

    if (priceEl) priceEl.textContent = v.price_formatted;
    if (comparePriceEl) {
      if (v.compare_at_price > v.price && v.compare_at_price_formatted) {
        comparePriceEl.textContent = `MRP: ${v.compare_at_price_formatted}`;
        comparePriceEl.hidden = false;
      } else {
        comparePriceEl.hidden = true;
      }
    }
    if (installmentEl && v.installment_formatted) {
      installmentEl.textContent = v.installment_formatted;
    }

    if (variantIdInput) variantIdInput.value = String(v.id);
    if (pieceCountInput) pieceCountInput.value = String(state.activeProduct.piece_count || 1);

    const available = Boolean(v.available);
    if (atcBtn) atcBtn.disabled = !available;
    if (mobileAtcBtn) mobileAtcBtn.disabled = !available;
    atcTextEls.forEach((el) => {
      el.textContent = available ? 'ADD TO CART' : 'SOLD OUT';
    });
  };

  const notifyCompareSection = () => {
    document.dispatchEvent(
      new CustomEvent('wl:luggage-product-changed', {
        detail: {
          product: state.activeProduct,
          variant: state.activeVariant,
        },
      })
    );
  };

  const syncPersonalizeModalMeta = () => {
    const prod = state.activeProduct;
    const v = state.activeVariant;
    if (personalizeModalTitle && prod?.title) {
      personalizeModalTitle.textContent = prod.title;
    }
    if (personalizeModalPrice && v?.price_formatted) {
      personalizeModalPrice.textContent = v.price_formatted;
    }
    if (personalizeModalCompare && v) {
      if (v.compare_at_price > v.price && v.compare_at_price_formatted) {
        personalizeModalCompare.textContent = v.compare_at_price_formatted;
        personalizeModalCompare.hidden = false;
      } else {
        personalizeModalCompare.hidden = true;
      }
    }
  };

  const syncPersonalizeProductState = (prod) => {
    const enabled = prod?.enable_personalisation !== false;
    if (personalizeTabBtn) personalizeTabBtn.hidden = !enabled;
    if (personalizeCta) personalizeCta.hidden = !enabled;

    const fee = Number(prod?.engraving_price) || 400;
    if (personalizeHint) {
      personalizeHint.textContent = `+\u20B9${fee} for personalisation. Personalised products cannot be returned.`;
    }

    syncPersonalizeModalMeta();

    if (!enabled) {
      if (personalizeInput) personalizeInput.value = '';
      if (personalizeModal && !personalizeModal.hidden) closePersonalizeModal(false);
      syncPersonalizeUI();
    }
  };

  const selectProduct = (newProductId) => {
    const nextProd = productsById.get(Number(newProductId));
    if (!nextProd || Number(nextProd.id) === Number(state.activeProduct.id)) return;

    const prevColorIdx = getColorOptionIndex(state.activeProduct);
    const prevColor = prevColorIdx !== -1 ? state.activeVariant?.options?.[prevColorIdx] : null;

    state.activeProduct = nextProd;
    state.activeVariant = findInitialVariant(nextProd, null, prevColor);

    if (titleEl) titleEl.textContent = nextProd.title;
    if (breadcrumbTitleEl) breadcrumbTitleEl.textContent = nextProd.title;
    if (descEl && nextProd.description) descEl.innerHTML = nextProd.description;

    optionBtns.forEach((btn) => {
      const selected = Number(btn.dataset.productId) === Number(nextProd.id);
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });

    renderCoverSection(nextProd);
    renderSwatches();
    renderPriceAndAvailability();
    syncPersonalizeProductState(nextProd);
    renderGallery();
    notifyCompareSection();
  };

  // Luggage option click
  optionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectProduct(btn.dataset.productId);
    });
  });

  // Color swatch click
  swatchesEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wl-swatch]');
    if (!btn) return;
    const colorValue = btn.dataset.colorValue;
    const prod = state.activeProduct;
    const colorIdx = getColorOptionIndex(prod);
    if (colorIdx === -1) return;

    const nextVariant = findMatchingVariant(prod, colorValue, state.engravingRaw.trim().length > 0);

    if (!nextVariant) return;
    state.activeVariant = nextVariant;

    renderSwatches();
    renderPriceAndAvailability();
    syncPersonalizeModalMeta();
    renderGallery();
    notifyCompareSection();
  });

  // ---------------------------------------------------------------------------
  // 3. Tabs & Inline Personalization (NEVER mutates window.location)
  // ---------------------------------------------------------------------------
  const setActiveTab = (tabName) => {
    tabBtns.forEach((btn) => {
      const active = btn.dataset.wlTab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  };

  let previousPersonalizeFocusEl = null;

  const closePersonalizeModal = (restoreFocus = true) => {
    if (!personalizeModal || personalizeModal.hidden) return;
    if (personalizeInput) personalizeInput.value = state.engravingRaw;
    syncModalDraftPreview();
    personalizeModal.hidden = true;
    document.body.classList.remove('overflow-hidden');
    if (state.engravingRaw.trim().length > 0) {
      setActiveTab('personalize');
    } else {
      setActiveTab('colors');
    }
    if (restoreFocus) previousPersonalizeFocusEl?.focus?.();
  };

  const openPersonalizeInterface = (shouldFocus = true) => {
    if (state.activeProduct?.enable_personalisation === false || !personalizeModal) return;
    if (personalizeInput) personalizeInput.value = state.engravingRaw;
    syncModalDraftPreview();
    syncPersonalizeModalMeta();
    setActiveTab('personalize');
    previousPersonalizeFocusEl = document.activeElement;
    personalizeModal.hidden = false;
    document.body.classList.add('overflow-hidden');
    if (shouldFocus) {
      setTimeout(() => personalizeInput?.focus(), 60);
    }
  };

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.wlTab;
      if (tab === 'colors') {
        setActiveTab('colors');
        swatchesEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (tab === 'personalize') {
        openPersonalizeInterface(true);
      } else if (tab === 'compare') {
        const compareSection = document.querySelector('[data-wl-compare-section]');
        compareSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  personalizeCta?.addEventListener('click', () => {
    openPersonalizeInterface(true);
  });

  const syncModalDraftPreview = () => {
    if (!personalizeInput) return;
    if (personalizeInput.value.length > 7) {
      personalizeInput.value = personalizeInput.value.slice(0, 7);
    }
    const raw = personalizeInput.value;
    const clean = raw.trim();
    const upper = clean.toUpperCase();

    if (personalizeCounter) {
      personalizeCounter.textContent = `${raw.length}/7`;
    }
    if (personalizeModalTagText) {
      personalizeModalTagText.textContent = upper;
      personalizeModalTagText.classList.toggle('is-long', upper.length >= 6);
    }
    if (personalizeError) {
      if (raw.length > 0 && clean.length === 0) {
        personalizeError.textContent = 'Enter letters or numbers — spaces alone cannot be engraved.';
        personalizeError.hidden = false;
      } else {
        personalizeError.textContent = '';
        personalizeError.hidden = true;
      }
    }
  };

  const syncPersonalizeUI = () => {
    if (!personalizeInput) return;
    syncModalDraftPreview();
    const clean = personalizeInput.value.trim();
    const upper = clean.toUpperCase();
    state.engravingRaw = upper;

    if (personalizeCtaLabel) {
      personalizeCtaLabel.textContent = upper ? `PERSONALISED: ${upper}` : 'PERSONALISE';
    }

    const engIdx = getEngravingOptionIndex(state.activeProduct);
    if (engIdx !== -1) {
      const colorIdx = getColorOptionIndex(state.activeProduct);
      const curColor = colorIdx !== -1 ? state.activeVariant?.options?.[colorIdx] : null;
      const matched = findMatchingVariant(state.activeProduct, curColor, upper.length > 0);
      if (matched && Number(matched.id) !== Number(state.activeVariant?.id)) {
        state.activeVariant = matched;
        renderPriceAndAvailability();
        syncPersonalizeModalMeta();
      }
    }

    renderTagOverlays();
  };

  personalizeInput?.addEventListener('input', syncModalDraftPreview);

  personalizeClear?.addEventListener('click', () => {
    if (!personalizeInput) return;
    personalizeInput.value = '';
    syncPersonalizeUI();
    personalizeInput.focus();
  });

  personalizeApply?.addEventListener('click', () => {
    const raw = personalizeInput ? personalizeInput.value : '';
    const clean = raw.trim();
    if (raw.length > 0 && clean.length === 0) {
      if (personalizeError) {
        personalizeError.textContent = 'Enter letters or numbers — spaces alone cannot be engraved.';
        personalizeError.hidden = false;
      }
      personalizeInput?.focus();
      return;
    }
    syncPersonalizeUI();
    closePersonalizeModal(true);
  });

  personalizeModal?.addEventListener('click', (e) => {
    if (e.target.closest('[data-wl-personalize-close]')) {
      closePersonalizeModal(true);
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Full-Screen Image Carousel Lightbox
  // ---------------------------------------------------------------------------
  let previousFocusEl = null;

  const updateLightboxSlide = () => {
    if (!state.activeMedia.length || !lightboxImg) return;
    const item = state.activeMedia[state.lightboxIndex];
    lightboxImg.src = item.src_lightbox || item.src_desktop;
    lightboxImg.alt = item.alt || state.activeProduct.title;
    if (lightboxCounter) {
      lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${state.activeMedia.length}`;
    }
  };

  const openLightbox = (index) => {
    if (!lightbox || !state.activeMedia.length) return;
    previousFocusEl = document.activeElement;
    state.lightboxIndex = Math.max(0, Math.min(index, state.activeMedia.length - 1));
    updateLightboxSlide();
    lightbox.hidden = false;
    document.body.classList.add('overflow-hidden');
    lightbox.querySelector('[data-wl-lightbox-close]')?.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove('overflow-hidden');
    previousFocusEl?.focus?.();
  };

  section.addEventListener('click', (e) => {
    const galleryItem = e.target.closest('[data-wl-gallery-item]');
    if (galleryItem) {
      const idx = parseInt(galleryItem.dataset.mediaIndex, 10) || 0;
      openLightbox(idx);
      return;
    }

    if (e.target.closest('[data-wl-lightbox-close]')) {
      closeLightbox();
    }
  });

  section.addEventListener('keydown', (e) => {
    const galleryItem = e.target.closest('[data-wl-gallery-item]');
    if (galleryItem && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openLightbox(parseInt(galleryItem.dataset.mediaIndex, 10) || 0);
    }
  });

  lightboxPrev?.addEventListener('click', () => {
    if (!state.activeMedia.length) return;
    state.lightboxIndex = (state.lightboxIndex - 1 + state.activeMedia.length) % state.activeMedia.length;
    updateLightboxSlide();
  });

  lightboxNext?.addEventListener('click', () => {
    if (!state.activeMedia.length) return;
    state.lightboxIndex = (state.lightboxIndex + 1) % state.activeMedia.length;
    updateLightboxSlide();
  });

  // ---------------------------------------------------------------------------
  // 5. Cover Popup Modal
  // ---------------------------------------------------------------------------
  const openCoverModal = () => {
    if (!coverModal || !state.activeProduct.enable_cover_popup) return;
    previousFocusEl = document.activeElement;
    coverModal.hidden = false;
    document.body.classList.add('overflow-hidden');
    coverModal.querySelector('[data-wl-cover-close]')?.focus();
  };

  const closeCoverModal = () => {
    if (!coverModal || coverModal.hidden) return;
    coverModal.hidden = true;
    document.body.classList.remove('overflow-hidden');
    previousFocusEl?.focus?.();
  };

  coverTrigger?.addEventListener('click', openCoverModal);
  coverModal?.addEventListener('click', (e) => {
    if (e.target.closest('[data-wl-cover-close]')) closeCoverModal();
  });

  document.addEventListener('keydown', (e) => {
    if (personalizeModal && !personalizeModal.hidden && e.key === 'Escape') {
      closePersonalizeModal(true);
    } else if (lightbox && !lightbox.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') lightboxPrev?.click();
      else if (e.key === 'ArrowRight') lightboxNext?.click();
    } else if (coverModal && !coverModal.hidden && e.key === 'Escape') {
      closeCoverModal();
    }
  });

  // ---------------------------------------------------------------------------
  // 6. Pincode Checker
  // ---------------------------------------------------------------------------
  const pincodeInput = section.querySelector('[data-wl-pincode-input]');
  const pincodeCheckBtn = section.querySelector('[data-wl-pincode-check]');
  const pincodeResult = section.querySelector('[data-wl-pincode-result]');

  pincodeCheckBtn?.addEventListener('click', () => {
    if (!pincodeInput || !pincodeResult) return;
    const pin = pincodeInput.value.trim();
    pincodeResult.hidden = false;
    if (!/^\d{6}$/.test(pin)) {
      pincodeResult.textContent = 'Please enter a valid 6-digit pincode.';
      pincodeResult.classList.add('text-error');
      pincodeResult.classList.remove('text-success');
      return;
    }
    pincodeResult.textContent = `Delivery available to ${pin}. Estimated dispatch within 24 hours.`;
    pincodeResult.classList.remove('text-error');
    pincodeResult.classList.add('text-success');
  });

  // ---------------------------------------------------------------------------
  // 7. Add to Cart + Engraving Synchronization
  // ---------------------------------------------------------------------------
  const setAtcLoading = (loading) => {
    if (atcBtn) atcBtn.disabled = loading || !state.activeVariant?.available;
    if (mobileAtcBtn) mobileAtcBtn.disabled = loading || !state.activeVariant?.available;
    if (atcSpinner) atcSpinner.classList.toggle('hidden', !loading);
    atcTextEls.forEach((el) => el.classList.toggle('invisible', loading));
  };

  const handleAddToCart = async (event) => {
    if (event) event.preventDefault();
    if (!state.activeVariant?.available) return;

    const engravingAllowed = state.activeProduct.enable_personalisation !== false;
    const cleanEngraving = engravingAllowed ? state.engravingRaw.trim().toUpperCase() : '';

    if (atcError) {
      atcError.hidden = true;
      atcError.textContent = '';
    }

    setAtcLoading(true);
    const cartDrawer = document.querySelector('cart-drawer');
    const drawerSectionId = cartDrawer?.dataset?.sectionId;
    const sections = drawerSectionId ? [drawerSectionId] : [];

    try {
      await CartStore.init();
      cartDrawer?.open();
      CartStore.addPending();

      const targetVariant = findMatchingVariant(
        state.activeProduct,
        getColorOptionIndex(state.activeProduct) !== -1
          ? state.activeVariant?.options?.[getColorOptionIndex(state.activeProduct)]
          : null,
        cleanEngraving.length > 0
      ) || state.activeVariant;

      const itemPayload = {
        id: Number(targetVariant.id),
        quantity: 1,
      };
      if (cleanEngraving.length > 0) {
        const engravingPrice = Number(state.activeProduct.engraving_price) || 400;
        itemPayload.properties = {
          'Engraving Text': cleanEngraving,
          'Engraving Price': String(engravingPrice),
        };
      }

      const jsonBody = { items: [itemPayload] };
      if (sections.length) {
        jsonBody.sections = sections.join(',');
        jsonBody.sections_url = window.location.pathname;
      }

      const addRes = await CartAPI._fetch(`${CartAPI.getRoot()}${CartAPI.routes.add}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jsonBody),
      });

      if (drawerSectionId && addRes.sections?.[drawerSectionId] && cartDrawer) {
        cartDrawer._morphSection(addRes.sections[drawerSectionId]);
      }

      const cartData = await CartAPI.get();
      CartStore.addConfirm(cartData);
    } catch (error) {
      CartStore.addRollback();
      const message = error?.description || error?.message || 'Unable to add item to cart.';
      if (cartDrawer) cartDrawer.showError(message);
      if (atcError) {
        atcError.textContent = message;
        atcError.hidden = false;
      }
    } finally {
      setAtcLoading(false);
    }
  };

  atcForm?.addEventListener('submit', handleAddToCart);
  mobileAtcBtn?.addEventListener('click', handleAddToCart);

  // Initial personalization state, tag overlay & compare sync
  syncPersonalizeProductState(state.activeProduct);
  renderTagOverlays();
  notifyCompareSection();

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
});
