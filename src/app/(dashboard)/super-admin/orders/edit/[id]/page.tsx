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
import { DatePickerHelper } from "@/helper/datePickerHelper";
import { useCurrencyConvert } from "@/hooks/use-currency-convert";
import { useApi } from "@/hooks/useApi";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronsUpDown,
  DollarSign,
  FileText,
  Layers,
  Loader2,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Resolver, useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  SampleFollowUpSection,
  SampleStepItem,
} from "../../components/sampleFollowUpSection";
import { calculateCatalogPrice } from "../../order-pricing";
import { OrderFormValues, orderSchema } from "../../order-schema";
import { updateOrder } from "../../order-service";
import {
  AttributeSelections,
  createOrderVariantSelector,
} from "../../order-variant";
import {
  Client,
  Currency,
  Product,
  PurchaseChannel,
  QuotationRef,
  SampleOrderRef,
} from "../../types/order.types";

export default function EditOrderForm() {
  const { fetchApi, status } = useApi();
  const { convert, loading: convertLoading } = useCurrencyConvert();

  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema) as Resolver<OrderFormValues>,
    defaultValues: {
      dateOrder: "",
      salesCategory: "SALES",
      clientPoNumber: "",
      remark: "",
      currencyCode: "IDR",
      referenceQuotationId: "",
      referenceSampleId: "",
      clientId: "",
      clientB2BPICId: "",
      purchaseChannelId: "",
      phone: "",
      shippingAddress: "",
      products: [],
    },
  });

  const { control, handleSubmit, watch, setValue, reset } = form;
  const { fields, append, remove } = useFieldArray({
    control,
    name: "products",
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Master data
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [purchaseChannels, setPurchaseChannels] = useState<PurchaseChannel[]>(
    [],
  );
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [quotationRefs, setQuotationRefs] = useState<QuotationRef[]>([]);
  const [sampleOrderRefs, setSampleOrderRefs] = useState<SampleOrderRef[]>([]);
  const [sampleSteps, setSampleSteps] = useState<SampleStepItem[]>([]);
  const [initialFollowUps, setInitialFollowUps] = useState<any[]>([]);
  const [orderStatus, setOrderStatus] = useState<string>("PENDING");
  const [openCombobox, setOpenCombobox] = useState<Record<number, boolean>>({});
  // Popover open states
  const [clientOpen, setClientOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);

  // Watchers
  const salesCategory = watch("salesCategory");
  const selectedClientId = watch("clientId");
  const selectedCurrencyCode = watch("currencyCode");
  const selectedPicId = watch("clientB2BPICId");
  const isPending = orderStatus === "PENDING";

  const currentCurrencySymbol =
    currencies.find((c) => c.code === selectedCurrencyCode)?.symbol || "Rp";

  const selectedClientData = clients.find((c) => c.id === selectedClientId);
  const isB2B = selectedClientData?.type === "B2B";
  const availablePics = selectedClientData?.pics || [];

  // Load semua data termasuk order yang akan diedit
  useEffect(() => {
    async function loadData() {
      if (status !== "authenticated" || !orderId) return;
      try {
        setLoading(true);
        const [resC, resS, resV, resP, resPC, resCur, resQ, resSamp, resOrder] =
          await Promise.all([
            fetchApi("/clients/order"),
            fetchApi("/sales/order"),
            fetchApi("/vendors/order/add"),
            fetchApi("/products/order"),
            fetchApi("/purchase-channels/list"),
            fetchApi("/currencies"),
            fetchApi("/quotations/list-references"),
            fetchApi("/orders/list-samples"),
            fetchApi(`/orders/${orderId}/edit-data`),
          ]);

        const c = await resC.json();
        const p = await resP.json();
        const pc = await resPC.json();
        const jsonCur = resCur.ok ? await resCur.json() : null;
        const jsonQ = resQ.ok ? await resQ.json() : null;
        const jsonSamp = resSamp.ok ? await resSamp.json() : null;
        const orderData = await resOrder.json();

        setClients(c);
        const internalProducts = orderData.products
          .filter((item: any) => item.potentialProduct)
          .map((item: any) => asOrderPotentialProduct(item.potentialProduct));
        setProducts([...new Map<string, Product>([...p, ...internalProducts].map((entry: Product) => [entry.id, entry])).values()]);
        setPurchaseChannels(pc);

        const curData = jsonCur?.data || jsonCur || [];
        const qData = jsonQ?.data || jsonQ || [];
        const sampData = jsonSamp?.data || jsonSamp || [];

        setCurrencies(
          curData.length
            ? curData
            : [{ code: "IDR", symbol: "Rp", name: "Rupiah" }],
        );
        setQuotationRefs(qData);
        setSampleOrderRefs(sampData);

        if (orderData.sampleFollowUps) {
          setInitialFollowUps(orderData.sampleFollowUps);
        }
        setOrderStatus(orderData.status || "PENDING");

        const selectedClient = c.find(
          (cl: any) => cl.id === orderData.clientId,
        );
        const selectedPic = selectedClient?.pics?.find(
          (pic: any) => pic.id === orderData.clientB2BPICId,
        );
        const phoneValue = selectedPic?.phone || selectedClient?.phone || "";

        initialClientId.current = orderData.clientId;
        initialPicId.current = orderData.clientB2BPICId || "";

        reset({
          dateOrder: orderData.dateOrder
            ? String(orderData.dateOrder).slice(0, 10)
            : "",
          salesCategory: orderData.salesCategory,
          clientPoNumber: orderData.clientPoNumber || "",
          remark: orderData.remark || "",
          currencyCode: orderData.currencyCode || "IDR",
          referenceQuotationId: orderData.referenceQuotationId || "",
          referenceSampleId: orderData.referenceSampleId || "",
          clientId: orderData.clientId,
          clientB2BPICId: orderData.clientB2BPICId || "",
          purchaseChannelId: orderData.purchaseChannelId || "",
          phone: phoneValue,
          shippingAddress: orderData.shippingAddress || "",
          products: orderData.products.map((item: any) => {
            let initialAttrs: Record<string, string> = {};

            if (item.selectedAttributes) {
              if (typeof item.selectedAttributes === "object") {
                initialAttrs = item.selectedAttributes;
              } else if (typeof item.selectedAttributes === "string") {
                try {
                  initialAttrs = JSON.parse(item.selectedAttributes);
                } catch (error) {
                  console.error("Gagal parse selectedAttributes:", error);
                }
              }
            }

            return {
              productId: item.productId,
              variantId: item.variantId || "",
              quantity: item.quantity,
              price: Number(item.price || 0),
              customization: item.customization || "",
              remarks: item.remarks || "",
              selectedAttributes: initialAttrs, //  Masukkan ke form
            };
          }),
        });
      } catch (e) {
        toast.error("Gagal memuat data order");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [orderId, status, fetchApi, reset]);

  const initialClientId = useRef<string | undefined>("");
  const initialPicId = useRef<string | undefined>("");

  useEffect(() => {
    if (!selectedClientData) return;
    if (selectedClientId === initialClientId.current) return;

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
  }, [selectedClientId, selectedClientData, setValue]);

  // Sync phone dari PIC B2B — sama dengan AddOrderForm
  useEffect(() => {
    if (!isB2B || !selectedPicId) return;
    if (selectedPicId === initialPicId.current) return;

    const pic = availablePics.find((p) => p.id === selectedPicId);
    if (pic && (pic as any).phone) {
      setValue("phone", (pic as any).phone);
    }
  }, [selectedPicId, isB2B, availablePics, setValue]);

  const onSubmit = async (data: OrderFormValues) => {
    try {
      setSubmitting(true);

      const { phone, products: orderProducts, ...orderData } = data;

      const productsMaster = products;
      const shouldUpdateProducts =
        isPending && Boolean(form.formState.dirtyFields.products);

      const validatedProducts = shouldUpdateProducts
        ? orderProducts.map((item, index) => {
            const product = productsMaster.find((p) => p.id === item.productId);

            if (!product) {
              throw new Error(`Baris ${index + 1}: Produk tidak ditemukan.`);
            }

            if (product.isPotential && data.salesCategory !== "SAMPLE") throw new Error("Potential Product hanya untuk Sample Order.");
            const selector = createOrderVariantSelector(product);

            const selections: AttributeSelections =
              item.selectedAttributes || {};

            const error = selector.validateSelections(selections);

            if (error) {
              throw new Error(`Baris ${index + 1} (${product.name}): ${error}`);
            }

            const matchedVariant = selector.resolveVariant(selections);

            return {
              ...item,
              variantId: selector.hasVariantAttributes
                ? matchedVariant?.id || ""
                : item.variantId,
              selectedAttributes: selections,
            };
          })
        : orderProducts;

      const finalPayload = {
        ...orderData,
        dateOrder: data.dateOrder,
        ...(shouldUpdateProducts ? { products: validatedProducts } : {}),
        ...(salesCategory === "SAMPLE" && sampleSteps.length > 0
          ? {
              sampleFollowUps: sampleSteps
                .filter((step) => step.enabled)
                .map((step) => ({
                  name: step.name,
                  date: step.date,
                  notes: step.notes,
                  method: step.method,
                  nextAction: step.nextAction,
                })),
            }
          : {}),
      };

      await updateOrder(fetchApi, orderId, finalPayload);

      toast.success("Order berhasil diperbarui!");

      router.push(
        data.salesCategory === "SAMPLE"
          ? "/super-admin/orders?tab=sample"
          : "/super-admin/orders?tab=all",
      );
    } catch (error) {
      console.error("Gagal memperbarui order:", error);
      toast.error(
        error instanceof Error ? error.message : "Gagal memperbarui order",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const manualPriceRows = useRef<Set<string>>(new Set());

  const onError = (errors: any) => {
    // Membaca semua error yang dikembalikan oleh validasi Zod
    Object.keys(errors).forEach((field) => {
      const error = errors[field];

      // Jika error berupa teks (misalnya field teks biasa yang kosong)
      if (error && error.message) {
        toast.error(`${error.message}`);
      }
      // Jika error terjadi di dalam array (seperti form field 'products' yang berlapis)
      else if (Array.isArray(error)) {
        toast.error(`Mohon lengkapi detail pada daftar produk (Products).`);
      }
    });
  };
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Loading order data...</span>
      </div>
    );
  }

  return (
    <Card className="space-y-4 mx-auto w-full">
      <CardHeader className="flex flex-row items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <CardTitle className="text-2xl font-semibold">Edit Order</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={handleSubmit(onSubmit, onError)}
            className="space-y-8">
            {/* === SECTION 1: ORDER DETAILS === */}
            <div className="grid grid-cols-1 items-start md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 border rounded-lg bg-gray-50/50">
              <h3 className="col-span-full font-medium text-lg text-gray-700">
                Order Details
              </h3>
              <FormField
                control={control}
                name="dateOrder"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-1 mt-1.5">
                    <FormLabel>Date Order</FormLabel>
                    <DatePickerHelper
                      date={field.value ? parseISO(field.value) : undefined}
                      setDate={(date) => {
                        field.onChange(date ? format(date, "yyyy-MM-dd") : "");
                      }}
                      placeholder="Pilih Tanggal Order"
                    />
                    <FormDescription>
                      Tanggal order dapat diperbarui tanpa mengubah produk.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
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
                      disabled>
                      <FormControl className="w-full">
                        <SelectTrigger className="h-10 bg-gray-100 cursor-not-allowed">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="SALES">Sales</SelectItem>
                        <SelectItem value="SAMPLE">Sample</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs text-amber-600">
                      Sales category tidak dapat diubah setelah order dibuat.
                    </FormDescription>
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
                    <Select onValueChange={field.onChange} value={field.value}>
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
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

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

              {salesCategory === "SAMPLE" && (
                <div className="col-span-full">
                  <SampleFollowUpSection
                    onChange={setSampleSteps}
                    initialData={initialFollowUps}
                  />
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

              <FormField
                control={control}
                name="referenceSampleId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="flex items-center gap-1.5 mb-1.5">
                      <Bookmark className="w-4 h-4 text-stone-500" /> Sample No.
                      Reference (Optional)
                    </FormLabel>
                    <Popover open={sampleOpen} onOpenChange={setSampleOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            disabled={salesCategory === "SAMPLE"}
                            className={cn(
                              "w-full justify-between h-10 text-left font-normal",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value
                              ? sampleOrderRefs.find(
                                  (s) => s.id === field.value,
                                )?.orderNumber
                              : salesCategory === "SAMPLE"
                                ? "Kategori berupa sample baru"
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
                    <FormDescription>
                      Hanya dapat diaktifkan jika Sales Category diatur ke
                      "Sales".
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* === SECTION 3: CUSTOMER & LOGISTICS === */}
            <div className="grid md:grid-cols-2 gap-6 p-4 border rounded-lg bg-gray-50/50 items-start">
              <h3 className="md:col-span-2 font-medium text-lg text-gray-700">
                Customer & Logistics
              </h3>

              <FormField
                control={control}
                name="clientId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Client / PIC</FormLabel>
                    <Popover
                      open={clientOpen}
                      onOpenChange={isPending ? setClientOpen : undefined}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            disabled
                            className={cn(
                              "w-full justify-between h-10 bg-gray-100 cursor-not-allowed",
                              !field.value && "text-muted-foreground",
                            )}>
                            {field.value
                              ? clients.find((c) => c.id === field.value)?.name
                              : "Select client..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                    </Popover>
                    <FormDescription className="text-xs text-amber-600">
                      Client tidak dapat diubah setelah order dibuat.
                    </FormDescription>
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
                    <Select onValueChange={field.onChange} value={field.value}>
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

            {/* === SECTION 4: SALES, VENDOR, & REMARK === */}
            <div className="grid md:grid-cols-2 gap-6 p-4 border rounded-lg bg-gray-50/50">
              <h3 className="md:col-span-2 font-medium text-lg text-gray-700">
                Internal & Vendor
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
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <h3 className="font-semibold text-xl text-gray-800">
                    Order Products
                  </h3>
                  {!isPending && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                      Produk terkunci — status {orderStatus}
                    </span>
                  )}
                </div>
                {isPending && (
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
                )}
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
                      className={cn(
                        "border rounded-lg bg-white shadow-sm transition-shadow duration-200",
                        isPending && "hover:shadow-md",
                      )}>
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
                                  onOpenChange={(open) => {
                                    if (isPending)
                                      setOpenCombobox((prev) => ({
                                        ...prev,
                                        [index]: open,
                                      }));
                                  }}>
                                  <PopoverTrigger asChild>
                                    <FormControl>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        role="combobox"
                                        disabled={!isPending}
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
                                                form.setValue(
                                                  `products.${index}.variantId`,
                                                  "",
                                                );
                                                form.setValue(
                                                  `products.${index}.selectedAttributes`,
                                                  {},
                                                );
                                                setOpenCombobox((prev) => ({
                                                  ...prev,
                                                  [index]: false,
                                                }));
                                                updateCalculatedPrice(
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
                          {salesCategory === "SAMPLE" && isPending && (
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

                        <div className="min-w-0 lg:col-span-2">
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
                                      disabled={!isPending}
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
                                      className="h-11 min-w-0 text-center rounded-lg"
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
                                {isPending && selectedProduct && !selectedProduct.isPotential && (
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
                          {fields.length > 1 && isPending && (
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
                                                disabled={
                                                  !isPending || !isAvailable
                                                }
                                                aria-pressed={isSelected}
                                                title={
                                                  !isPending
                                                    ? "Produk hanya dapat diubah ketika order berstatus PENDING"
                                                    : !isAvailable
                                                      ? "Kombinasi ini tidak tersedia"
                                                      : optionLabel
                                                }
                                                onClick={() => {
                                                  if (
                                                    !isPending ||
                                                    !isAvailable
                                                  )
                                                    return;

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
                                                  "disabled:cursor-not-allowed disabled:opacity-50",

                                                  !isAvailable
                                                    ? "border-slate-100 bg-slate-50 text-slate-400"
                                                    : isSelected
                                                      ? "cursor-pointer border-[#975a3e] bg-[#975a3e] text-white shadow-sm"
                                                      : "cursor-pointer border-slate-200 bg-white text-slate-700 enabled:hover:border-[#975a3e]/50 enabled:hover:bg-stone-50",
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
                                    disabled={!isPending}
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
                                    disabled={!isPending}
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

            <Button type="submit" className="text-md" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Perubahan"
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
