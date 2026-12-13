const NO_CHANGES = { operations: [] };
const MAX_ENGRAVING_CHARS = 7;

const CHARGE_BY_TYPE = {
  luggage_single: 400,
  single: 400,
  1: 400,
  luggage_set_2: 800,
  set_of_2: 800,
  set_2: 800,
  2: 800,
  luggage_set_3: 1200,
  set_of_3: 1200,
  set_3: 1200,
  3: 1200,
};

/**
 * Determine engraving surcharge per unit from `custom.luggage_product_type`
 * (primary: luggage_single=400, luggage_set_2=800, luggage_set_3=1200),
 * falling back to `custom.luggage_piece_count` / `custom.luggage_set_count`.
 */
const getCharge = (luggageProductTypeValue, pieceCountValue, setCountValue) => {
  const raw = String(luggageProductTypeValue ?? '').trim().toLowerCase();
  if (raw) {
    let normalized = raw;
    if (raw.startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          normalized = String(parsed[0] ?? '').trim().toLowerCase();
        }
      } catch {
        // Keep raw string fallback
      }
    }

    if (CHARGE_BY_TYPE[normalized] != null) return CHARGE_BY_TYPE[normalized];
    if (normalized.includes('3')) return 1200;
    if (normalized.includes('2')) return 800;
    if (normalized.includes('1') || normalized.includes('single')) return 400;
  }

  const numericPiece = Number.parseInt(pieceCountValue ?? setCountValue, 10);
  if (numericPiece === 1) return 400;
  if (numericPiece === 2) return 800;
  if (numericPiece === 3) return 1200;

  return 0;
};

export function run(input) {
  const operations = [];

  for (const line of input?.cart?.lines || []) {
    const engravingText = (line.engravingText?.value ?? '').trim();
    if (engravingText.length < 1 || engravingText.length > MAX_ENGRAVING_CHARS) continue;

    const product = line.merchandise?.product;
    if (!product) continue;

    const enabledVal = product.enablePersonalisation?.value ?? product.enablePersonalization?.value;
    if (enabledVal === 'false') continue;

    const charge = getCharge(
      product.luggageProductType?.value,
      product.luggagePieceCount?.value,
      product.luggageSetCount?.value
    );
    if (charge === 0) continue;

    const baseUnitPrice = Number.parseFloat(line.cost?.amountPerQuantity?.amount);
    if (!Number.isFinite(baseUnitPrice)) continue;

    const newUnitPrice = Math.round((baseUnitPrice + charge) * 100) / 100;

    operations.push({
      lineUpdate: {
        cartLineId: line.id,
        price: {
          adjustment: {
            fixedPricePerUnit: {
              amount: newUnitPrice.toFixed(2),
            },
          },
        },
      },
    });
  }

  return operations.length > 0 ? { operations } : NO_CHANGES;
}
