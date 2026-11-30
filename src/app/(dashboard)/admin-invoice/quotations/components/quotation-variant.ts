import {
  createOrderVariantSelector,
  type AttributeSelections,
} from "../../../super-admin/orders/order-variant";

import type { ProductData } from "./quotationForm";

export type QuotationSelections = Record<string, string[]>;

export function createQuotationVariantSelector(product: ProductData) {
  const selector = createOrderVariantSelector(product);

  // Mendukung format array existing dan
  // format string dari data historis.
  function normalize(selections: Record<string, unknown>): QuotationSelections {
    const result: QuotationSelections = {};

    for (const [key, value] of Object.entries(selections || {})) {
      const values = Array.isArray(value) ? value : [value];

      result[key] = [
        ...new Set(
          values.filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          ),
        ),
      ];
    }

    return result;
  }

  function toPhysicalSelections(
    selections: QuotationSelections,
  ): AttributeSelections {
    const result: AttributeSelections = {};

    for (const attribute of selector.physicalAttributes) {
      const values = selections[attribute.attributeId] || [];

      if (values.length === 1) {
        result[attribute.attributeId] = values[0];
      }
    }

    return result;
  }

  function isOptionAvailable(
    attributeId: string,
    valueId: string,
    selections: QuotationSelections,
  ) {
    return selector.isOptionAvailable(
      attributeId,
      valueId,
      toPhysicalSelections(selections),
    );
  }

  function resolveVariant(selections: QuotationSelections) {
    return selector.resolveVariant(toPhysicalSelections(selections));
  }

  function toggleAttribute(
    attributeId: string,
    valueId: string,
    selections: QuotationSelections,
  ): QuotationSelections {
    if (!isOptionAvailable(attributeId, valueId, selections)) {
      return selections;
    }

    const next = { ...selections };

    // Atribut fisik: single selection.
    if (selector.isVariantAttribute(attributeId)) {
      const physical = selector.toggleAttribute(
        attributeId,
        valueId,
        toPhysicalSelections(selections),
      );

      for (const attr of selector.physicalAttributes) {
        delete next[attr.attributeId];

        if (physical[attr.attributeId]) {
          next[attr.attributeId] = [physical[attr.attributeId]];
        }
      }

      return next;
    }

    // Atribut tambahan: pertahankan
    // multiple selection Quotation.
    const current = next[attributeId] || [];

    const updated = current.includes(valueId)
      ? current.filter((id) => id !== valueId)
      : [...current, valueId];

    if (updated.length > 0) {
      next[attributeId] = updated;
    } else {
      delete next[attributeId];
    }

    return next;
  }

  function calculateExtra(selections: QuotationSelections): number {
    const selectedIds = new Set(Object.values(selections).flat());

    let total = 0;

    for (const attr of product.availableAttributes) {
      for (const value of attr.values) {
        if (selectedIds.has(value.valueId)) {
          total += Number(value.priceModifier || 0);
        }
      }
    }

    return total;
  }

  function validateSelections(selections: QuotationSelections): string | null {
    for (const [attributeId, values] of Object.entries(selections)) {
      const attribute = product.availableAttributes.find(
        (attr) => attr.attributeId === attributeId,
      );

      if (
        !attribute ||
        values.some(
          (id) => !attribute.values.some((value) => value.valueId === id),
        )
      ) {
        return "Terdapat atribut yang tidak valid.";
      }

      if (selector.isVariantAttribute(attributeId) && values.length !== 1) {
        return `${attribute.attributeName} hanya boleh memiliki satu pilihan.`;
      }
    }

    return selector.validateSelections(toPhysicalSelections(selections));
  }

  return {
    normalize,
    resolveVariant,
    isOptionAvailable,
    isVariantAttribute: selector.isVariantAttribute,
    hasVariantAttributes: selector.hasVariantAttributes,
    toggleAttribute,
    calculateExtra,
    validateSelections,
  };
}
