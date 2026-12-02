import { calculateCatalogPrice } from "../../../super-admin/orders/order-pricing";
import { createQuotationVariantSelector } from "./quotation-variant";
import type { ProductData } from "./quotationForm";

type QuotationTier = {
  minQuantity: number;
  maxQuantity?: number | null;
  quantityLabel?: string;
  unitPrice: number;
};

type QuotationAttributes = Record<string, string[]>;

export function getQuotationCatalogPricing(
  product: ProductData,
  selections: QuotationAttributes,
  quantity: number,
) {
  const selector = createQuotationVariantSelector(product);

  const variant = selector.resolveVariant(selections);

  return calculateCatalogPrice(product, variant, selections, quantity);
}

export function buildQuotationCatalogTiers(
  product: ProductData,
  selections: QuotationAttributes,
): QuotationTier[] {
  const pricing = getQuotationCatalogPricing(product, selections, 1);

  if (pricing.activeTiers.length === 0) {
    return [
      {
        minQuantity: 1,
        maxQuantity: undefined,
        quantityLabel: "Pcs",
        unitPrice: pricing.baseUnitPrice,
      },
    ];
  }

  return [...pricing.activeTiers]
    .sort((a, b) => a.minQuantity - b.minQuantity)
    .map((tier) => ({
      minQuantity: tier.minQuantity,
      maxQuantity: tier.maxQuantity ?? undefined,
      quantityLabel: "Pcs",
      unitPrice: tier.price,
    }));
}

export function findQuotationTier(
  tiers: QuotationTier[],
  quantity: number,
  isManualProduct: boolean,
) {
  return [...tiers]
    .filter((tier) => {
      const min = Number(tier.minQuantity);
      const max = tier.maxQuantity == null ? null : Number(tier.maxQuantity);

      const price = Number(tier.unitPrice);

      return (
        Number.isInteger(min) &&
        min >= 1 &&
        (max === null || (Number.isInteger(max) && max >= min)) &&
        Number.isFinite(price) &&
        (isManualProduct ? price > 0 : price >= 0)
      );
    })
    .sort((a, b) => Number(a.minQuantity) - Number(b.minQuantity))
    .find(
      (tier) =>
        quantity >= Number(tier.minQuantity) &&
        (tier.maxQuantity == null || quantity <= Number(tier.maxQuantity)),
    );
}

// ==========================================
// REPRICE TIERS WHEN ATTRIBUTES CHANGE
// ==========================================
export function repriceQuotationTiers(
  product: ProductData,
  currentTiers: QuotationTier[],
  previousSelections: QuotationAttributes,
  nextSelections: QuotationAttributes,
): QuotationTier[] {
  const previousCatalogTiers = buildQuotationCatalogTiers(
    product,
    previousSelections,
  );

  const nextCatalogTiers = buildQuotationCatalogTiers(product, nextSelections);

  // Deteksi apakah admin masih menggunakan
  // tier otomatis dari master product.
  const isAutomatic =
    currentTiers.length === previousCatalogTiers.length &&
    currentTiers.every((tier, index) => {
      const previous = previousCatalogTiers[index];

      return (
        Number(tier.minQuantity) === previous.minQuantity &&
        (tier.maxQuantity ?? null) === (previous.maxQuantity ?? null) &&
        Number(tier.unitPrice) === previous.unitPrice &&
        (tier.quantityLabel || "Pcs") === (previous.quantityLabel || "Pcs")
      );
    });

  // Jika masih menggunakan tier otomatis,
  // ambil struktur tier varian terbaru.
  if (isAutomatic || currentTiers.length === 0) {
    return nextCatalogTiers;
  }

  // Jika tier sudah disesuaikan admin,
  // pertahankan rentang qty dan selisih harganya.
  return currentTiers.map((tier) => {
    const quantity = Number(tier.minQuantity || 1);

    const previousPricing = getQuotationCatalogPricing(
      product,
      previousSelections,
      quantity,
    );

    const nextPricing = getQuotationCatalogPricing(
      product,
      nextSelections,
      quantity,
    );

    const difference = nextPricing.unitPrice - previousPricing.unitPrice;

    return {
      ...tier,
      unitPrice: Math.max(0, Number(tier.unitPrice || 0) + difference),
    };
  });
}
