"use client";

import { PotentialProductPicker, asOrderPotentialProduct } from "@/components/potential-product/potentialProductPicker";

import { Button } from "@/components/ui/button";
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
  FormDescription,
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bookmark,
  Check,
  ChevronsUpDown,
  DollarSign,
  FileText,
  FlaskConical,
  Layers,
  Plus,
  PlusCircle,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation"; //  Import useSearchParams
import { useEffect, useRef, useState } from "react";
import { Resolver, useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";

import FastCurrencyForm from "@/app/(dashboard)/admin-invoice/currency/components/formCurrencyFast";
import { ClientData } from "@/app/(dashboard)/admin-invoice/quotations/components/quotationForm";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePickerHelper } from "@/helper/datePickerHelper";
import { useCurrencyConvert } from "@/hooks/use-currency-convert";
import { useApi } from "@/hooks/useApi";
import { format } from "date-fns";
import ClientAddForm from "../../clients/components/addClientForm";
import PurchaseChannelForm, {
  PurchaseChannelFormValues,
} from "../../purchase-channel/components/formPurchaseChannel";
import { calculateCatalogPrice } from "../order-pricing";
import { OrderFormValues, orderSchema } from "../order-schema";
import {
  AttributeSelections,
  createOrderVariantSelector,
} from "../order-variant";
import {
  Currency,
  Product,
  PurchaseChannel,
  QuotationRef,
  SampleOrderRef,
} from "../types/order.types";
import { SampleFollowUpSection, SampleStepItem } from "./sampleFollowUpSection";

export default function AddOrderForm() {
  const { fetchApi, status } = useApi();
  const { convert, loading: convertLoading } = useCurrencyConvert();
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const defaultCategory = typeParam === "SAMPLE" ? "SAMPLE" : "SALES";

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema) as Resolver<OrderFormValues>,
    defaultValues: {
      dateOrder: new Date().toISOString().split("T")[0],
      salesCategory: defaultCategory,
      warrantyDays: 30,
      clientPoNumber: "",
      remark: "",
      currencyCode: "",
      referenceQuotationId: "",
      referenceSampleId: "",
      clientId: "",
      clientB2BPICId: "",
      purchaseChannelId: "",
      phone: "",
      shippingAddress: "",
      products: [
        {
          productId: "",
          variantId: "",
          quantity: 1,
          price: 0,
          customization: "",
          remarks: "",
          selectedAttributes: {},
        },
      ],
    },
  });

  const { control, handleSubmit, watch, setValue } = form;
  const { fields, append, remove } = useFieldArray({
    control,
    name: "products",
  });

  const [clients, setClients] = useState<ClientData[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [purchaseChannels, setPurchaseChannels] = useState<PurchaseChannel[]>(
    [],
  );
  const [isCurrencyModalOpen, setIsCurrencyModalOpen] = useState(false);
  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [currencies, setCurrencies] = useState<Currency[]>([]);

  const [quotationRefs, setQuotationRefs] = useState<QuotationRef[]>([]);
  const [sampleOrderRefs, setSampleOrderRefs] = useState<SampleOrderRef[]>([]);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);

  const [clientOpen, setClientOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [openCombobox, setOpenCombobox] = useState<Record<number, boolean>>({});

  const selectedClientId = watch("clientId");
  const salesCategory = watch("salesCategory");
  const selectedCurrencyCode = watch("currencyCode");
  const [baseCurrencyCode, setBaseCurrencyCode] = useState("IDR");
  const [isConvertingPrices, setIsConvertingPrices] = useState(false);

  const [sampleSteps, setSampleSteps] = useState<SampleStepItem[]>([]);

  useEffect(() => {
    async function load() {
      if (status !== "authenticated") return;

      try {
        setLoading(true);

        const [resC, resP, resPC, resCur, resQ, resSamp] = await Promise.all([
          fetchApi("/clients/order"),
          fetchApi("/products/order"),
          fetchApi("/purchase-channels/list"),
          fetchApi("/currencies"),
          fetchApi("/quotations/list-references"),
          fetchApi("/orders/list-samples"),
        ]);

        if (!resC.ok || !resP.ok || !resPC.ok) {
          throw new Error("Gagal mengambil data master inti");
        }

        const c = await resC.json();
        const p = await resP.json();
        const pc = await resPC.json();

        const jsonCur = resCur.ok ? await resCur.json() : null;
        const jsonQ = resQ.ok ? await resQ.json() : null;
        const jsonSamp = resSamp.ok ? await resSamp.json() : null;

        const curData = jsonCur?.data || jsonCur || [];
        const qData = jsonQ?.data || jsonQ || [];
        const sampData = jsonSamp?.data || jsonSamp || [];

        setClients(c);
        setProducts(p);
        setPurchaseChannels(pc);

        setCurrencies(
          curData.length
            ? curData
            : [{ code: "IDR", symbol: "Rp", name: "Rupiah" }],
        );
        setQuotationRefs(qData);
        setSampleOrderRefs(sampData);
      } catch (error) {
        console.error(error);
        toast.error("Failed to load master data");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [status, fetchApi]);

  const selectedClientData = clients.find((c) => c.id === selectedClientId);
  const isB2B = selectedClientData?.type === "B2B";
  const availablePics = selectedClientData?.pics || [];

  // Sync logistik dari data Client
  useEffect(() => {
    if (selectedClientData) {
      setValue("shippingAddress", selectedClientData.address);

      if (selectedClientData.type === "B2C") {
        setValue("phone", selectedClientData.phone);
      } else {
        setValue("phone", "");
        setValue("clientB2BPICId", "");
      }

      if (selectedClientData.purchaseChannelId) {
        setValue("purchaseChannelId", selectedClientData.purchaseChannelId);
      } else {
        setValue("purchaseChannelId", "");
      }
    }
  }, [selectedClientId, selectedClientData, setValue]);

  const selectedPicId = watch("clientB2BPICId");
  useEffect(() => {
    if (isB2B && selectedPicId) {
      const pic = availablePics.find((p) => p.id === selectedPicId);
      if (pic && (pic as any).phone) {
        setValue("phone", (pic as any).phone);
      }
    }
  }, [selectedPicId, isB2B, availablePics, setValue]);

  const onSubmit = async (data: OrderFormValues) => {
    try {
      setLoading(true);

      // ====================================================
      // 1. VALIDASI DAN NORMALISASI SELURUH PRODUK
      // ====================================================
      const validatedProducts = data.products.map((item, index) => {
        const rowNumber = index + 1;

        const selectedProduct = products.find(
          (product) => product.id === item.productId,
        );

        if (!selectedProduct) {
          throw new Error(`Baris ${rowNumber}: Produk tidak ditemukan.`);
        }

        // ==================================================
        // VALIDASI QUANTITY
        // ==================================================
        if (selectedProduct.isPotential && data.salesCategory !== "SAMPLE") throw new Error("Potential Product hanya untuk Sample Order.");
        const quantity = Number(item.quantity);

        if (!Number.isSafeInteger(quantity) || quantity <= 0) {
          throw new Error(
            `Baris ${rowNumber} (${selectedProduct.name}): Quantity tidak valid.`,
          );
        }

        // ==================================================
        // VALIDASI HARGA MANUAL
        // ==================================================
        const price = Number(item.price);

        if (!Number.isFinite(price) || price < 0) {
          throw new Error(
            `Baris ${rowNumber} (${selectedProduct.name}): Unit Price tidak valid.`,
          );
        }

        const selectedAttributes: AttributeSelections =
          item.selectedAttributes || {};

        const selector = createOrderVariantSelector(selectedProduct);

        // ==========================================
        // VALIDATE ATTRIBUTE COMBINATION
        // ==========================================
        const selectionError = selector.validateSelections(selectedAttributes);

        if (selectionError) {
          throw new Error(
            `Baris ${rowNumber} (${selectedProduct.name}): ${selectionError}`,
          );
        }

        // ==========================================
        // RESOLVE FINAL VARIANT
        // ==========================================
        const matchedVariant = selector.resolveVariant(selectedAttributes);

        let variantId =
          typeof item.variantId === "string" ? item.variantId.trim() : "";

        if (selector.hasVariantAttributes) {
          if (!matchedVariant) {
            throw new Error(
              `Baris ${rowNumber} (${selectedProduct.name}): Kombinasi varian tidak tersedia.`,
            );
          }

          // Variant ID selalu mengikuti atribut terbaru.
          variantId = matchedVariant.id;
        } else if (variantId) {
          const variantExists = selectedProduct.productVariants?.some(
            (variant) => variant.id === variantId,
          );

          if (!variantExists) {
            throw new Error(
              `Baris ${rowNumber} (${selectedProduct.name}): Varian tidak valid.`,
            );
          }
        }
        // ==================================================
        // ATURAN MANUAL ORDER
        // ==================================================
        // Backend createOrder menerima harga manual > 0
        // tanpa mewajibkan variantId.
        //
        // Jika harga 0 pada SALES custom, Backend membutuhkan
        // varian untuk menghitung harga otomatis.
        //
        // SAMPLE ORDER tetap dapat menggunakan harga 0.
        if (
          data.salesCategory === "SALES" &&
          selectedProduct.isCustom &&
          price === 0 &&
          !variantId
        ) {
          throw new Error(
            `Baris ${rowNumber} (${selectedProduct.name}): Isi Unit Price lebih dari 0 atau pilih varian yang valid.`,
          );
        }

        // ==================================================
        // HASIL FINAL UNTUK BACKEND
        // ==================================================
        return {
          ...item,
          productId: selectedProduct.id,
          quantity,
          price,
          variantId: variantId || undefined,
          selectedAttributes,
        };
      });

      // ====================================================
      // 2. PERSIAPKAN FORMDATA
      // ====================================================
      const { phone, clientPoFile, ...payload } = data;

      const formData = new FormData();

      Object.entries(payload).forEach(([key, value]) => {
        if (
          key === "products" ||
          value === undefined ||
          value === null ||
          value === ""
        ) {
          return;
        }

        formData.append(key, String(value));
      });

      // ====================================================
      // 3. LAMPIRAN CLIENT PURCHASE ORDER
      // ====================================================
      if (clientPoFile instanceof File) {
        formData.append("clientPoFile", clientPoFile);
      }

      // ====================================================
      // 4. ARRAY PRODUK YANG SUDAH DIVALIDASI
      // ====================================================
      formData.append("products", JSON.stringify(validatedProducts));

      // ====================================================
      // 5. SAMPLE FOLLOW-UP
      // ====================================================
      const followUps = sampleSteps
        .filter((step) => step.enabled && step.date)
        .map((step) => ({
          name: step.name,
          date: step.date,
        }));

      if (followUps.length > 0) {
        formData.append("sampleFollowUps", JSON.stringify(followUps));
      }

      // ====================================================
      // 6. KIRIM CREATE ORDER
      // ====================================================
      const response = await fetchApi("/orders", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        const errorMessage = Array.isArray(errorData.message)
          ? errorData.message.join(", ")
          : typeof errorData.message === "string"
            ? errorData.message
            : "Gagal membuat order.";

        throw new Error(errorMessage);
      }

      // ====================================================
      // 7. BERHASIL
      // ====================================================
      toast.success("Order created successfully");

      form.reset();
      setSampleSteps([]);

      if (data.salesCategory === "SAMPLE") {
        router.push("/super-admin/orders?tab=sample");
      } else {
        router.push("/super-admin/orders?tab=all");
      }
    } catch (error) {
      console.error("[MANUAL ORDER]", error);

      toast.error(
        error instanceof Error ? error.message : "Gagal membuat order.",
      );
    } finally {
      setLoading(false);
    }
  };

  // 3. Tambahkan fungsi handler ini
  const handleAddChannelFast = async (data: PurchaseChannelFormValues) => {
    if (status !== "authenticated") return;

    try {
      const res = await fetchApi("/purchase-channels", {
        method: "POST",
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Failed to create purchase channel");
      }

      const responseData = await res.json();
      const newChannel = responseData.data || responseData;

      setPurchaseChannels((prev) => [...prev, newChannel]);

      form.setValue("purchaseChannelId", newChannel.id);

      // Tutup modal
      setIsChannelModalOpen(false);
      toast.success("Purchase Channel berhasil ditambahkan!");
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat membuat channel.");
    }
  };

  const handleAddCurrencyFast = async (data: any) => {
    if (status !== "authenticated") return;
    try {
      const res = await fetchApi("/currencies", {
        method: "POST",
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Gagal membuat currency");
      }

      const responseData = await res.json();
      const newCurrency = responseData.data || responseData;

      setCurrencies((prev) => [...prev, newCurrency]);
      form.setValue("currencyCode", newCurrency.code);
      setIsCurrencyModalOpen(false);
      toast.success("Currency berhasil ditambahkan!");
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat membuat currency.");
    }
  };

  const currentCurrencySymbol =
    currencies.find((c) => c.code === selectedCurrencyCode)?.symbol || "Rp";

  useEffect(() => {
    if (
      selectedCurrencyCode &&
      selectedCurrencyCode !== baseCurrencyCode &&
      fields.length > 0
    ) {
      const hasNonZeroPrices = fields.some((_, idx) => {
        const price = watch(`products.${idx}.price`);
        return price && price > 0;
      });

      if (hasNonZeroPrices) {
        setIsConvertingPrices(true);
      }
    }
  }, [selectedCurrencyCode, baseCurrencyCode, fields.length]);

  const convertAllPrices = async () => {
    if (!selectedCurrencyCode) {
      toast.error("❌ Pilih currency terlebih dahulu");
      return;
    }

    if (!baseCurrencyCode) {
      toast.error("❌ Base currency tidak valid");
      return;
    }

    if (selectedCurrencyCode === baseCurrencyCode) {
      toast.info("ℹ️ Currency sama, tidak perlu konversi");
      setIsConvertingPrices(false);
      return;
    }

    try {
      let convertedCount = 0;

      for (let i = 0; i < fields.length; i++) {
        const currentPrice = watch(`products.${i}.price`);

        if (!currentPrice || currentPrice <= 0) {
          continue;
        }

        const result = await convert(
          baseCurrencyCode,
          selectedCurrencyCode,
          currentPrice,
        );

        if (result?.success) {
          form.setValue(
            `products.${i}.price`,
            parseFloat(result.convertedAmount.toFixed(2)),
          );
          convertedCount++;
        } else {
          console.warn(`⚠️ Product ${i} conversion failed`, result);
        }
      }

      if (convertedCount > 0) {
        toast.success(
          `✅ ${convertedCount} produk dikonversi ke ${selectedCurrencyCode}`,
        );
        setIsConvertingPrices(false);
        setBaseCurrencyCode(selectedCurrencyCode);
      } else {
        toast.info("ℹ️ Tidak ada produk yang dikonversi");
      }
    } catch (error) {
      console.error("❌ Conversion error:", error);
      toast.error(
        error instanceof Error ? error.message : "Gagal konversi harga",
      );
    }
  };
  const titleText =
    salesCategory === "SAMPLE" ? "Create Sample Order" : "Create Sales Order";
  const manualPriceRows = useRef<Set<string>>(new Set());
  return (
    <Card className="space-y-4 mx-auto w-full">
      <CardHeader className="border-b p-6">
        <CardTitle className="text-2xl font-semibold flex items-center gap-2 text-slate-800">
          {salesCategory === "SAMPLE" ? (
            <FlaskConical className="h-6 w-6 text-indigo-600" />
          ) : (
            <ShoppingBag className="h-6 w-6 text-blue-600" />
          )}
          {titleText}
        </CardTitle>
      </CardHeader>

      {isConvertingPrices && (
        <div className="mx-6 mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg flex justify-between items-center">
          <div>
            <p className="font-medium text-blue-900 flex items-center gap-2">
              🔄 Konversi Harga Produk?
            </p>
            <p className="text-sm text-blue-700 mt-2">
              Kamu mengubah currency dari <strong>{baseCurrencyCode}</strong> ke{" "}
              <strong>{selectedCurrencyCode}</strong>. Klik tombol dibawah untuk
              konversi semua harga otomatis dengan rate terkini dari
              exchangerate.host.
            </p>
          </div>
          <div className="flex gap-2 ml-4 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsConvertingPrices(false)}
              size="sm">
              Biarkan Manual
            </Button>
            <Button
              type="button"
              onClick={convertAllPrices}
              disabled={convertLoading}
              className="bg-blue-600 hover:bg-blue-700"
              size="sm">
              {convertLoading ? (
                <>
                  <span className="animate-spin mr-2">⏳</span>
                  Converting...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Konversi Semua
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      <CardContent>
        <Form {...form}>
          <form
            onSubmit={handleSubmit(onSubmit, (errors) => {
              const firstErrorField = Object.keys(errors)[0];
              toast.error(
                `Periksa kembali field: ${firstErrorField.replace("items.", "")}, ada yang belum sesuai.`,
              );
              console.error("Form Errors:", errors);
            })}
            className="space-y-8">
            {/* === SECTION 1: ORDER DETAILS === */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 border rounded-lg bg-gray-50/50 items-start">
              <h3 className="col-span-full font-medium text-lg text-gray-700">
                Order Details
              </h3>

              <FormField
                control={control}
                name="dateOrder"
                render={({ field }) => {
                  let parsedDate: Date | undefined = undefined;
                  if (field.value) {
                    const d = new Date(field.value);
                    if (!isNaN(d.getTime())) {
                      parsedDate = d;
                    }
                  }

                  return (
                    <FormItem className="flex flex-col gap-1 mt-1.5">
                      <FormLabel>Date Order</FormLabel>
                      <DatePickerHelper
                        date={parsedDate}
                        setDate={(date) => {
                          field.onChange(
                            date ? format(date, "yyyy-MM-dd") : "",
                          );
                        }}
                        placeholder="Pilih Tanggal Order"
                      />
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <FormField
                control={control}
                name="salesCategory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sales Category</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={true}>
                      <FormControl className="w-full">
                        <SelectTrigger className="h-10 opacity-70 cursor-not-allowed">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="SALES">Sales</SelectItem>
                        <SelectItem value="SAMPLE">Sample</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs">
                      Kategori dikunci berdasarkan tipe order yang dipilih.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="currencyCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-stone-500" /> Currency
                    </FormLabel>

                    <Dialog
                      open={isCurrencyModalOpen}
                      onOpenChange={setIsCurrencyModalOpen}>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle>Tambah Currency Baru</DialogTitle>
                        </DialogHeader>
                        <FastCurrencyForm onSubmit={handleAddCurrencyFast} />
                      </DialogContent>
                    </Dialog>

                    <Select
                      onValueChange={(val) => {
                        if (val === "add_new_currency") {
                          setIsCurrencyModalOpen(true);
                        } else {
                          field.onChange(val);
                        }
                      }}
                      value={field.value}>
                      <FormControl className="w-full">
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select Currency" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {currencies.map((cur) => (
                          <SelectItem key={cur.code} value={cur.code}>
                            {cur.code} ({cur.symbol}) - {cur.name}
                          </SelectItem>
                        ))}

                        <div className="h-px bg-stone-200 my-1 mx-2" />
                        <SelectItem
                          value="add_new_currency"
                          textValue="Buat Currency Baru"
                          className="text-blue-600 font-semibold focus:text-blue-800 focus:bg-blue-50 cursor-pointer">
                          <div className="flex items-center gap-2">
                            <Plus className="w-4 h-4" />
                            Buat Currency Baru...
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {salesCategory === "SALES" && (
                <>
                  <FormField
                    control={control}
                    name="clientPoNumber"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Client PO Number (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter client PO reference number"
                            className="h-10"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/*  TAMBAHAN BARU: INPUT FILE UNTUK PO CLIENT */}
                  <FormField
                    control={control}
                    name="clientPoFile"
                    render={({ field: { value, onChange, ...fieldProps } }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Client PO Document (PDF/Image)</FormLabel>
                        <FormControl>
                          <Input
                            type="file"
                            accept=".pdf, image/jpeg, image/png, image/webp"
                            className="h-10 cursor-pointer file:text-blue-600 file:bg-blue-50 file:border-0 file:rounded-md file:px-2 file:py-1 file:mr-3 hover:file:bg-blue-100"
                            onChange={(event) => {
                              // Ambil file pertama yang diupload user
                              const file =
                                event.target.files && event.target.files[0];
                              if (file) {
                                onChange(file); // Simpan objek file ke state react-hook-form
                              }
                            }}
                            {...fieldProps}
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          Opsional. Format yang didukung: PDF, JPG, PNG
                          (Maksimal bergantung batas server).
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              <FormField
                control={control}
                name="warrantyDays"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Warranty Period (After Arrival)</FormLabel>
                    <Select
                      onValueChange={(val) => field.onChange(Number(val))}
                      value={String(field.value)}>
                      <FormControl>
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select warranty period" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="0">Tidak Ada Garansi</SelectItem>
                        <SelectItem value="10">10 Hari</SelectItem>
                        <SelectItem value="20">20 Hari</SelectItem>
                        <SelectItem value="30">30 Hari</SelectItem>
                        <SelectItem value="60">60 Hari</SelectItem>
                        <SelectItem value="90">90 Hari</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Masa aktif garansi dimulai otomatis ketika barang diterima
                      oleh pelanggan.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {salesCategory === "SAMPLE" && (
                <div className="col-span-full">
                  <SampleFollowUpSection onChange={setSampleSteps} />
                </div>
              )}
            </div>

            {/* === SECTION 2: DOCUMENT REFERENCES === */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border rounded-lg bg-gray-50/50">
              <h3 className="col-span-full font-medium text-lg text-gray-700">
                Document References
              </h3>

              <FormField
                control={control}
                name="referenceQuotationId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-4 h-4 text-stone-500" /> Quotation
                      No. Reference (Optional)
                    </FormLabel>
                    <Popover open={quoteOpen} onOpenChange={setQuoteOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "w-full justify-between h-10 text-left font-normal",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value
                              ? quotationRefs.find((q) => q.id === field.value)
                                  ?.quotationNumber
                              : "Pilih nomor penawaran / quotation..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0" align="start">
                        <Command>
                          <CommandInput placeholder="Cari nomor quotation..." />
                          <CommandList>
                            <CommandEmpty>
                              Quotation tidak ditemukan.
                            </CommandEmpty>
                            <CommandGroup>
                              <CommandItem
                                value="none"
                                onSelect={() => {
                                  setValue("referenceQuotationId", "");
                                  setQuoteOpen(false);
                                }}
                                className="italic text-muted-foreground">
                                -- Tanpa Referensi Quotation --
                              </CommandItem>
                              {quotationRefs.map((q) => (
                                <CommandItem
                                  key={q.id}
                                  value={`${q.quotationNumber}-${q.id}`}
                                  onSelect={() => {
                                    setValue("referenceQuotationId", q.id);
                                    setQuoteOpen(false);
                                  }}>
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      q.id === field.value
                                        ? "opacity-100"
                                        : "opacity-0",
                                    )}
                                  />
                                  {q.quotationNumber}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {salesCategory === "SALES" && (
                <FormField
                  control={control}
                  name="referenceSampleId"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="flex items-center gap-1.5 mb-1.5">
                        <Bookmark className="w-4 h-4 text-stone-500" /> Sample
                        No. Reference (Optional)
                      </FormLabel>
                      <Popover open={sampleOpen} onOpenChange={setSampleOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between h-10 text-left font-normal",
                                !field.value && "text-muted-foreground",
                              )}>
                              {field.value
                                ? sampleOrderRefs.find(
                                    (s) => s.id === field.value,
                                  )?.orderNumber
                                : "Pilih nomor produksi sample terdahulu..."}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Cari nomor produksi sample..." />
                            <CommandList>
                              <CommandEmpty>
                                Data sample tidak ditemukan.
                              </CommandEmpty>
                              <CommandGroup>
                                <CommandItem
                                  value="none"
                                  onSelect={() => {
                                    setValue("referenceSampleId", "");
                                    setSampleOpen(false);
                                  }}
                                  className="italic text-muted-foreground">
                                  -- Tanpa Referensi Sample --
                                </CommandItem>
                                {sampleOrderRefs.map((s) => (
                                  <CommandItem
                                    key={s.id}
                                    value={`${s.orderNumber}-${s.id}`}
                                    onSelect={() => {
                                      setValue("referenceSampleId", s.id);
                                      setSampleOpen(false);
                                    }}>
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        s.id === field.value
                                          ? "opacity-100"
                                          : "opacity-0",
                                      )}
                                    />
                                    {s.orderNumber}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* === SECTION 3: CUSTOMER & LOGISTICS === */}
            <div className="grid md:grid-cols-2 gap-6 p-4 border rounded-lg bg-gray-50/50">
              <h3 className="md:col-span-2 font-medium text-lg text-gray-700">
                Customer & Logistics
              </h3>
              <FormField
                control={control}
                name="clientId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Client / PIC</FormLabel>

                    <Dialog
                      open={isClientModalOpen}
                      onOpenChange={setIsClientModalOpen}>
                      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Tambah Client Baru</DialogTitle>
                        </DialogHeader>
                        <ClientAddForm
                          onSuccess={(newClient: ClientData) => {
                            setClients((prev) => [...prev, newClient]);
                            form.setValue("clientId", newClient.id);
                            setIsClientModalOpen(false);
                            setClientOpen(false);
                          }}
                          isModal={true}
                        />
                      </DialogContent>
                    </Dialog>

                    <Popover open={clientOpen} onOpenChange={setClientOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "w-full justify-between h-10",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value
                              ? clients.find((c) => c.id === field.value)?.name
                              : "Select client..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Search client name..." />
                          <CommandList>
                            <CommandEmpty>No client found.</CommandEmpty>
                            <CommandGroup>
                              {clients.map((client) => (
                                <CommandItem
                                  value={`${client.name}-${client.id}`}
                                  key={client.id}
                                  onSelect={() => {
                                    form.setValue("clientId", client.id);
                                    if (client.type === "B2B")
                                      form.setValue("clientB2BPICId", "");
                                    setClientOpen(false);
                                  }}>
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      client.id === field.value
                                        ? "opacity-100"
                                        : "opacity-0",
                                    )}
                                  />
                                  {client.name}
                                </CommandItem>
                              ))}
                              <div className="h-px bg-stone-200 my-1" />
                              <CommandItem
                                value="add_new_client"
                                onSelect={() => setIsClientModalOpen(true)}
                                className="text-blue-600 font-semibold cursor-pointer">
                                <Plus className="w-4 h-4 mr-2" />
                                Tambah Client Baru...
                              </CommandItem>
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isB2B && (
                <FormField
                  control={control}
                  name="clientB2BPICId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Select PIC (Person In Charge)</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder="Select PIC from company" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {availablePics.length > 0 ? (
                            availablePics.map((pic) => (
                              <SelectItem key={pic.id} value={pic.id}>
                                {pic.name}
                              </SelectItem>
                            ))
                          ) : (
                            <div className="p-2 text-sm text-muted-foreground text-center">
                              No PIC data available.
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        readOnly
                        className="bg-gray-100 h-10"
                        placeholder="Auto-filled from client"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="purchaseChannelId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Channel</FormLabel>
                    {/*  MODAL TAMBAH CHANNEL */}
                    <Dialog
                      open={isChannelModalOpen}
                      onOpenChange={setIsChannelModalOpen}>
                      <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                          <DialogTitle>
                            Tambah Purchase Channel Baru
                          </DialogTitle>
                        </DialogHeader>
                        <PurchaseChannelForm onSubmit={handleAddChannelFast} />
                      </DialogContent>
                    </Dialog>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        if (val === "add_new_channel") {
                          setIsChannelModalOpen(true);
                        } else {
                          field.onChange(val);
                        }
                      }}>
                      <FormControl>
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select channel" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {purchaseChannels.map((pc) => (
                          <SelectItem key={pc.id} value={pc.id}>
                            {pc.name}
                          </SelectItem>
                        ))}

                        {/* Garis Pemisah */}
                        <div className="h-px bg-stone-200 my-1 mx-2" />
                        <SelectItem
                          value="add_new_channel"
                          textValue="Buat Channel Baru"
                          className="text-blue-600 font-semibold focus:text-blue-800 focus:bg-blue-50 cursor-pointer">
                          <div className="flex items-center gap-2">
                            <Plus className="w-4 h-4" />
                            Buat Channel Baru...
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="shippingAddress"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Shipping Address</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Shipping address"
                        {...field}
                        rows={3}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* === SECTION 4: SALES & REMARK (Vendor Dihapus) === */}
            <div className="grid md:grid-cols-2 gap-6 p-4 border rounded-lg bg-gray-50/50">
              <h3 className="md:col-span-2 font-medium text-lg text-gray-700">
                Internal
              </h3>

              <FormField
                control={control}
                name="remark"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>
                      Order Remark / Catatan Internal (Optional)
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ketik keterangan atau informasi penting pelengkap order disini..."
                        {...field}
                        rows={2}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* === SECTION 5: PRODUCTS === */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-xl text-gray-800">
                  Order Products
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    append({
                      productId: "",
                      variantId: "",
                      quantity: 1,
                      price: 0,
                      customization: "",
                      remarks: "",
                      selectedAttributes: {},
                    })
                  }
                  className="border-dashed border-gray-400 hover:border-gray-600 hover:bg-gray-50">
                  <PlusCircle className="w-4 h-4 mr-2" /> Add Product
                </Button>
              </div>

              {fields.length > 0 && (
                <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-4 py-2 bg-[#975a3e] rounded-t-lg font-medium text-sm text-gray-100">
                  <div className="col-span-4">Product Details</div>
                  <div className="col-span-2 text-center">Qty</div>
                  <div className="col-span-3">Unit Price</div>
                  <div className="col-span-2 text-right">Subtotal</div>
                  <div className="col-span-1 text-center">Action</div>
                </div>
              )}

              <div className="space-y-4">
                {fields.map((field, index) => {
                  const rowId = field.id;
                  const currentProductId = watch(`products.${index}.productId`);
                  const currentQty = watch(`products.${index}.quantity`) || 1;
                  const selectedProduct = products.find(
                    (p) => p.id === currentProductId,
                  );
                  const variantSelector = selectedProduct
                    ? createOrderVariantSelector(selectedProduct)
                    : null;

                  const currentSelectedAttrs: AttributeSelections =
                    watch(`products.${index}.selectedAttributes`) || {};

                  const resolvedVariant =
                    variantSelector?.resolveVariant(currentSelectedAttrs) ||
                    null;
                  const subtotal =
                    (watch(`products.${index}.price`) || 0) * currentQty;

                  const updateCalculatedPrice = async (
                    idx: number,
                    prod: Product,
                    selectedAttrs: Record<string, string>,
                    qty: number,
                  ): Promise<void> => {
                    if (!prod || prod.isPotential) return;

                    const priceField = `products.${idx}.price` as const;

                    // ==========================================
                    // 1. PROTECT MANUAL PRICE
                    // ==========================================
                    if (manualPriceRows.current.has(rowId)) {
                      return;
                    }

                    // ==========================================
                    // 2. RESOLVE SELECTED VARIANT
                    // ==========================================
                    const selector = createOrderVariantSelector(prod);

                    const matchedVariant =
                      selector.resolveVariant(selectedAttrs);

                    // ==========================================
                    // 3. CALCULATE CATALOG PRICE
                    // ==========================================
                    const pricing = calculateCatalogPrice(
                      prod,
                      matchedVariant,
                      selectedAttrs,
                      qty,
                    );

                    let finalPrice = pricing.unitPrice;

                    // ==========================================
                    // 4. CURRENCY CONVERSION
                    // ==========================================
                    const currency = selectedCurrencyCode || "IDR";

                    if (currency !== "IDR") {
                      try {
                        const result = await convert(
                          "IDR",
                          currency,
                          finalPrice,
                        );

                        if (!result?.success) {
                          return;
                        }

                        finalPrice = Number(result.convertedAmount.toFixed(2));
                      } catch (error) {
                        console.error("Gagal mengonversi harga:", error);
                        return;
                      }
                    }

                    // ==========================================
                    // 5. PREVENT STALE PRICE UPDATE
                    // ==========================================
                    if (manualPriceRows.current.has(rowId)) {
                      return;
                    }

                    if (
                      form.getValues(`products.${idx}.productId`) !== prod.id
                    ) {
                      return;
                    }

                    if (
                      Number(form.getValues(`products.${idx}.quantity`)) !== qty
                    ) {
                      return;
                    }

                    if (
                      (form.getValues("currencyCode") || "IDR") !== currency
                    ) {
                      return;
                    }

                    const latestAttrs =
                      form.getValues(`products.${idx}.selectedAttributes`) ||
                      {};

                    if (
                      JSON.stringify(latestAttrs) !==
                      JSON.stringify(selectedAttrs || {})
                    ) {
                      return;
                    }

                    if (!Number.isFinite(finalPrice) || finalPrice < 0) {
                      return;
                    }

                    // ==========================================
                    // 6. UPDATE UNIT PRICE
                    // ==========================================
                    form.setValue(priceField, finalPrice, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  };

                  return (
                    <div
                      key={field.id}
                      className="border rounded-lg bg-white shadow-sm hover:shadow-md transition-shadow duration-200">
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-start min-w-0">
                        <div className="sm:col-span-2 lg:col-span-4 min-w-0 space-y-3">
                          <FormField
                            control={control}
                            name={`products.${index}.productId`}
                            render={({ field }) => (
                              <FormItem className="min-w-0 space-y-1.5">
                                <FormLabel className="lg:hidden">
                                  Product
                                </FormLabel>
                                <Popover
                                  open={openCombobox[index] ?? false}
                                  onOpenChange={(open) =>
                                    setOpenCombobox((prev) => ({
                                      ...prev,
                                      [index]: open,
                                    }))
                                  }>
                                  <PopoverTrigger asChild>
                                    <FormControl>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        role="combobox"
                                        aria-expanded={
                                          openCombobox[index] ?? false
                                        }
                                        className={cn(
                                          "w-full min-w-0 h-auto min-h-11 justify-between gap-3 rounded-xl border-slate-200 bg-white px-3 py-2.5 text-left font-normal shadow-sm hover:bg-slate-50",
                                          !field.value &&
                                            "text-muted-foreground",
                                        )}>
                                        <span className="min-w-0 flex-1 text-left">
                                          <span className="block text-[11px] font-medium text-slate-500">
                                            Produk
                                          </span>
                                          <span className="block line-clamp-2 wrap-break-words text-sm font-medium leading-5 text-slate-800">
                                            {selectedProduct?.name ||
                                              "Cari dan pilih produk..."}
                                          </span>
                                        </span>
                                        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
                                      </Button>
                                    </FormControl>
                                  </PopoverTrigger>
                                  <PopoverContent
                                    align="start"
                                    side="bottom"
                                    sideOffset={6}
                                    collisionPadding={12}
                                    className="w-[min(460px,calc(100vw-32px))] max-w-[calc(100vw-32px)] overflow-hidden rounded-xl border border-slate-200 bg-white p-0 shadow-xl">
                                    <Command className="w-full bg-white">
                                      <div className="border-b border-slate-100 p-2">
                                        <CommandInput
                                          placeholder="Cari nama produk atau SKU..."
                                          className="h-10 text-sm"
                                        />
                                      </div>
                                      <CommandList className="max-h-72 overflow-y-auto p-1.5">
                                        <CommandEmpty className="py-8 text-center text-sm text-slate-500">
                                          Produk tidak ditemukan.
                                        </CommandEmpty>
                                        <CommandGroup>
                                          {products.filter((p) => !p.isPotential).map((p) => (
                                            <CommandItem
                                              key={p.id}
                                              value={`${p.name} ${p.sku || ""}`}
                                              onSelect={() => {
                                                manualPriceRows.current.delete(
                                                  rowId,
                                                );

                                                field.onChange(p.id);

                                                // Reset status harga manual untuk produk sebelumnya.
                                                // Harga otomatis produk baru boleh dihitung kembali.
                                                form.resetField(
                                                  `products.${index}.price`,
                                                  {
                                                    defaultValue: 0,
                                                  },
                                                );

                                                // Hindari variantId dan atribut produk lama terbawa.
                                                form.setValue(
                                                  `products.${index}.variantId`,
                                                  "",
                                                );
                                                form.setValue(
                                                  `products.${index}.selectedAttributes`,
                                                  {},
                                                );

                                                // Tutup pilihan produk.
                                                setOpenCombobox((prev) => ({
                                                  ...prev,
                                                  [index]: false,
                                                }));

                                                // Hitung harga awal produk baru.
                                                void updateCalculatedPrice(
                                                  index,
                                                  p,
                                                  {},
                                                  currentQty,
                                                );
                                              }}
                                              className="mb-1 flex cursor-pointer items-start gap-3 rounded-lg px-3 py-3 text-left data-[selected=true]:bg-amber-50 data-[selected=true]:text-slate-900">
                                              <span
                                                className={cn(
                                                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                                                  p.id === field.value
                                                    ? "border-[#975a3e] bg-[#975a3e] text-white"
                                                    : "border-slate-200 bg-white text-transparent",
                                                )}>
                                                <Check className="h-3.5 w-3.5" />
                                              </span>
                                              <span className="min-w-0 flex-1 space-y-1">
                                                <span className="block whitespace-normal wrap-break-words text-sm font-medium leading-5 text-slate-800">
                                                  {p.name}
                                                </span>
                                                <span className="block break-all text-xs text-slate-500">
                                                  SKU: {p.sku || "-"}
                                                </span>
                                              </span>
                                            </CommandItem>
                                          ))}
                                        </CommandGroup>
                                      </CommandList>
                                      <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                                        {products.filter((p) => !p.isPotential).length} produk tersedia
                                      </div>
                                    </Command>
                                  </PopoverContent>
                                </Popover>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          {salesCategory === "SAMPLE" && (
                            <PotentialProductPicker module="orders" onPick={(p) => {
                              const product = asOrderPotentialProduct(p);
                              setProducts((previous) => [...previous.filter((entry) => entry.id !== product.id), product]);
                              if (product.id === currentProductId) return;
                              manualPriceRows.current.add(rowId);
                              form.setValue(`products.${index}.productId`, product.id, { shouldDirty: true, shouldValidate: true });
                              form.setValue(`products.${index}.variantId`, "", { shouldDirty: true });
                              form.setValue(`products.${index}.selectedAttributes`, {}, { shouldDirty: true });
                              form.setValue(`products.${index}.price`, 0, { shouldDirty: true });
                            }} />
                          )}
                          {selectedProduct?.isPotential && <p className="text-xs font-medium text-muted-foreground">Potential Product · Harga manual</p>}
                          {selectedProduct && (
                            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-600">
                              <span className="max-w-full break-all rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
                                SKU:{" "}
                                <span className="font-medium text-slate-800">
                                  {selectedProduct.sku || "-"}
                                </span>
                              </span>
                              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
                                UOM:{" "}
                                <span className="font-medium text-slate-800">
                                  {selectedProduct.uom || "-"}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="lg:col-span-2">
                          <FormField
                            control={control}
                            name={`products.${index}.quantity`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="lg:hidden">
                                  Quantity
                                </FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Input
                                      type="number"
                                      min={1}
                                      {...field}
                                      onChange={(e) => {
                                        const val = e.target.valueAsNumber;
                                        const newQty = isNaN(val) ? 0 : val;
                                        field.onChange(newQty);

                                        if (selectedProduct) {
                                          const currentAttrs =
                                            form.getValues(
                                              `products.${index}.selectedAttributes`,
                                            ) || {};
                                          // Update ulang harga jika kuantitas menyentuh batas Price Tier baru
                                          updateCalculatedPrice(
                                            index,
                                            selectedProduct,
                                            currentAttrs,
                                            newQty,
                                          );
                                        }
                                      }}
                                      className="text-center h-10"
                                    />
                                    <span className="absolute right-3 top-2.5 text-xs text-gray-400 font-medium pointer-events-none">
                                      {selectedProduct?.uom}
                                    </span>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="lg:col-span-3 min-w-0">
                          <FormField
                            control={control}
                            name={`products.${index}.price`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="lg:hidden">
                                  Unit Price
                                </FormLabel>

                                {/* UNIT PRICE INPUT */}
                                <div className="relative">
                                  <span className="pointer-events-none absolute left-3 top-2.5 text-xs font-medium text-gray-500">
                                    {currentCurrencySymbol || "Rp"}
                                  </span>

                                  <FormControl>
                                    <Input
                                      type="number"
                                      min={0}
                                      step="any"
                                      {...field}
                                      onChange={(e) => {
                                        manualPriceRows.current.add(rowId);

                                        const val = e.target.valueAsNumber;
                                        field.onChange(isNaN(val) ? 0 : val);
                                      }}
                                      className="h-10 min-w-0 pl-9 text-right font-mono"
                                    />
                                  </FormControl>
                                </div>

                                {/* RESET AUTOMATIC PRICE */}
                                {selectedProduct && !selectedProduct.isPotential && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      manualPriceRows.current.delete(rowId);

                                      void updateCalculatedPrice(
                                        index,
                                        selectedProduct,
                                        form.getValues(
                                          `products.${index}.selectedAttributes`,
                                        ) || {},
                                        form.getValues(
                                          `products.${index}.quantity`,
                                        ) || 1,
                                      );
                                    }}
                                    className="mt-1.5 cursor-pointer text-[11px] font-medium text-[#975a3e] transition-colors hover:text-[#75432e] hover:underline">
                                    Reset to Catalog Price
                                  </button>
                                )}

                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="lg:col-span-2 min-w-0 flex flex-col justify-center items-end min-h-10 pt-2 lg:pt-0">
                          <span className="lg:hidden text-xs text-gray-500 mb-1">
                            Subtotal
                          </span>
                          <span className="max-w-full wrap-break-words text-right font-semibold text-gray-900 font-mono">
                            {currentCurrencySymbol || "Rp"}{" "}
                            {subtotal.toLocaleString("id-ID", {
                              minimumFractionDigits: 0,
                            })}
                          </span>
                        </div>

                        <div className="lg:col-span-1 flex justify-center pt-2 lg:pt-0">
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => remove(index)}
                              className="text-gray-400 hover:text-red-600 hover:bg-red-50">
                              <Trash2 className="w-5 h-5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/*  AREA FULL-WIDTH: DYNAMIC ATTRIBUTE SELECTION (BERURUTAN/STACK) */}
                      {selectedProduct &&
                        variantSelector &&
                        selectedProduct.availableAttributes?.length > 0 && (
                          <div className="px-4 pb-4">
                            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                              {/* SECTION HEADER */}
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex items-start gap-2.5">
                                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                                    <Layers className="size-4 text-[#975a3e]" />
                                  </div>

                                  <div>
                                    <p className="text-sm font-semibold text-slate-800">
                                      Pilih Varian Produk
                                    </p>

                                    <p className="mt-0.5 text-xs text-slate-500">
                                      Pilihan atribut mengikuti kombinasi produk
                                      yang tersedia.
                                    </p>
                                  </div>
                                </div>

                                {resolvedVariant && (
                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                                    <Check className="size-3.5" />
                                    Varian valid
                                  </span>
                                )}
                              </div>

                              {/* ATTRIBUTE GROUPS */}
                              <div className="space-y-3">
                                {selectedProduct.availableAttributes.map(
                                  (attr, attrIdx) => {
                                    const isVariantAttribute =
                                      variantSelector.isVariantAttribute(
                                        attr.attributeId,
                                      );

                                    const selectedValue =
                                      currentSelectedAttrs[attr.attributeId];

                                    const availableCount = attr.values.filter(
                                      (value) =>
                                        variantSelector.isOptionAvailable(
                                          attr.attributeId,
                                          value.valueId,
                                          currentSelectedAttrs,
                                        ),
                                    ).length;

                                    const selectedOption = attr.values.find(
                                      (value) =>
                                        value.valueId === selectedValue,
                                    );

                                    return (
                                      <div
                                        key={attr.attributeId}
                                        className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
                                        {/* ATTRIBUTE HEADER */}
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                              Atribut #{attrIdx + 1}:{" "}
                                              {attr.attributeName}
                                            </p>

                                            <p className="mt-1 text-[11px] text-slate-400">
                                              {isVariantAttribute
                                                ? `${availableCount} dari ${attr.values.length} pilihan tersedia`
                                                : "Atribut tambahan · Pilihan bebas"}
                                            </p>
                                          </div>

                                          {selectedOption && (
                                            <span className="rounded-md bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-600">
                                              {selectedOption.value
                                                .split("|")[0]
                                                .trim()}
                                            </span>
                                          )}
                                        </div>

                                        {/* AVAILABLE OPTIONS */}
                                        <div className="flex flex-wrap gap-2">
                                          {attr.values.map((val) => {
                                            const isSelected =
                                              selectedValue === val.valueId;

                                            const isAvailable =
                                              variantSelector.isOptionAvailable(
                                                attr.attributeId,
                                                val.valueId,
                                                currentSelectedAttrs,
                                              );

                                            const optionLabel = val.value
                                              .split("|")[0]
                                              .trim();

                                            const priceModifier = Number(
                                              val.priceModifier || 0,
                                            );

                                            return (
                                              <button
                                                key={val.valueId}
                                                type="button"
                                                disabled={!isAvailable}
                                                aria-pressed={isSelected}
                                                title={
                                                  !isAvailable
                                                    ? "Kombinasi ini tidak tersedia"
                                                    : optionLabel
                                                }
                                                onClick={() => {
                                                  if (!isAvailable) return;

                                                  // Ambil state terbaru dari form.
                                                  const latestSelections =
                                                    form.getValues(
                                                      `products.${index}.selectedAttributes`,
                                                    ) || {};

                                                  const newAttrs =
                                                    variantSelector.toggleAttribute(
                                                      attr.attributeId,
                                                      val.valueId,
                                                      latestSelections,
                                                    );

                                                  const matchedVariant =
                                                    variantSelector.resolveVariant(
                                                      newAttrs,
                                                    );

                                                  form.setValue(
                                                    `products.${index}.selectedAttributes`,
                                                    newAttrs,
                                                    {
                                                      shouldDirty: true,
                                                      shouldValidate: true,
                                                    },
                                                  );

                                                  form.setValue(
                                                    `products.${index}.variantId`,
                                                    matchedVariant?.id || "",
                                                    {
                                                      shouldDirty: true,
                                                      shouldValidate: true,
                                                    },
                                                  );

                                                  void updateCalculatedPrice(
                                                    index,
                                                    selectedProduct,
                                                    newAttrs,
                                                    form.getValues(
                                                      `products.${index}.quantity`,
                                                    ) || 1,
                                                  );
                                                }}
                                                className={cn(
                                                  "inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-md border px-3 py-2",
                                                  "text-left text-xs font-medium leading-relaxed transition-colors sm:text-sm",
                                                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#975a3e]/30",

                                                  !isAvailable
                                                    ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 opacity-60"
                                                    : isSelected
                                                      ? "cursor-pointer border-[#975a3e] bg-[#975a3e] text-white shadow-sm"
                                                      : "cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-[#975a3e]/50 hover:bg-stone-50",
                                                )}>
                                                {isSelected && (
                                                  <Check className="size-3.5 shrink-0" />
                                                )}

                                                <span
                                                  className={cn(
                                                    !isAvailable &&
                                                      "line-through",
                                                  )}>
                                                  {optionLabel}
                                                </span>

                                                {priceModifier > 0 && (
                                                  <span
                                                    className={cn(
                                                      "shrink-0 text-[10px] font-semibold",
                                                      !isAvailable
                                                        ? "text-slate-400"
                                                        : isSelected
                                                          ? "text-white/80"
                                                          : "text-emerald-600",
                                                    )}>
                                                    (+
                                                    {priceModifier.toLocaleString(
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
                                  },
                                )}
                              </div>

                              {/* VARIANT SELECTION SUMMARY */}
                              {variantSelector.hasVariantAttributes && (
                                <div
                                  className={cn(
                                    "flex items-start gap-3 rounded-lg border p-3",
                                    resolvedVariant
                                      ? "border-emerald-200 bg-emerald-50"
                                      : "border-amber-200 bg-amber-50",
                                  )}>
                                  {resolvedVariant ? (
                                    <>
                                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />

                                      <div className="min-w-0 space-y-1">
                                        <p className="text-xs font-semibold text-emerald-800">
                                          Kombinasi produk tersedia
                                        </p>

                                        <p className="break-words text-xs text-emerald-700">
                                          {resolvedVariant.variantName}
                                        </p>

                                        <p className="break-all text-[11px] text-emerald-600">
                                          Variant SKU: {resolvedVariant.sku}
                                        </p>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="space-y-1">
                                      <p className="text-xs font-semibold text-amber-800">
                                        Pemilihan varian belum lengkap
                                      </p>

                                      <p className="text-xs leading-relaxed text-amber-700">
                                        Lengkapi atribut fisik yang tersedia
                                        sebelum menyimpan order. Atribut yang
                                        tidak kompatibel tidak dapat dipilih.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                      {/* Additional Details (Customization & Remarks) */}
                      <div className="bg-gray-50/50 p-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-b-lg">
                        <FormField
                          control={control}
                          name={`products.${index}.customization`}
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <div className="relative">
                                  <Input
                                    placeholder="Add Customization details..."
                                    {...field}
                                    className="text-sm border-gray-200 pl-8 bg-white"
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={control}
                          name={`products.${index}.remarks`}
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <div className="relative">
                                  <Input
                                    placeholder="Internal remarks (optional)..."
                                    {...field}
                                    className="text-sm border-gray-200 pl-8 bg-white"
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Button type="submit" className="text-md" disabled={loading}>
              {loading ? "Submitting Order..." : "Create Order"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
