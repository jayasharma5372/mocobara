(() => {
  const EngravingCartSync = {
    _config: null,
    _allFeeVariantIds: new Set(),
    _syncPromise: Promise.resolve(),
    _isSyncing: false,

    getConfig() {
      if (this._config) return this._config;
      const el = document.getElementById('wl-engraving-config');
      if (!el) {
        this._config = { enabled: false, productId: null, tiers: {}, productVariants: [] };
        return this._config;
      }
      try {
        const raw = JSON.parse(el.textContent);
        const tiers = { ...(raw.tiers || {}) };
        if (raw.extendedTiersRaw && typeof raw.extendedTiersRaw === 'string' && raw.extendedTiersRaw.trim()) {
          try {
            const extra = JSON.parse(raw.extendedTiersRaw);
            Object.entries(extra).forEach(([k, v]) => {
              const parsed = parseInt(v, 10);
              if (!Number.isNaN(parsed) && parsed > 0) tiers[String(k)] = parsed;
            });
          } catch (e) {
            console.warn('[EngravingCartSync] Invalid extendedTiersRaw JSON:', e);
          }
        }
        this._allFeeVariantIds = new Set();
        Object.values(tiers).forEach((id) => {
          if (id) this._allFeeVariantIds.add(Number(id));
        });
        (raw.productVariants || []).forEach((v) => {
          if (v?.id) this._allFeeVariantIds.add(Number(v.id));
        });

        this._config = { ...raw, tiers };
      } catch (e) {
        console.error('[EngravingCartSync] Failed to parse config:', e);
        this._config = { enabled: false, productId: null, tiers: {}, productVariants: [] };
      }
      return this._config;
    },

    isEngravingFeeItem(item) {
      if (!item) return false;
      const cfg = this.getConfig();
      if (item.properties && String(item.properties._is_engraving_fee) === 'true') return true;
      if (this._allFeeVariantIds.has(Number(item.variant_id))) return true;
      if (cfg.productId && Number(item.product_id) === Number(cfg.productId)) return true;
      return false;
    },

    calculatePersonalizedPieces(cart) {
      let totalPieces = 0;
      const feeItems = [];

      for (const item of cart?.items ?? []) {
        if (this.isEngravingFeeItem(item)) {
          feeItems.push(item);
          continue;
        }
        const rawEngraving = item.properties?.Engraving ?? item.properties?.engraving ?? '';
        const clean = String(rawEngraving).trim();
        if (clean.length > 0) {
          const rawCount = parseInt(item.properties?._luggage_piece_count, 10);
          const pieceCount = !Number.isNaN(rawCount) && rawCount > 0 ? rawCount : 1;
          totalPieces += pieceCount * (item.quantity || 1);
        }
      }

      return { totalPieces, feeItems };
    },

    getTargetVariantForPieces(totalPieces) {
      if (totalPieces <= 0) return { variantId: null, tierMissing: false };
      const cfg = this.getConfig();
      const variantId = cfg.tiers?.[String(totalPieces)] ?? null;
      return {
        variantId: variantId ? Number(variantId) : null,
        tierMissing: !variantId,
      };
    },

    async syncCart({ sections = [], cartData = null } = {}) {
      const run = async () => {
        const cfg = this.getConfig();
        if (!cfg.enabled) {
          const cart = cartData || (await CartAPI.get());
          return { cart, sectionsHtml: null, tierMissing: false, changed: false };
        }

        this._isSyncing = true;
        try {
          let cart = cartData || (await CartAPI.get());
          const { totalPieces, feeItems } = this.calculatePersonalizedPieces(cart);
          const { variantId: targetVariantId, tierMissing } = this.getTargetVariantForPieces(totalPieces);

          if (tierMissing) {
            document.dispatchEvent(
              new CustomEvent('wl:engraving-tier-missing', { detail: { totalPieces } })
            );
          }

          // Check if current fee lines already match target exactly
          if (!targetVariantId) {
            if (feeItems.length === 0) {
              return { cart, sectionsHtml: null, tierMissing, changed: false };
            }
          } else if (
            feeItems.length === 1 &&
            Number(feeItems[0].variant_id) === targetVariantId &&
            feeItems[0].quantity === 1 &&
            String(feeItems[0].properties?._engraving_pieces || '') === String(totalPieces)
          ) {
            return { cart, sectionsHtml: null, tierMissing, changed: false };
          }

          let latestResponse = null;
          let keepExistingKey = null;

          if (targetVariantId) {
            const matching = feeItems.find(
              (f) =>
                Number(f.variant_id) === targetVariantId &&
                String(f.properties?._engraving_pieces || '') === String(totalPieces)
            );
            if (matching) keepExistingKey = matching.key;
          }

          // 1. Remove unwanted / duplicate fee lines or fix quantity on kept line
          const updates = {};
          let needsUpdate = false;
          for (const fee of feeItems) {
            if (keepExistingKey && fee.key === keepExistingKey) {
              if (fee.quantity !== 1) {
                updates[fee.key] = 1;
                needsUpdate = true;
              }
            } else {
              updates[fee.key] = 0;
              needsUpdate = true;
            }
          }

          if (needsUpdate) {
            const passSections = !targetVariantId || keepExistingKey ? sections : [];
            latestResponse = await CartAPI.update({ updates }, passSections);
            cart = latestResponse;
          }

          // 2. Add target fee variant if not already kept
          if (targetVariantId && !keepExistingKey) {
            const fd = new FormData();
            fd.append('id', String(targetVariantId));
            fd.append('quantity', '1');
            fd.append('properties[_is_engraving_fee]', 'true');
            fd.append('properties[_engraving_pieces]', String(totalPieces));
            const addRes = await CartAPI.add(fd, sections);
            latestResponse = addRes;
            cart = await CartAPI.get();
          }

          return {
            cart,
            sectionsHtml: latestResponse?.sections || null,
            tierMissing,
            changed: true,
          };
        } finally {
          this._isSyncing = false;
        }
      };

      this._syncPromise = this._syncPromise.then(run, run);
      return this._syncPromise;
    },

    async ensureSynced() {
      await this._syncPromise;
      return this.syncCart();
    },

    async addLuggageItem({ variantId, quantity = 1, engravingText = '', pieceCount = 1, sections = [] }) {
      const fd = new FormData();
      fd.append('id', String(variantId));
      fd.append('quantity', String(quantity));

      const cleanEngraving = String(engravingText || '').trim();
      if (cleanEngraving.length > 0) {
        fd.append('properties[Engraving]', cleanEngraving);
        fd.append('properties[_luggage_piece_count]', String(Math.max(1, parseInt(pieceCount, 10) || 1)));
      }

      const addResult = await CartAPI.add(fd, sections);
      const syncResult = await this.syncCart({ sections });

      return {
        cart: syncResult.cart,
        sectionsHtml: syncResult.sectionsHtml || addResult.sections || null,
        tierMissing: syncResult.tierMissing,
      };
    },
  };

  window.EngravingCartSync = EngravingCartSync;

  document.addEventListener('DOMContentLoaded', () => {
    // Reconcile any stale cart state on initial load without interrupting UI
    if (typeof CartAPI !== 'undefined' && typeof CartStore !== 'undefined') {
      EngravingCartSync.syncCart().then((res) => {
        if (res?.changed && res.cart) {
          CartStore.confirm(res.cart);
        }
      }).catch((err) => {
        console.warn('[EngravingCartSync] Initial sync skipped:', err);
      });
    }
  });
})();
