export type AttributeSelections = Record<string, string>;

interface VariantAttribute {
  attributeId: string;
  attributeName: string;
  values: {
    valueId: string;
  }[];
}

interface VariantRecord {
  id: string;
  combinationIds: string[];
}

export function createOrderVariantSelector<
  A extends VariantAttribute,
  V extends VariantRecord,
>(product: { availableAttributes?: A[]; productVariants?: V[] }) {
  const attributes = product.availableAttributes || [];
  const variants = product.productVariants || [];

  // ==========================================
  // IDENTIFY VARIANT GENERATING ATTRIBUTES
  // ==========================================
  // Gunakan ID atribut yang benar-benar terlibat
  // dalam kombinasi varian di database.
  const variantValueIds = new Set(
    variants.flatMap((variant) => variant.combinationIds || []),
  );

  const physicalAttributes = attributes.filter((attribute) =>
    attribute.values.some((value) => variantValueIds.has(value.valueId)),
  );

  const physicalAttributeIds = new Set(
    physicalAttributes.map((attribute) => attribute.attributeId),
  );

  const variantRecords = variants.map((variant) => ({
    variant,
    values: new Set(variant.combinationIds || []),
  }));

  // ==========================================
  // CHECK IF ATTRIBUTE IS VARIANT GENERATOR
  // ==========================================
  function isVariantAttribute(attributeId: string): boolean {
    return physicalAttributeIds.has(attributeId);
  }

  // ==========================================
  // CHECK OPTION AVAILABILITY
  // ==========================================
  function isOptionAvailable(
    attributeId: string,
    valueId: string,
    selections: AttributeSelections,
  ): boolean {
    const attribute = attributes.find(
      (item) => item.attributeId === attributeId,
    );

    if (
      !attribute ||
      !attribute.values.some((value) => value.valueId === valueId)
    ) {
      return false;
    }

    // Atribut tambahan seperti printing method
    // tidak membatasi kombinasi varian fisik.
    if (!isVariantAttribute(attributeId)) {
      return true;
    }

    const attributeIndex = physicalAttributes.findIndex(
      (item) => item.attributeId === attributeId,
    );

    // Ambil pilihan atribut fisik sebelumnya.
    const previousValues = physicalAttributes
      .slice(0, attributeIndex)
      .map((item) => selections[item.attributeId])
      .filter(Boolean);

    // Opsi hanya tersedia jika setidaknya ada
    // satu varian dengan kombinasi yang cocok.
    return variantRecords.some(
      ({ values }) =>
        values.has(valueId) &&
        previousValues.every((selectedValueId) => values.has(selectedValueId)),
    );
  }

  // ==========================================
  // FIND EXACT MATCHING VARIANT
  // ==========================================
  function resolveVariant(selections: AttributeSelections) {
    if (physicalAttributes.length === 0) {
      return null;
    }

    const selectedValues = physicalAttributes
      .map((attribute) => selections[attribute.attributeId])
      .filter(Boolean);

    // Jangan menetapkan variantId jika pilihan
    // atribut fisik belum lengkap.
    if (selectedValues.length !== physicalAttributes.length) {
      return null;
    }

    const matchingVariants = variantRecords.filter(({ values }) => {
      return (
        values.size === selectedValues.length &&
        selectedValues.every((valueId) => values.has(valueId))
      );
    });

    // Jangan memilih varian secara acak
    // jika terdapat kombinasi yang duplikat.
    return matchingVariants.length === 1 ? matchingVariants[0].variant : null;
  }

  // ==========================================
  // TOGGLE ATTRIBUTE & CLEAR INVALID OPTIONS
  // ==========================================
  function toggleAttribute(
    attributeId: string,
    valueId: string,
    currentSelections: AttributeSelections,
  ): AttributeSelections {
    const nextSelections = {
      ...currentSelections,
    };

    const isSelected = currentSelections[attributeId] === valueId;

    if (
      !isSelected &&
      !isOptionAvailable(attributeId, valueId, currentSelections)
    ) {
      return currentSelections;
    }

    if (isSelected) {
      delete nextSelections[attributeId];
    } else {
      nextSelections[attributeId] = valueId;
    }

    // Pilihan printing tidak boleh menghapus
    // pilihan material, shape, atau color.
    if (!isVariantAttribute(attributeId)) {
      return nextSelections;
    }

    // Hapus hanya pilihan fisik yang sudah
    // tidak kompatibel dengan kombinasi baru.
    for (const attribute of physicalAttributes) {
      const selectedValue = nextSelections[attribute.attributeId];

      if (!selectedValue) continue;

      if (
        !isOptionAvailable(attribute.attributeId, selectedValue, nextSelections)
      ) {
        delete nextSelections[attribute.attributeId];
      }
    }

    return nextSelections;
  }

  // ==========================================
  // FINAL SUBMIT VALIDATION
  // ==========================================
  function validateSelections(selections: AttributeSelections): string | null {
    // Pastikan setiap atribut dan value benar-benar
    // terdaftar pada produk yang dipilih.
    for (const [attributeId, valueId] of Object.entries(selections)) {
      const attribute = attributes.find(
        (item) => item.attributeId === attributeId,
      );

      if (
        !attribute ||
        !attribute.values.some((value) => value.valueId === valueId)
      ) {
        return "Terdapat atribut yang tidak terdaftar pada produk.";
      }
    }

    if (physicalAttributes.length === 0) {
      return null;
    }

    const missingAttributes = physicalAttributes.filter(
      (attribute) => !selections[attribute.attributeId],
    );

    if (missingAttributes.length > 0) {
      return `Lengkapi atribut: ${missingAttributes
        .map((attribute) => attribute.attributeName)
        .join(", ")}.`;
    }

    if (!resolveVariant(selections)) {
      return "Kombinasi varian tidak tersedia atau tidak unik.";
    }

    return null;
  }

  return {
    physicalAttributes,
    hasVariantAttributes: physicalAttributes.length > 0,
    isVariantAttribute,
    isOptionAvailable,
    resolveVariant,
    toggleAttribute,
    validateSelections,
  };
}
