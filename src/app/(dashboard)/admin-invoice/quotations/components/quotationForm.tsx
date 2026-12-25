"use client";

import { PotentialQuotationFields } from "@/components/potential-product/potentialProductPicker";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  Banknote,
  Box,
  CalendarIcon,
  Check,
  ChevronDown,
  ChevronsUpDown,
  ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Resolver, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MediaLibraryPicker } from "@/components/media-library/media-library";
import { useSession } from "next-auth/react";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/useApi";
import { cn } from "@/lib/utils";
import { QuotationNoteValue } from "../notes/components/quotationNoteUtils";
import {
  getNotesStore,
  QuotationNotesSection,
} from "./helper/quotationNotesSection";
import {
  buildQuotationCatalogTiers,
  findQuotationTier,
  getQuotationCatalogPricing,
  repriceQuotationTiers,
} from "./quotation-pricing";
import { createQuotationVariantSelector } from "./quotation-variant";
import { Currency } from "./quotationFormAdd";

export type PICData = {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  position?: string;
};
export type ClientData = {
  id: string;
  name: string;
  type: "B2B" | "B2C" | string;
  status?: "POTENTIAL" | "OFFICIAL" | string;
  custCode: string;
  phone: string;
  address: string;
  originalAddress?: string;
  purchaseChannelId: string;
  pics: PICData[];
};
export type ProductData = {
  id: string;
  name: string;
  sku: string | null;
  basePrice: number;
  isCustom: boolean;
  description?: string;
  uom: string;
  category: {
    id: string;
    name: string;
  } | null;
  priceTiers: {
    id: string;
    minQuantity: number;
    price: number;
  }[];
  availableAttributes: {
    attributeId: string;
    attributeName: string;
    attributeType: string;
    values: {
      valueId: string;
      value: string;
      priceModifier: number;
      productAttributeValueId: string;
    }[];
  }[];
  productVariants: {
    id: string;
    variantName: string;
    sku: string | null;
    price: number;
    stock: number;
    combinationIds: string[];
    attributesDescription: string;
    priceTiers: {
      id: string;
      minQuantity: number;
      maxQuantity?: number | null;
      price: number;
      freightMode?: string | null;
    }[];
  }[];
};

export type NoteCategory = {
  id: string;
  name: string;
  isPublic: boolean;
  templates: {
    id: string;
    title: string;
    content: string;
  }[];
};

// ============================================================
// MANUAL_QUOTATION_TIER_PRICING_V1
// Tier pricing berlaku untuk quotation item manual.
// Produk katalog tetap memakai perhitungan harga katalog yang sudah ada.
type ManualQuotationTier = {
  minQuantity: number;
  maxQuantity?: number | null;
  unitPrice: number;
};

type ManualQuotationTierResult = {
  matched: ManualQuotationTier | null;
  minimumQuantity: number;
  minimumTotal: number;
};

function resolveManualQuotationTier(item: {
  isManualProduct?: boolean;
  quantity?: number;
  tiers?: ManualQuotationTier[];
}): ManualQuotationTierResult | null {
  if (!item?.isManualProduct) return null;

  const pricedTiers = (item.tiers || []).filter((tier) => {
    const min = Number(tier.minQuantity);
    const max = tier.maxQuantity == null ? null : Number(tier.maxQuantity);
    const price = Number(tier.unitPrice);
    return (
      Number.isInteger(min) &&
      min >= 1 &&
      (max === null || (Number.isInteger(max) && max >= min)) &&
      Number.isFinite(price) &&
      price > 0
    );
  });

  if (pricedTiers.length === 0) return null;

  const sorted = [...pricedTiers].sort(
    (a, b) => Number(a.minQuantity) - Number(b.minQuantity),
  );
  const qty = Number(item.quantity);
  const matched =
    sorted.find(
      (tier) =>
        Number.isInteger(qty) &&
        qty >= Number(tier.minQuantity) &&
        (tier.maxQuantity == null || qty <= Number(tier.maxQuantity)),
    ) ?? null;

  return {
    matched,
    minimumQuantity: Number(sorted[0].minQuantity),
    minimumTotal: Number(sorted[0].minQuantity) * Number(sorted[0].unitPrice),
  };
}

// SUB-COMPONENT: ItemRow Edit Quotation
// ============================================================
function ItemRow({
  index,
  products,
  form,
  onRemove,
  canRemove,
  onImageChange,
  imageFile,
}: {
  index: number;
  products: ProductData[];
  form: any;
  onRemove: () => void;
  canRemove: boolean;
  onImageChange: (index: number, file: File | null) => void;
  imageFile: File | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: mediaSession } = useSession();
  const canReadMedia = mediaSession?.user?.role === "SUPER_ADMIN" ||
    (mediaSession?.user?.permissions ?? []).includes("read_media_asset");
  const selectedMediaId = form.watch(`items.${index}.imageMediaAssetId`);
  const [libraryImage, setLibraryImage] = useState<{ id: string; url: string } | null>(null);
  const libraryPreviewUrl = libraryImage && libraryImage.id === selectedMediaId ? libraryImage.url : null;
  const clearLibrarySelection = () => {
    form.setValue(`items.${index}.imageMediaAssetId`, "", { shouldDirty: true });
    setLibraryImage(null);
  };
  const existingImageUrl = form.watch(`items.${index}.imageUrl`) || "";

  const [openCombobox, setOpenCombobox] = useState(false);
  const isManualProduct = form.watch(`items.${index}.isManualProduct`);
  // Sinkronisasi Unit Price ketika Qty atau harga tier manual berubah.
  // Tidak mengubah Qty diam-diam; MOQ dipilih lewat tombol di ringkasan.
  const tierData = resolveManualQuotationTier({
    isManualProduct,
    quantity: form.watch(`items.${index}.quantity`),
    tiers: form.watch(`items.${index}.tiers`),
  });
  const matchedTierPrice = tierData?.matched
    ? Number(tierData.matched.unitPrice)
    : undefined;

  useEffect(() => {
    if (matchedTierPrice === undefined) return;
    const pricePath = `items.${index}.unitPrice` as const;
    if (Number(form.getValues(pricePath)) !== matchedTierPrice) {
      form.setValue(pricePath, matchedTierPrice, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [matchedTierPrice, form, index]);

  const selectedProductId = form.watch(`items.${index}.productId`);
  const selectedProduct = products.find((p) => p.id === selectedProductId);

  const variantSelector =
    selectedProduct && !isManualProduct
      ? createQuotationVariantSelector(selectedProduct)
      : null;

  const rawSelectedAttrs =
    form.watch(`items.${index}.selectedAttributes`) || {};

  const currentSelectedAttrs =
    variantSelector?.normalize(rawSelectedAttrs) || {};

  const resolvedVariant =
    variantSelector?.resolveVariant(currentSelectedAttrs) || null;

  const currentQuantity = Number(form.watch(`items.${index}.quantity`) || 1);

  const currentQuotationTiers = form.watch(`items.${index}.tiers`) || [];

  const activeQuotationTier = findQuotationTier(
    currentQuotationTiers,
    currentQuantity,
    !!isManualProduct,
  );

  const catalogPricing =
    !isManualProduct && selectedProduct
      ? getQuotationCatalogPricing(
          selectedProduct,
          currentSelectedAttrs,
          currentQuantity,
        )
      : null;

  const calculatedUnitPrice = activeQuotationTier
    ? Number(activeQuotationTier.unitPrice)
    : catalogPricing?.unitPrice;

  useEffect(() => {
    if (
      !Number.isInteger(currentQuantity) ||
      currentQuantity <= 0 ||
      calculatedUnitPrice === undefined ||
      !Number.isFinite(calculatedUnitPrice) ||
      calculatedUnitPrice < 0
    ) {
      return;
    }

    const pricePath = `items.${index}.unitPrice` as const;

    const currentPrice = Number(form.getValues(pricePath));

    if (currentPrice !== calculatedUnitPrice) {
      form.setValue(pricePath, calculatedUnitPrice, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [calculatedUnitPrice, currentQuantity, form, index]);

  const {
    fields: tierFields,
    append: appendTier,
    remove: removeTier,
  } = useFieldArray({
    control: form.control,
    name: `items.${index}.tiers`,
  });

  useEffect(() => {
    if (imageFile) {
      const url = URL.createObjectURL(imageFile);
      setPreviewUrl(url);

      return () => URL.revokeObjectURL(url);
    }

    setPreviewUrl(libraryPreviewUrl || existingImageUrl || null);
  }, [imageFile, existingImageUrl, libraryPreviewUrl]);

  const handleAttributeToggle = (attributeId: string, valueId: string) => {
    if (isManualProduct || !selectedProduct || !variantSelector) {
      return;
    }

    const latestAttrs = variantSelector.normalize(
      form.getValues(`items.${index}.selectedAttributes`) || {},
    );

    if (!variantSelector.isOptionAvailable(attributeId, valueId, latestAttrs)) {
      return;
    }

    const newAttrs = variantSelector.toggleAttribute(
      attributeId,
      valueId,
      latestAttrs,
    );

    const matchedVariant = variantSelector.resolveVariant(newAttrs);

    const quantity = Number(form.getValues(`items.${index}.quantity`) || 1);

    // ========================================
    // RECALCULATE OFFERED TIERS
    // ========================================
    const currentTiers = form.getValues(`items.${index}.tiers`) || [];

    const nextTiers = repriceQuotationTiers(
      selectedProduct,
      currentTiers,
      latestAttrs,
      newAttrs,
    );

    const pricing = getQuotationCatalogPricing(
      selectedProduct,
      newAttrs,
      quantity,
    );

    const matchedTier = findQuotationTier(nextTiers, quantity, false);

    const finalPrice = matchedTier
      ? Number(matchedTier.unitPrice)
      : pricing.unitPrice;

    // ========================================
    // UPDATE FORM
    // ========================================
    form.setValue(`items.${index}.selectedAttributes`, newAttrs, {
      shouldDirty: true,
      shouldValidate: true,
    });

    form.setValue(`items.${index}.variantId`, matchedVariant?.id, {
      shouldDirty: true,
      shouldValidate: true,
    });

    form.setValue(
      `items.${index}.tiers`,
      nextTiers.map((tier) => ({
        ...tier,
        maxQuantity: tier.maxQuantity ?? undefined,
      })),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );

    form.setValue(`items.${index}.unitPrice`, finalPrice, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return (
    <div className="border rounded-lg bg-white shadow-sm transition-all duration-200">
      {/* --- BARIS UTAMA (GRID) --- */}
      <div className="grid grid-cols-12 gap-3 items-start p-3">
        {/* Toggle Manual/DB */}
        <div className="col-span-1 flex flex-col items-center gap-1 mt-1.5">
          <Switch
            checked={!!isManualProduct}
            onCheckedChange={(v) => {
              form.setValue(`items.${index}.isManualProduct`, v);
              form.setValue(`items.${index}.potentialProductId`, "");
              form.setValue(`items.${index}.potentialCategoryId`, "");
              if (v) {
                form.setValue(`items.${index}.productId`, "");
                form.setValue(`items.${index}.variantId`, undefined);
                form.setValue(`items.${index}.selectedAttributes`, {});
              } else {
                form.setValue(`items.${index}.productName`, "");
              }
            }}
            className="scale-75"
          />
          <span className="text-[10px] uppercase font-bold text-muted-foreground">
            {isManualProduct ? "Man" : "DB"}
          </span>
        </div>

        {/* Input Produk */}
        <div className="col-span-4 flex flex-col gap-2">
          {isManualProduct ? (
            <PotentialQuotationFields
              name={form.watch(`items.${index}.productName`) || ""}
              categoryId={form.watch(`items.${index}.potentialCategoryId`)}
              selectedId={form.watch(`items.${index}.potentialProductId`)}
              onNameChange={(name) => {
                form.setValue(`items.${index}.productName`, name, { shouldDirty: true, shouldValidate: true });
                form.setValue(`items.${index}.potentialProductId`, "");
              }}
              onCategoryChange={(categoryId) => {
                form.setValue(`items.${index}.potentialCategoryId`, categoryId, { shouldDirty: true });
                form.setValue(`items.${index}.potentialProductId`, "");
              }}
              onPick={(product) => {
                form.setValue(`items.${index}.productName`, product.name, { shouldDirty: true, shouldValidate: true });
                form.setValue(`items.${index}.potentialCategoryId`, product.categoryId);
                form.setValue(`items.${index}.potentialProductId`, product.id);
              }}
            />
          ) : (
            <div className="space-y-1">
              <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className={cn(
                      "w-full justify-between h-10 font-normal bg-white",
                      !selectedProductId && "text-muted-foreground",
                    )}>
                    {selectedProductId
                      ? selectedProduct?.name || "Produk Tidak Ditemukan"
                      : "Cari Produk di Database..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-(--radix-popover-trigger-width) p-0"
                  align="start">
                  <Command>
                    <CommandInput placeholder="Cari nama atau SKU produk..." />
                    <CommandList>
                      <CommandEmpty>Produk tidak ditemukan.</CommandEmpty>
                      <CommandGroup>
                        {products.map((p: any) => (
                          <CommandItem
                            key={p.id}
                            value={`${p.name} ${p.sku || ""}`}
                            onSelect={() => {
                              form.setValue(`items.${index}.productId`, p.id);
                              form.setValue(
                                `items.${index}.productName`,
                                p.name,
                              );
                              form.setValue(
                                `items.${index}.variantId`,
                                undefined,
                              );
                              form.setValue(
                                `items.${index}.selectedAttributes`,
                                {},
                              );

                              const quantity = Number(
                                form.getValues(`items.${index}.quantity`) || 1,
                              );

                              const pricing = getQuotationCatalogPricing(
                                p,
                                {},
                                quantity,
                              );

                              const autoTiers = buildQuotationCatalogTiers(
                                p,
                                {},
                              );

                              form.setValue(
                                `items.${index}.tiers`,
                                autoTiers.map((tier) => ({
                                  ...tier,
                                  maxQuantity: tier.maxQuantity ?? undefined,
                                })),
                                {
                                  shouldDirty: true,
                                },
                              );

                              form.setValue(
                                `items.${index}.unitPrice`,
                                pricing.unitPrice,
                                {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                },
                              );

                              if (p.description) {
                                form.setValue(
                                  `items.${index}.description`,
                                  p.description,
                                );
                                setExpanded(true);
                              }
                              setOpenCombobox(false);
                            }}>
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4 shrink-0",
                                p.id === selectedProductId
                                  ? "opacity-100"
                                  : "opacity-0",
                              )}
                            />
                            <div className="flex flex-col">
                              <span>{p.name}</span>
                              <span className="text-[10px] text-gray-500">
                                SKU: {p.sku || "-"}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {selectedProduct && (
                <div className="flex items-center gap-2 text-[10px] text-slate-500 pl-1">
                  <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                    SKU:{" "}
                    <span className="font-medium text-slate-700">
                      {selectedProduct.sku || "-"}
                    </span>
                  </span>
                  <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                    UOM:{" "}
                    <span className="font-medium text-slate-700">
                      {selectedProduct.uom || "-"}
                    </span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Qty */}
        <div className="col-span-2">
          <div className="relative">
            <Input
              type="number"
              placeholder="0"
              className="pr-10 h-10 text-center"
              {...form.register(`items.${index}.quantity`)}
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground pointer-events-none">
              Qty
            </span>
          </div>
        </div>

        {/* Harga */}
        {/* Harga */}
        <div className="col-span-2">
          <div className="space-y-1">
            <Input
              type="number"
              min={0}
              step="any"
              placeholder="0"
              readOnly={!isManualProduct || Boolean(activeQuotationTier)}
              className={cn(
                "h-10 text-right pr-2",
                (!isManualProduct || activeQuotationTier) &&
                  "bg-slate-50 font-medium",
              )}
              {...form.register(`items.${index}.unitPrice`)}
            />

            <p className="text-[10px] text-muted-foreground">
              {activeQuotationTier
                ? "Tier price"
                : isManualProduct
                  ? "Manual price"
                  : "Catalog price"}
            </p>
          </div>
        </div>

        {/* Diskon */}
        <div className="col-span-2">
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground pointer-events-none">
              Disc
            </span>
            <Input
              type="number"
              placeholder="0"
              className="pl-9 h-10 text-right pr-2"
              {...form.register(`items.${index}.discount`)}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="col-span-1 flex items-center justify-end gap-1 mt-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setExpanded((v) => !v)}>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-gray-400 transition-transform duration-200",
                expanded && "rotate-180",
              )}
            />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 hover:bg-red-50"
            onClick={onRemove}
            disabled={!canRemove}>
            <Trash2 className="w-4 h-4 text-red-500" />
          </Button>
        </div>
      </div>

      {/*  AREA FULL-WIDTH: PILIHAN ATRIBUT/VARIAN BERURUTAN VERTIKAL */}

      {/* ==========================================
    DATABASE PRODUCT VARIANT SELECTION
========================================== */}
      {!isManualProduct &&
        selectedProduct &&
        variantSelector &&
        selectedProduct.availableAttributes.length > 0 && (
          <div className="px-3 pb-4">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 sm:p-4">
              {/* HEADER */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="size-4 text-[#975a3e]" />

                  <p className="text-sm font-semibold text-slate-800">
                    Pilih Varian Produk
                  </p>
                </div>

                {resolvedVariant && (
                  <span className="rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700">
                    Varian valid
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-500">
                Pilihan atribut mengikuti kombinasi produk yang tersedia di
                database.
              </p>

              {/* ATTRIBUTE GROUPS */}
              {selectedProduct.availableAttributes.map((attr, attrIdx) => {
                const isPhysical = variantSelector.isVariantAttribute(
                  attr.attributeId,
                );

                const selectedValues =
                  currentSelectedAttrs[attr.attributeId] || [];

                const availableCount = attr.values.filter((val) =>
                  variantSelector.isOptionAvailable(
                    attr.attributeId,
                    val.valueId,
                    currentSelectedAttrs,
                  ),
                ).length;

                return (
                  <div
                    key={attr.attributeId}
                    className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
                    {/* ATTRIBUTE TITLE */}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Atribut #{attrIdx + 1}: {attr.attributeName}
                      </p>

                      <p className="mt-1 text-[11px] text-slate-400">
                        {isPhysical
                          ? `${availableCount} dari ${attr.values.length} pilihan tersedia`
                          : "Atribut tambahan · Multiple selection"}
                      </p>
                    </div>

                    {/* OPTION BUTTONS */}
                    <div className="flex flex-wrap gap-2">
                      {attr.values.map((val) => {
                        const isSelected = selectedValues.includes(val.valueId);

                        const isAvailable = variantSelector.isOptionAvailable(
                          attr.attributeId,
                          val.valueId,
                          currentSelectedAttrs,
                        );

                        const label = val.value.split("|")[0].trim();

                        return (
                          <button
                            key={val.valueId}
                            type="button"
                            disabled={!isAvailable}
                            aria-pressed={isSelected}
                            title={
                              isAvailable ? label : "Kombinasi tidak tersedia"
                            }
                            onClick={() =>
                              handleAttributeToggle(
                                attr.attributeId,
                                val.valueId,
                              )
                            }
                            className={cn(
                              "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-md border px-3 py-2",
                              "text-left text-xs font-medium transition-colors",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#975a3e]/30",
                              !isAvailable
                                ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 opacity-60"
                                : isSelected
                                  ? "cursor-pointer border-[#975a3e] bg-[#975a3e] text-white"
                                  : "cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-[#975a3e]/50",
                            )}>
                            {isSelected && (
                              <Check className="size-3.5 shrink-0" />
                            )}

                            <span
                              className={cn(!isAvailable && "line-through")}>
                              {label}
                            </span>

                            {Number(val.priceModifier) > 0 && (
                              <span
                                className={cn(
                                  "text-[10px] font-semibold",
                                  isSelected && isAvailable
                                    ? "text-white/80"
                                    : "text-emerald-600",
                                )}>
                                (+
                                {Number(val.priceModifier).toLocaleString(
                                  "id-ID",
                                )}
                                )
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* VARIANT VALIDATION STATUS */}
              {variantSelector.hasVariantAttributes && (
                <div
                  className={cn(
                    "rounded-lg border p-3",
                    resolvedVariant
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-amber-200 bg-amber-50",
                  )}>
                  {resolvedVariant ? (
                    <>
                      <p className="text-xs font-semibold text-emerald-700">
                        Kombinasi produk tersedia
                      </p>

                      <p className="mt-1 break-words text-xs text-emerald-700">
                        {resolvedVariant.variantName}
                      </p>

                      <p className="mt-1 break-all text-[11px] text-emerald-600">
                        SKU: {resolvedVariant.sku}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-amber-700">
                        Varian belum lengkap
                      </p>

                      <p className="mt-1 text-xs text-amber-600">
                        Lengkapi kombinasi atribut sebelum menyimpan quotation.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      {/* --- AREA TIERS --- */}
      <div className="p-3 bg-slate-50/50 border-t">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1.5">
            <Layers className="w-3 h-3" /> Opsi Kuantitas & Harga (Tiers)
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-[10px] px-2 py-0 border-dashed border-blue-300 text-blue-600 hover:bg-blue-50"
            onClick={() =>
              appendTier({
                minQuantity: 1,
                maxQuantity: undefined,
                quantityLabel: "Pcs",
                unitPrice: 0,
              })
            }>
            <Plus className="w-3 h-3 mr-1" /> Tambah Opsi Tier
          </Button>
        </div>

        <div className="space-y-2">
          {tierFields.map((tierField, tierIndex) => (
            <div
              key={tierField.id}
              className="flex items-center gap-2 bg-white border border-slate-200 p-2 rounded-md shadow-sm">
              <div className="w-24 relative">
                <Input
                  type="number"
                  placeholder="Min"
                  className="pr-7 h-8 text-xs"
                  {...form.register(
                    `items.${index}.tiers.${tierIndex}.minQuantity`,
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">
                  Min
                </span>
              </div>
              <div className="w-24 relative">
                <Input
                  type="number"
                  placeholder="Max"
                  className="pr-7 h-8 text-xs"
                  {...form.register(
                    `items.${index}.tiers.${tierIndex}.maxQuantity`,
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">
                  Max
                </span>
              </div>
              <div className="w-20">
                <Input
                  placeholder="Pcs"
                  className="h-8 text-xs"
                  {...form.register(
                    `items.${index}.tiers.${tierIndex}.quantityLabel`,
                  )}
                />
              </div>
              <div className="flex-1 relative">
                <Input
                  type="number"
                  placeholder="Harga Satuan"
                  className="h-8 text-xs"
                  {...form.register(
                    `items.${index}.tiers.${tierIndex}.unitPrice`,
                  )}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:bg-red-50"
                onClick={() => removeTier(tierIndex)}
                disabled={tierFields.length <= 1}>
                <X className="w-3.5 h-3.5 text-red-400" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* --- AREA EXPANDED (DESKRIPSI, GAMBAR DLL) --- */}
      {expanded && (
        <div className="border-t bg-gray-50/50 px-4 pb-4 pt-3 rounded-b-lg space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">
              Product Specification
            </label>
            <Textarea
              placeholder={
                "Contoh:\nFabric: 100D Anti color moving fabric\nPrint: Full digital print\nShaft: 14mm black fiberglass shaft..."
              }
              className="text-xs min-h-25 resize-none bg-white font-mono"
              {...form.register(`items.${index}.description`)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">
              Remarks / Catatan Item
            </label>
            <Input
              placeholder="Contoh: Warna sesuai request client..."
              className="text-xs bg-white"
              {...form.register(`items.${index}.remarks`)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">
              Referensi Gambar (Opsional)
            </label>
            {canReadMedia && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <MediaLibraryPicker label="Choose from Media Library" onSelect={(asset) => {
                  onImageChange(index, null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                  setLibraryImage({ id: asset.id, url: asset.url });
                  form.setValue(`items.${index}.imageMediaAssetId`, asset.id, { shouldDirty: true });
                }} />
                {libraryPreviewUrl && <span className="text-[10px] text-blue-600">Gambar library siap disimpan</span>}
              </div>
            )}

            {!previewUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-200 rounded-lg p-4 flex flex-col items-center gap-2 text-slate-400 hover:border-blue-300 hover:text-blue-400 transition-colors bg-white cursor-pointer">
                <ImageIcon className="w-6 h-6" />

                <span className="text-xs">
                  Klik untuk upload gambar referensi
                </span>

                <span className="text-[10px] text-slate-400">
                  PNG, JPG, WEBP hingga 5MB
                </span>
              </button>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <div className="relative group">
                  <img
                    src={previewUrl}
                    alt="Preview gambar quotation"
                    className="h-28 w-28 object-cover rounded-lg border border-slate-200 shadow-sm"
                  />

                  {(imageFile || libraryPreviewUrl) && (
                    <button
                      type="button"
                      title="Batalkan gambar baru"
                      onClick={() => {
                        clearLibrarySelection();
                        onImageChange(index, null);

                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600">
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
                  Ganti Gambar
                </button>

                {existingImageUrl && !imageFile && !libraryPreviewUrl && (
                  <span className="text-[10px] text-green-600">
                    Gambar tersimpan sebelumnya
                  </span>
                )}

                {imageFile && (
                  <span className="text-[10px] text-blue-600">
                    Gambar baru siap diupload
                  </span>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];

                if (!file) return;

                if (file.size > 5 * 1024 * 1024) {
                  toast.error("Ukuran gambar maksimal 5MB");
                  e.target.value = "";
                  return;
                }

                clearLibrarySelection();
                onImageChange(index, file);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// === CONSTANTS & SCHEMA ===
const QUOTATION_STATUSES = [
  "DRAFT",
  "SENT",
  "FOLLOW_UP",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
] as const;

const quotationSchema = z.object({
  date: z.date(),
  validUntil: z.date().optional(),
  status: z.enum(QUOTATION_STATUSES).default("DRAFT"),
  isManualClient: z.boolean().default(false),
  currencyCode: z.string().default("IDR"),
  signerUserId: z.string().optional(),
  paymentTerms: z.string().optional(),
  clientId: z.string().optional(),
  picId: z.string().optional(),
  manualClientName: z.string().optional(),
  manualClientCompany: z.string().optional(),
  manualClientEmail: z.string().email().optional().or(z.literal("")),
  manualClientPhone: z.string().optional(),
  manualClientAddress: z.string().optional(),
  items: z
    .array(
      z.object({
        isManualProduct: z.boolean().default(false),
        imageMediaAssetId: z.string().uuid().or(z.literal("")).optional(),
        productId: z.string().optional(),
        potentialProductId: z.string().optional(),
        potentialCategoryId: z.string().optional(),
        variantId: z.string().optional(),
        selectedAttributes: z.record(z.string(), z.any()).optional(),
        productName: z.string().min(1, "Product name is required"),
        description: z.string().optional(),
        quantity: z.coerce.number().min(0).default(0),
        unitPrice: z.coerce.number().min(0).default(0),
        discount: z.coerce.number().min(0).default(0),
        remarks: z.string().optional(),
        id: z.string().optional(),
        imageUrl: z.string().optional(),
        tiers: z
          .array(
            z.object({
              minQuantity: z.coerce.number().min(1, "Min 1"),
              maxQuantity: z.coerce.number().optional(),
              quantityLabel: z.string().optional(),
              unitPrice: z.coerce.number().min(0),
            }),
          )
          .min(1, "Minimal 1 opsi Qty/Harga harus diisi"),
      }),
    )
    .min(1, "Add at least one item"),
});

export type QuotationFormValues = z.infer<typeof quotationSchema>;

interface QuotationFormProps {
  initialData?: any;
  onSubmit: (
    data: QuotationFormValues & { notes: any[] },
    itemImages: Record<number, File | null>,
  ) => void;
  isLoading?: boolean;
}

// ============================================================
// MAIN FORM - EDIT QUOTATION (UPDATED: + Currency & Payment Terms)
// ============================================================
export default function QuotationForm({
  initialData,
  onSubmit,
  isLoading,
}: QuotationFormProps) {
  const { fetchApi, status } = useApi();
  const [clients, setClients] = useState<ClientData[]>([]);
  const [products, setProducts] = useState<ProductData[]>([]);
  const [noteCategories, setNoteCategories] = useState<NoteCategory[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [selectedClient, setSelectedClient] = useState<ClientData | null>(null);
  const [itemImages, setItemImages] = useState<Record<number, File | null>>({});

  const handleImageChange = (index: number, file: File | null) => {
    setItemImages((prev) => ({ ...prev, [index]: file }));
  };

  const initialNotes = useMemo<QuotationNoteValue[]>(() => {
    if (!Array.isArray(initialData?.notes)) return [];

    return initialData.notes
      .filter((note: any) => typeof note.content === "string")
      .map((note: any) => ({
        categoryId: note.categoryId,
        templateId: note.templateId ?? null,
        content: note.content,
      }));
  }, [initialData?.notes]);

  // === FETCH DATA MASTER ===
  useEffect(() => {
    const fetchData = async () => {
      if (status !== "authenticated") return;

      try {
        setLoadingData(true);

        const [resClients, resProducts, resNotes, resCurr] = await Promise.all([
          fetchApi("/clients/order"),
          fetchApi("/products/order"),
          fetchApi("/quotation-notes-categories"),
          fetchApi("/currencies"), //  TAMBAH
        ]);

        const clientData = resClients.ok ? await resClients.json() : [];
        const productData = resProducts.ok ? await resProducts.json() : [];
        const notesData = resNotes.ok ? await resNotes.json() : [];
        const currData = resCurr.ok ? await resCurr.json() : []; //  TAMBAH

        setClients(
          Array.isArray(clientData) ? clientData : clientData.data || [],
        );
        setProducts(
          Array.isArray(productData) ? productData : productData.data || [],
        );
        setNoteCategories(Array.isArray(notesData) ? notesData : []);
        setCurrencies(currData.data || currData || []); //  TAMBAH

        if (!resClients.ok || !resProducts.ok || !resNotes.ok || !resCurr.ok) {
          console.warn("Beberapa data Master gagal dimuat sepenuhnya.");
        }
      } catch (error) {
        console.error("❌ Error loading Master data:", error);
        toast.error("Gagal memuat data Master");
      } finally {
        setLoadingData(false);
      }
    };

    fetchData();
  }, [status, fetchApi]);

  const defaultValues = useMemo(() => {
    if (!initialData)
      return {
        date: new Date(),
        status: "DRAFT" as const,
        isManualClient: false,
        picId: "",
        currencyCode: "IDR",
        signerUserId: "",
        paymentTerms: "",
        items: [
          {
            isManualProduct: false,
            productName: "",
            quantity: 0,
            unitPrice: 0,
            discount: 0,
            remarks: "",
            tiers: [
              {
                minQuantity: 1,
                maxQuantity: undefined,
                quantityLabel: "Pcs",
                unitPrice: 0,
              },
            ],
          },
        ],
      };
    return {
      ...initialData,
      date: initialData.date ? new Date(initialData.date) : new Date(),
      validUntil: initialData.validUntil
        ? new Date(initialData.validUntil)
        : undefined,
      picId: initialData.picId || "",
      currencyCode: initialData.currencyCode || "IDR",
      paymentTerms: initialData.paymentTerms || "",
      signerUserId: initialData.signerUserId || "",
    };
  }, [initialData]);

  const form = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema) as Resolver<QuotationFormValues>,
    defaultValues,
  });

  useEffect(() => {
    if (initialData) {
      form.reset(defaultValues);
      if (initialData.clientId && clients.length > 0) {
        const client = clients.find((c) => c.id === initialData.clientId);
        if (client) setSelectedClient(client);
      }
    }
  }, [initialData, defaultValues, form, clients]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const handleRemoveItem = (removedIndex: number) => {
    remove(removedIndex);

    setItemImages((prev) => {
      const next: Record<number, File | null> = {};

      Object.entries(prev).forEach(([key, file]) => {
        const oldIndex = Number(key);

        if (oldIndex === removedIndex) return;

        const newIndex = oldIndex > removedIndex ? oldIndex - 1 : oldIndex;

        next[newIndex] = file;
      });

      return next;
    });
  };

  const items = useWatch({ control: form.control, name: "items" });
  const isManualClient = useWatch({
    control: form.control,
    name: "isManualClient",
  });
  const currencyCode = useWatch({
    control: form.control,
    name: "currencyCode",
  });

  const { subTotal, totalDiscount, grandTotal, invalidTierItems } =
    useMemo(() => {
      let sub = 0;
      let disc = 0;
      const invalid: Array<{
        index: number;
        qty: number;
        minimumQuantity: number;
        minimumTotal: number;
      }> = [];

      (items || []).forEach((item, index) => {
        const qty = Number(item.quantity) || 0;
        const tier = resolveManualQuotationTier(item);
        if (tier && !tier.matched) {
          invalid.push({
            index,
            qty,
            minimumQuantity: tier.minimumQuantity,
            minimumTotal: tier.minimumTotal,
          });
        }
        const price = tier?.matched
          ? Number(tier.matched.unitPrice)
          : tier
            ? 0
            : Number(item.unitPrice) || 0;
        sub += qty * price;
        disc += Number(item.discount) || 0;
      });

      return {
        subTotal: sub,
        totalDiscount: disc,
        grandTotal: Math.max(0, sub - disc),
        invalidTierItems: invalid,
      };
    }, [items]);

  const handleClientSelect = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId);
    if (client) {
      setSelectedClient(client);
      form.setValue("picId", "");
    }
  };

  const handleSubmit = (data: QuotationFormValues) => {
    for (const [index, item] of data.items.entries()) {
      // Produk manual tidak membutuhkan varian.
      if (item.isManualProduct) {
        if (!item.potentialCategoryId && !item.potentialProductId) {
          toast.error(`Item ${index + 1}: Pilih kategori atau Potential Product.`);
          return;
        }
        item.productId = "";
        item.variantId = undefined;
        item.selectedAttributes = {};
        continue;
      }

      item.potentialProductId = undefined;
      item.potentialCategoryId = undefined;
      const product = products.find((p) => p.id === item.productId);

      if (!product) {
        toast.error(`Item ${index + 1}: Pilih produk dari database.`);
        return;
      }

      const selector = createQuotationVariantSelector(product);

      const selections = selector.normalize(item.selectedAttributes || {});

      const error = selector.validateSelections(selections);

      if (error) {
        toast.error(`Item ${index + 1} (${product.name}): ${error}`);
        return;
      }

      const matchedVariant = selector.resolveVariant(selections);

      item.variantId = selector.hasVariantAttributes
        ? matchedVariant?.id
        : item.variantId;

      item.selectedAttributes = selections;
    }
    if (!data.isManualClient && !data.clientId) {
      form.setError("clientId", { message: "Please select a client" });
      return;
    }
    if (data.isManualClient && !data.manualClientName) {
      form.setError("manualClientName", { message: "Client Name is required" });
      return;
    }
    const invalidIndex = data.items.findIndex((item) => {
      const tier = resolveManualQuotationTier(item);
      return !!tier && !tier.matched;
    });
    if (invalidIndex !== -1) {
      const item = data.items[invalidIndex];
      const tier = resolveManualQuotationTier(item)!;
      toast.error(
        `Item ${invalidIndex + 1}: Qty ${item.quantity} di luar rentang harga. Minimum ${tier.minimumQuantity} pcs.`,
      );
      return;
    }
    onSubmit(
      {
        ...data,
        items: data.items.map((item) => {
          const tier = resolveManualQuotationTier(item);

          return tier?.matched
            ? {
                ...item,
                unitPrice: Number(tier.matched.unitPrice),
              }
            : item;
        }),
        notes: getNotesStore(),
      },
      itemImages,
    );
  };

  function escapeNoteHtml(value: string) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const notesSectionKey = initialData?.id ?? "new";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-8">
        {/* QUOTATION DETAILS & CLIENT */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-muted-foreground" />
                Quotation Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {QUOTATION_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            <span
                              className={cn(
                                "font-medium",
                                status === "DRAFT" && "text-slate-500",
                                status === "SENT" && "text-blue-600",
                                status === "ACCEPTED" && "text-green-600",
                                status === "REJECTED" && "text-red-600",
                              )}>
                              {status.replace("_", " ")}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Separator />
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Quotation Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="validUntil"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Valid Until</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date (Optional)</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) => date < new Date()}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {field.value && (
                      <button
                        type="button"
                        onClick={() => field.onChange(undefined)}
                        className="text-[11px] text-red-400 hover:text-red-600 text-left">
                        Hapus tanggal
                      </button>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="currencyCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-slate-500" /> Mata Uang
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ""}
                      disabled={loadingData}>
                      <FormControl>
                        <SelectTrigger className="bg-white">
                          <SelectValue
                            placeholder={
                              loadingData
                                ? "Memuat Mata Uang..."
                                : "Pilih Mata Uang"
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {currencies.map((curr) => (
                          <SelectItem key={curr.code} value={curr.code}>
                            {curr.code} - {curr.name} ({curr.symbol})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentTerms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Syarat Pembayaran (Payment Terms)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Contoh: DP 50%, Pelunasan sebelum pengiriman..."
                        className="text-xs min-h-15"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <FormLabel>Penandatangan Quotation</FormLabel>

                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-sm font-medium">
                    {initialData?.signerName || "Belum ditentukan"}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Penggantian penandatangan dilakukan melalui halaman Detail
                    Quotation oleh Super Admin.
                  </p>
                </div>
              </div>
              {/* <FormField
                control={form.control}
                name="signerUserId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Penandatangan Quotation</FormLabel>

                    <FormControl>
                      <QuotationSignerSelect
                        mode="edit"
                        value={field.value}
                        onChange={field.onChange}
                        currentSignerName={initialData?.signerName}
                      />
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              /> */}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="w-5 h-5 text-muted-foreground" /> Client
                Information
              </CardTitle>
              <FormField
                control={form.control}
                name="isManualClient"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormLabel className="text-sm font-normal text-muted-foreground">
                      Manual Input?
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={(val) => {
                          field.onChange(val);
                          setSelectedClient(null);
                          form.setValue("clientId", "");
                          form.setValue("picId", "");
                        }}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {!isManualClient ? (
                  <div className="col-span-2 space-y-4">
                    <FormField
                      control={form.control}
                      name="clientId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Select Client</FormLabel>
                          <Select
                            onValueChange={(val) => {
                              field.onChange(val);
                              handleClientSelect(val);
                            }}
                            value={field.value ?? ""}
                            disabled={loadingData}>
                            <FormControl>
                              <SelectTrigger className="bg-white">
                                <SelectValue
                                  placeholder={
                                    loadingData
                                      ? "Loading clients..."
                                      : "Select a client..."
                                  }
                                />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {clients.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name} ({c.type})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {selectedClient && (
                      <div className="rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/50 animate-in fade-in slide-in-from-top-1 overflow-hidden">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
                          <div className="space-y-3">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Client Detail
                              </p>
                              <h3 className="text-lg font-bold text-blue-600">
                                {selectedClient.name}
                              </h3>
                              <div className="flex gap-2 mt-1">
                                <Badge
                                  variant="secondary"
                                  className="text-[10px]">
                                  {selectedClient.custCode}
                                </Badge>
                                <Badge
                                  className={cn(
                                    "text-[10px]",
                                    selectedClient.type === "B2B"
                                      ? "bg-purple-100 text-purple-700 hover:bg-purple-100"
                                      : "bg-green-100 text-green-700 hover:bg-green-100",
                                  )}>
                                  {selectedClient.type}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex items-start gap-2 text-sm text-slate-600">
                              <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                              <span>{selectedClient.address}</span>
                            </div>
                          </div>
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm text-slate-600">
                              <Phone className="w-4 h-4 shrink-0 text-slate-400" />
                              <span>{selectedClient.phone || "-"}</span>
                            </div>
                          </div>
                        </div>

                        {selectedClient.type === "B2B" &&
                          selectedClient.pics &&
                          selectedClient.pics.length > 0 && (
                            <div className="border-t border-slate-200 bg-white px-4 py-3">
                              <FormField
                                control={form.control}
                                name="picId"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                      <UserCheck className="w-3.5 h-3.5" />
                                      Person in Charge (PIC)
                                    </FormLabel>
                                    <Select
                                      onValueChange={field.onChange}
                                      value={field.value ?? ""}>
                                      <FormControl>
                                        <SelectTrigger className="bg-white mt-1.5">
                                          <SelectValue placeholder="Pilih PIC Client..." />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        {selectedClient.pics.map((pic) => (
                                          <SelectItem
                                            key={pic.id}
                                            value={pic.id}>
                                            <div className="flex items-center gap-2">
                                              <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-[10px] font-bold text-blue-600 shrink-0">
                                                {pic.name.charAt(0)}
                                              </div>
                                              <div className="flex flex-col">
                                                <span className="text-sm font-medium">
                                                  {pic.name}
                                                </span>
                                                {(pic.position ||
                                                  pic.phone ||
                                                  pic.email) && (
                                                  <span className="text-[10px] text-muted-foreground">
                                                    {pic.position
                                                      ? pic.position
                                                      : pic.phone || pic.email}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {form.watch("picId") &&
                                (() => {
                                  const pic = selectedClient.pics.find(
                                    (p) => p.id === form.watch("picId"),
                                  );
                                  if (!pic) return null;
                                  return (
                                    <div className="mt-2 flex items-center gap-3 p-2 rounded-md bg-blue-50 border border-blue-100">
                                      <div className="w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center text-sm font-bold text-blue-700 shrink-0">
                                        {pic.name.charAt(0)}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-800 truncate">
                                          {pic.name}
                                        </p>
                                        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                                          {pic.position && (
                                            <span className="text-[11px] text-slate-500">
                                              {pic.position}
                                            </span>
                                          )}
                                          {pic.phone && (
                                            <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                              <Phone className="w-3 h-3" />
                                              {pic.phone}
                                            </span>
                                          )}
                                          {pic.email && (
                                            <span className="text-[11px] text-slate-500 truncate">
                                              {pic.email}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <FormField
                      control={form.control}
                      name="manualClientName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Client Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="manualClientCompany"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company</FormLabel>
                          <FormControl>
                            <Input placeholder="PT. ..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="manualClientEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="mail@example.com"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="manualClientPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input placeholder="+62..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="manualClientAddress"
                      render={({ field }) => (
                        <FormItem className="col-span-2">
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Full address..."
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ITEMS */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b py-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Box className="w-4 h-4" /> Items & Products
            </CardTitle>

            <div className="hidden md:flex items-center gap-4 text-[11px] text-muted-foreground mr-auto ml-4">
              <span className="flex items-center gap-1">
                <span className="font-semibold text-slate-600">
                  Min/Max Qty
                </span>{" "}
                = Rentang
              </span>
              <span className="flex items-center gap-1">
                <span className="font-semibold text-slate-600">Label</span> =
                Satuan
              </span>
              <span className="flex items-center gap-1">
                <span className="font-semibold text-slate-600">Rp</span> = Harga
                Satuan
              </span>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                append({
                  isManualProduct: true,
                  productName: "",
                  quantity: 0,
                  unitPrice: 0,
                  discount: 0,
                  remarks: "",
                  tiers: [
                    {
                      minQuantity: 1,
                      maxQuantity: undefined,
                      quantityLabel: "Pcs",
                      unitPrice: 0,
                    },
                  ],
                })
              }>
              <Plus className="h-4 w-4 mr-2" /> Add Item
            </Button>
          </CardHeader>

          <CardContent className="pt-4 space-y-3">
            {fields.map((field, index) => (
              <ItemRow
                key={field.id}
                index={index}
                products={products}
                form={form}
                onRemove={() => handleRemoveItem(index)}
                canRemove={fields.length > 1}
                onImageChange={handleImageChange}
                imageFile={itemImages[index] ?? null}
              />
            ))}
          </CardContent>
        </Card>

        {/* NOTES & SUMMARY */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <QuotationNotesSection
            key={notesSectionKey}
            noteCategories={noteCategories}
            initialNotes={initialNotes}
          />

          <Card className="bg-slate-50 h-fit">
            <CardHeader>
              <CardTitle className="text-base">Estimasi Biaya</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {invalidTierItems.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                  <p className="font-semibold">
                    Qty belum sesuai dengan tier harga.
                  </p>
                  {invalidTierItems.map((entry) => (
                    <div
                      key={entry.index}
                      className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Item {entry.index + 1}: Qty {entry.qty} — MOQ{" "}
                        {entry.minimumQuantity} pcs. Harga mulai{" "}
                        {new Intl.NumberFormat("id-ID", {
                          style: "currency",
                          currency: currencyCode || "IDR",
                        }).format(entry.minimumTotal)}
                        .
                      </span>
                      {entry.qty < entry.minimumQuantity && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            form.setValue(
                              `items.${entry.index}.quantity`,
                              entry.minimumQuantity,
                              { shouldDirty: true, shouldValidate: true },
                            )
                          }>
                          Gunakan MOQ {entry.minimumQuantity}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Estimasi Subtotal</span>
                <span>
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: currencyCode || "IDR",
                  }).format(subTotal)}
                </span>
              </div>
              <div className="flex justify-between text-sm text-red-600">
                <span>Total Discount</span>
                <span>
                  -
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: currencyCode || "IDR",
                  }).format(totalDiscount)}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between text-lg font-bold">
                <span>Estimasi Total</span>
                <span className="text-blue-600">
                  {invalidTierItems.length > 0
                    ? "Belum dapat dihitung"
                    : new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: currencyCode || "IDR",
                      }).format(grandTotal)}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2 italic">
                *Untuk item manual, harga satuan mengikuti tier berdasarkan Qty.
                Total hanya tersedia jika Qty sesuai dengan rentang harga.
              </p>
              <Button
                type="submit"
                className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white"
                disabled={isLoading || invalidTierItems.length > 0}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                  </>
                ) : (
                  "Update Quotation"
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </Form>
  );
}
