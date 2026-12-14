"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  MediaLibraryPicker,
  type MediaAsset,
} from "@/components/media-library/media-library";
import { SimpleEditor } from "@/components/tiptap-templates/simple/simple-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ImageCropper } from "@/helper/image-cropper";
import { useApi } from "@/hooks/useApi";
import { cn } from "@/lib/utils";
import {
  Check,
  Eye,
  FileImage,
  Languages,
  Loader2,
  PackageSearch,
  Plus,
  Save,
  Search,
  Smartphone,
  TagIcon,
  UploadCloud,
  X,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import { AddTagModal } from "../../super-admin/product-tags/components/addTagModal";
import { TagCategoryManagerModal } from "../../super-admin/products/components/TagCategoryManagerModal";
import ArticleCategoryForm, {
  ArticleCategoryFormValues,
} from "../categories/components/formArticleCategories";
import { FormSeo } from "./formArticleSEO";
import { ImagePreviewModal } from "./imagePreviewModal";
import { SEOAnalyzer } from "./seoAnalyzer";

// =========================================================================
// 1. UPDATE ZOD SCHEMA
// =========================================================================
const articleSchema = z.object({
  title: z.string().min(5, "Judul minimal 5 karakter"),
  title_en: z.string().optional(),
  authorName: z.string().min(2, "Nama penulis wajib diisi"),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  content: z.string().min(20, "Konten artikel terlalu pendek"),
  content_en: z.string().optional(),
  autoTranslate: z.boolean().optional(),
  source: z.string().optional(),
  published: z.boolean().default(false),
  productIds: z.array(z.string()).optional().default([]),
  tagIds: z.array(z.string()).optional().default([]),
  coverImageAlt: z.string().optional(),
  coverMediaAssetId: z.string().optional(),
  coverMobileMediaAssetId: z.string().optional(),
  focusKeywords_id: z.string().optional().default(""),
  focusKeywords_en: z.string().optional().default(""),
  seo: z
    .object({
      metaTitle: z.string().max(255, "Maksimal 255 karakter").optional(),
      metaDescription: z.string().optional(),
      keywords: z.string().optional(),
      canonicalUrl: z.string().max(255, "Maksimal 255 karakter").optional(),
      ogTitle: z.string().max(255, "Maksimal 255 karakter").optional(),
      ogDescription: z.string().optional(),
      ogImage: z.string().max(255, "Maksimal 255 karakter").optional(),
      robots: z.string().max(50).optional().default("index, follow"),
      structuredData: z.string().optional(),
    })
    .optional(),
});
export type ArticleFormValues = z.infer<typeof articleSchema>;
export interface ArticleInitialData extends ArticleFormValues {
  coverImage?: string;
  coverImageMobile?: string;
  autoTranslate?: boolean;
  isTranslated?: boolean;
}

interface Tag {
  id: string;
  name: string;
  slug?: string;
}

interface TagCategory {
  id: string;
  name: string;
  slug: string;
  tags: Tag[];
}

export default function FormArticle({
  onSubmit,
  isSubmitting,
  initialData,
  isEditing = false,
}: {
  onSubmit: (
    values: any,
    coverFile: File | null,
    coverMobileFile: File | null,
  ) => void;
  isSubmitting: boolean;
  initialData?: any | null;
  isEditing?: boolean;
}) {
  const { fetchApi, status } = useApi();

  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [tagCategories, setTagCategories] = useState<TagCategory[]>([]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverMobileFile, setCoverMobileFile] = useState<File | null>(null);
  const [desktopMedia, setDesktopMedia] = useState<MediaAsset | null>(null);
  const [mobileMedia, setMobileMedia] = useState<MediaAsset | null>(null);
  const desktopPreview =
    desktopMedia?.url || (isEditing ? initialData?.coverImage : undefined);
  const mobilePreview =
    mobileMedia?.url || (isEditing ? initialData?.coverImageMobile : undefined);
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [isTagCategoryModalOpen, setIsTagCategoryModalOpen] = useState(false);
  const [tagSearchQuery, setTagSearchQuery] = useState("");
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("all");
  const [itemCategoryFilter, setItemCategoryFilter] = useState("all");

  const form = useForm<any>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      title: "",
      title_en: "",
      authorName: "",
      categoryId: "",
      content: "",
      content_en: "",
      autoTranslate: false,
      source: "",
      published: false,
      productIds: [],
      tagIds: [],
      coverImageAlt: "",
      focusKeywords_id: "",
      focusKeywords_en: "",
      seo: {
        metaTitle: "",
        metaDescription: "",
        keywords: "",
        canonicalUrl: "",
        ogTitle: "",
        ogDescription: "",
        ogImage: "",
        robots: "index, follow",
        structuredData: "",
      },
    },
  });

  const watchedTitle = form.watch("title");
  const watchedContent = form.watch("content");
  const watchedKeywords = form.watch("focusKeywords_id");

  useEffect(() => {
    if (!initialData) return;
    form.reset({
      ...initialData,
      productIds:
        initialData.productIds ||
        initialData.relatedProducts?.map(
          (item: any) => item.productId || item.product?.id,
        ) ||
        [],
      tagIds:
        initialData.tagIds || initialData.tags?.map((tag: Tag) => tag.id) || [],
    });
  }, [initialData, form]);

  useEffect(() => {
    const fetchData = async () => {
      if (status !== "authenticated") return;

      try {
        const [catRes, prodRes, tagRes, tagCategoryRes] = await Promise.all([
          fetchApi("/article-categories/list"),
          fetchApi("/products/order"),
          fetchApi("/article-tags/list"),
          fetchApi("/article-tags/categories"),
        ]);

        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(Array.isArray(catData) ? catData : catData.data || []);
        }

        if (prodRes.ok) {
          const response = await prodRes.json();

          const productData = Array.isArray(response)
            ? response
            : Array.isArray(response.data)
              ? response.data
              : [];

          console.table(
            productData.slice(0, 10).map((product: any) => ({
              name: product.name,
              sku: product.sku,
              categoryId: product.categoryId ?? product.category?.id,
              categoryName: product.category?.name ?? product.category?.name_id,
              itemCategoryId:
                product.itemCategoryId ?? product.itemCategory?.id,
              itemCategoryName: product.itemCategory?.name,
            })),
          );

          setProducts(productData);
        }

        if (tagRes.ok) {
          const t = await tagRes.json();
          setAvailableTags(Array.isArray(t) ? t : t.data || []);
        }

        if (tagCategoryRes.ok) {
          const t = await tagCategoryRes.json();
          setTagCategories(Array.isArray(t) ? t : t.data || []);
        }
      } catch (error) {
        console.error("Fetch Data Error:", error);
        toast.error("Gagal memuat data pendukung.");
      } finally {
        setLoadingData(false);
      }
    };

    fetchData();
  }, [status, fetchApi]);

  const handleSubmit = (values: any) => {
    if (!isEditing && !coverFile && !desktopMedia) {
      toast.error(
        "Cover image Desktop wajib diunggah atau dipilih dari Media Library!",
      );
      return;
    }
    onSubmit(
      {
        ...values,
        coverMediaAssetId: coverFile ? undefined : desktopMedia?.id,
        coverMobileMediaAssetId: coverMobileFile ? undefined : mobileMedia?.id,
      },
      coverFile,
      coverMobileFile,
    );
  };

  const handlePreview = (url: string) => {
    setPreviewUrl(url);
    setIsPreviewOpen(true);
  };

  const handleAddCategoryFast = async (data: ArticleCategoryFormValues) => {
    if (status !== "authenticated") return;
    setIsSubmittingCategory(true);
    try {
      const res = await fetchApi("/article-categories", {
        method: "POST",
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        throw new Error("Gagal membuat kategori baru");
      }

      const responseData = await res.json();
      const newCat = responseData.data || responseData;

      setCategories((prev) => [...prev, newCat]);
      form.setValue("categoryId", newCat.id);

      setIsCategoryModalOpen(false);
      toast.success("Kategori berhasil ditambahkan!");
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat menyimpan kategori.");
    } finally {
      setIsSubmittingCategory(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
        <p className="text-sm font-medium animate-pulse">
          Menyiapkan data kategori, produk, dan tags...
        </p>
      </div>
    );
  }
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit, (errors: any) => {
          const firstErrorField = Object.keys(errors)[0];
          let errorMessage = errors[firstErrorField]?.message as
            | string
            | undefined;

          if (!errorMessage && typeof errors[firstErrorField] === "object") {
            const nestedError = Object.values(
              errors[firstErrorField],
            )[0] as any;
            errorMessage =
              nestedError?.message ||
              "Mohon lengkapi data yang berbentuk list atau SEO.";
          }

          // 3. Tampilkan pesan peringatan lewat toast
          toast.error(
            `Periksa kembali isian Anda: ${errorMessage || "Ada field yang belum sesuai."}`,
          );

          console.error("Form Validation Errors:", errors);
        })}
        className="space-y-8">
        <Tabs defaultValue="content" className="w-full">
          <TabsList className="mb-6 bg-stone-100 p-1">
            <TabsTrigger value="content" className="font-bold px-8">
              KONTEN ARTIKEL
            </TabsTrigger>
            <TabsTrigger value="seo" className="font-bold px-8">
              PENGATURAN SEO
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="content"
            className="space-y-8 mt-0 focus-visible:outline-none">
            {/* AREA UPLOAD COVER */}
            <Card className="p-6 border-stone-200 shadow-sm bg-stone-50/30">
              <FormLabel className="text-base font-bold flex items-center gap-2 mb-6">
                <FileImage className="w-5 h-5 text-primary" /> Manajemen Sampul
                Artikel
              </FormLabel>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* --- UPLOAD DESKTOP (Rasio 16:9) --- */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
                    <FileImage className="w-4 h-4" /> Cover Desktop (Wajib)
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <MediaLibraryPicker
                      label="Choose desktop image from Media Library"
                      disabled={isSubmitting}
                      onSelect={(asset) => {
                        setCoverFile(null);
                        setDesktopMedia(asset);
                      }}
                    />
                    {desktopMedia && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => setDesktopMedia(null)}>
                        Cancel library selection
                      </Button>
                    )}
                  </div>
                  {desktopMedia && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {desktopMedia.originalName} ·{" "}
                      {desktopMedia.width} × {desktopMedia.height}. Original
                      image is reused without cropping or uploading.
                    </p>
                  )}

                  <ImageCropper
                    aspectRatio={16 / 9}
                    onCropComplete={(croppedFile) => {
                      setDesktopMedia(null);
                      setCoverFile(croppedFile);
                    }}>
                    <div className="flex justify-center border-2 border-dashed rounded-xl p-2 bg-white min-h-48 items-center relative cursor-pointer hover:border-primary transition-all">
                      {coverFile ? (
                        <div className="relative group w-full h-44 cursor-zoom-in">
                          <img
                            src={URL.createObjectURL(coverFile)}
                            className="w-full h-full object-cover rounded-lg"
                          />
                          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg pointer-events-none">
                            <ZoomIn className="text-white w-8 h-8" />
                          </div>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCoverFile(null);
                            }}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : desktopPreview ? (
                        <div className="relative group w-full h-44 cursor-pointer">
                          <img
                            src={desktopPreview}
                            alt="Cover artikel desktop"
                            className="w-full h-full object-cover rounded-lg"
                          />

                          {/* Overlay untuk mengganti gambar */}
                          <div
                            className="
      absolute inset-0
      bg-black/50
      opacity-0 group-hover:opacity-100
      transition-opacity
      flex flex-col items-center justify-center
      rounded-lg
      pointer-events-none
    ">
                            <UploadCloud className="text-white w-7 h-7 mb-2" />

                            <span className="text-white text-sm font-semibold">
                              Ganti Cover Desktop
                            </span>

                            <span className="text-white/80 text-xs mt-1">
                              Klik untuk upload & crop
                            </span>
                          </div>

                          {/* Tombol preview terpisah */}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="absolute bottom-2 right-2 z-20 gap-2"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handlePreview(desktopPreview);
                            }}>
                            <Eye className="w-4 h-4" />
                            Preview
                          </Button>
                        </div>
                      ) : (
                        <div className="text-center text-stone-400 p-4">
                          <FileImage className="w-10 h-10 mx-auto mb-2 opacity-20" />
                          <p className="text-xs font-semibold text-stone-600">
                            Klik untuk unggah & crop Desktop
                          </p>
                          <p className="text-[10px] text-stone-400 mt-1">
                            Rasio 16:9 disarankan
                          </p>
                        </div>
                      )}
                    </div>
                  </ImageCropper>
                </div>

                {/* --- UPLOAD MOBILE (Rasio 9:16) --- */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
                    <Smartphone className="w-4 h-4" /> Cover Mobile (Opsional)
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <MediaLibraryPicker
                      label="Choose mobile image from Media Library"
                      disabled={isSubmitting}
                      onSelect={(asset) => {
                        setCoverMobileFile(null);
                        setMobileMedia(asset);
                      }}
                    />
                    {mobileMedia && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => setMobileMedia(null)}>
                        Cancel library selection
                      </Button>
                    )}
                  </div>
                  {mobileMedia && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {mobileMedia.originalName} · {mobileMedia.width}{" "}
                      × {mobileMedia.height}. Original image is reused without
                      cropping or uploading.
                    </p>
                  )}

                  <ImageCropper
                    aspectRatio={9 / 16}
                    onCropComplete={(croppedFile) => {
                      setMobileMedia(null);
                      setCoverMobileFile(croppedFile);
                    }}>
                    <div className="flex justify-center border-2 border-dashed rounded-xl p-2 bg-white min-h-48 items-center relative cursor-pointer hover:border-primary transition-all">
                      {coverMobileFile ? (
                        <div className="relative group w-32 h-44 cursor-zoom-in">
                          <img
                            src={URL.createObjectURL(coverMobileFile)}
                            className="w-full h-full object-cover rounded-lg"
                          />
                          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg pointer-events-none">
                            <ZoomIn className="text-white w-8 h-8" />
                          </div>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity z-20"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCoverMobileFile(null);
                            }}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : mobilePreview ? (
                        <div className="relative group w-32 h-44 cursor-pointer">
                          <img
                            src={mobilePreview}
                            alt="Cover artikel mobile"
                            className="w-full h-full object-cover rounded-lg"
                          />

                          {/* Overlay untuk mengganti gambar */}
                          <div
                            className="
      absolute inset-0
      bg-black/50
      opacity-0 group-hover:opacity-100
      transition-opacity
      flex flex-col items-center justify-center
      rounded-lg
      pointer-events-none
    ">
                            <UploadCloud className="text-white w-6 h-6 mb-2" />

                            <span className="text-white text-xs font-semibold text-center">
                              Ganti Cover Mobile
                            </span>

                            <span className="text-white/80 text-[10px] mt-1">
                              Klik untuk upload
                            </span>
                          </div>

                          {/* Tombol preview */}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="absolute bottom-2 right-2 z-20 gap-1 text-xs px-2"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handlePreview(mobilePreview);
                            }}>
                            <Eye className="w-3 h-3" />
                            Preview
                          </Button>
                        </div>
                      ) : (
                        <div className="text-center text-stone-400 p-4">
                          <Smartphone className="w-8 h-8 mx-auto mb-2 opacity-20" />
                          <p className="text-xs font-semibold text-stone-600">
                            Klik untuk unggah & crop Mobile
                          </p>
                          <p className="text-[10px] text-stone-400 mt-1">
                            Rasio 9:16 disarankan
                          </p>
                        </div>
                      )}
                    </div>
                  </ImageCropper>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-stone-200">
                <FormField
                  control={form.control}
                  name="coverImageAlt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold">
                        Teks Alternatif Gambar (Alt Text - SEO)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Deskripsi singkat gambar untuk dibaca oleh mesin pencari Google..."
                          className="bg-white"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Card>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* KOLOM KIRI (AREA UTAMA) */}
              <div className="lg:col-span-2 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel className="font-bold">
                          Judul Artikel
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Masukkan judul yang menarik..."
                            className="text-lg py-6 shadow-sm"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="authorName"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel className="font-bold">
                          Nama Penulis
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Contoh: Baso Afriza"
                            className="bg-white shadow-sm"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="tagIds"
                  render={({ field }) => {
                    const selectedTagIds: string[] = field.value || [];

                    return (
                      <FormItem className="flex flex-col">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <FormLabel className="font-bold flex items-center gap-2">
                              <TagIcon className="w-4 h-4" /> Tags
                            </FormLabel>
                            <p className="text-[11px] text-muted-foreground mt-1">
                              Menggunakan tag dan group yang sama dengan tag
                              produk.
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsTagCategoryModalOpen(true)}
                              className="text-xs h-8 border-dashed border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                              <Plus className="w-3.5 h-3.5 mr-1" />
                              Kelola Group
                            </Button>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsTagModalOpen(true)}
                              className="text-xs h-8">
                              <Plus className="w-3.5 h-3.5 mr-1" />
                              Tag Baru
                            </Button>
                          </div>
                        </div>

                        {tagCategories.length > 0 && (
                          <div className="flex flex-wrap gap-2 items-center p-2 bg-slate-50 dark:bg-stone-900 rounded-md border border-slate-100 dark:border-stone-800">
                            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mr-1 select-none">
                              Tag Groups:
                            </span>

                            {tagCategories.map((category) => {
                              const categoryTagIds = (category.tags || []).map(
                                (tag) => tag.id,
                              );

                              if (categoryTagIds.length === 0) return null;

                              const selectedCategoryTagIds =
                                categoryTagIds.filter((id) =>
                                  selectedTagIds.includes(id),
                                );

                              const isAllSelected =
                                selectedCategoryTagIds.length ===
                                categoryTagIds.length;

                              const isPartSelected =
                                selectedCategoryTagIds.length > 0 &&
                                !isAllSelected;

                              return (
                                <button
                                  key={category.id}
                                  type="button"
                                  title={`${category.name} (${category.tags
                                    .map((tag) => tag.name)
                                    .join(", ")})`}
                                  onClick={() => {
                                    if (isAllSelected) {
                                      field.onChange(
                                        selectedTagIds.filter(
                                          (id) => !categoryTagIds.includes(id),
                                        ),
                                      );
                                      return;
                                    }

                                    field.onChange(
                                      Array.from(
                                        new Set([
                                          ...selectedTagIds,
                                          ...categoryTagIds,
                                        ]),
                                      ),
                                    );
                                  }}
                                  className={cn(
                                    "text-xs px-2.5 py-1 rounded-full border transition-all duration-150 font-medium select-none",
                                    isAllSelected
                                      ? "bg-indigo-600 border-indigo-600 text-white font-semibold shadow-xs"
                                      : isPartSelected
                                        ? "bg-indigo-50 border-dashed border-indigo-300 text-indigo-700 font-semibold"
                                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                                  )}>
                                  {category.name}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                type="button"
                                variant="outline"
                                role="combobox"
                                className={cn(
                                  "w-full justify-between bg-white min-h-11 h-auto py-2",
                                  selectedTagIds.length === 0 &&
                                    "text-muted-foreground",
                                )}>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedTagIds.length > 0
                                    ? selectedTagIds.map((id) => {
                                        const tag = availableTags.find(
                                          (item) => item.id === id,
                                        );

                                        return (
                                          <Badge
                                            key={id}
                                            variant="secondary"
                                            className="bg-stone-100 text-stone-700">
                                            {tag?.name || "Unknown Tag"}
                                          </Badge>
                                        );
                                      })
                                    : "Cari & pilih tag..."}
                                </div>
                                <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>

                          <PopoverContent
                            className="w-(--radix-popover-trigger-width) p-0"
                            align="start">
                            <Command>
                              <CommandInput
                                placeholder="Cari tag produk..."
                                value={tagSearchQuery}
                                onValueChange={setTagSearchQuery}
                              />

                              <CommandList>
                                <CommandEmpty className="py-4 flex flex-col items-center justify-center gap-2">
                                  <span className="text-sm text-muted-foreground">
                                    Tag tidak ditemukan.
                                  </span>

                                  {tagSearchQuery.trim() && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setIsTagModalOpen(true)}>
                                      <Plus className="w-4 h-4 mr-1" />
                                      Buat Tag "{tagSearchQuery}"
                                    </Button>
                                  )}
                                </CommandEmpty>

                                <CommandGroup>
                                  {availableTags.map((tag) => {
                                    const selected = selectedTagIds.includes(
                                      tag.id,
                                    );

                                    return (
                                      <CommandItem
                                        key={tag.id}
                                        value={tag.name}
                                        onSelect={() => {
                                          field.onChange(
                                            selected
                                              ? selectedTagIds.filter(
                                                  (id) => id !== tag.id,
                                                )
                                              : [...selectedTagIds, tag.id],
                                          );
                                          setTagSearchQuery("");
                                        }}>
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4",
                                            selected
                                              ? "opacity-100"
                                              : "opacity-0",
                                          )}
                                        />
                                        {tag.name}
                                      </CommandItem>
                                    );
                                  })}
                                </CommandGroup>

                                <div className="h-px bg-stone-100 my-1" />

                                <CommandItem
                                  onSelect={() => setIsTagModalOpen(true)}
                                  className="text-blue-600 font-medium justify-center cursor-pointer">
                                  <Plus className="mr-2 h-4 w-4" />
                                  Tambah Tag Baru Sekaligus
                                </CommandItem>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>

                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={form.control}
                  name="productIds"
                  render={({ field }) => {
                    const selectedProductIds: string[] = field.value || [];

                    const selectedProducts = products.filter((product) =>
                      selectedProductIds.includes(product.id),
                    );

                    // Mendukung respons API yang memiliki categoryId langsung
                    // maupun respons lama yang hanya mengembalikan relasi.
                    const getProductCategoryId = (
                      product: any,
                    ): string | null =>
                      product.categoryId ?? product.category?.id ?? null;

                    const getItemCategoryId = (product: any): string | null =>
                      product.itemCategoryId ??
                      product.itemCategory?.id ??
                      null;

                    // Daftar Product Category unik.
                    const productCategories = Array.from(
                      new Map(
                        products
                          .filter((product) => product.category?.id)
                          .map((product) => [
                            product.category.id,
                            {
                              id: product.category.id,
                              name:
                                product.category.name ??
                                product.category.name_id ??
                                "Tanpa nama kategori",
                            },
                          ]),
                      ).values(),
                    ).sort((a, b) => a.name.localeCompare(b.name));

                    // Daftar Item Category berdasarkan Product Category.
                    const itemCategories = Array.from(
                      new Map(
                        products
                          .filter((product) => {
                            if (!product.itemCategory?.id) return false;

                            if (productCategoryFilter === "all") return true;

                            return (
                              getProductCategoryId(product) ===
                              productCategoryFilter
                            );
                          })
                          .map((product) => [
                            product.itemCategory.id,
                            {
                              id: product.itemCategory.id,
                              name: product.itemCategory.name,
                              productCategoryId:
                                product.itemCategory.productCategoryId,
                            },
                          ]),
                      ).values(),
                    ).sort((a, b) => a.name.localeCompare(b.name));

                    // Filter gabungan Product Category + Item Category + Search.
                    const searchTerm = productSearchQuery.trim().toLowerCase();

                    const filteredProducts = products.filter((product) => {
                      const categoryId = getProductCategoryId(product);
                      const itemCategoryId = getItemCategoryId(product);

                      const matchesCategory =
                        productCategoryFilter === "all" ||
                        categoryId === productCategoryFilter;

                      const matchesItemCategory =
                        itemCategoryFilter === "all" ||
                        itemCategoryId === itemCategoryFilter;

                      const matchesSearch =
                        !searchTerm ||
                        String(product.name ?? "")
                          .toLowerCase()
                          .includes(searchTerm) ||
                        String(product.sku ?? "")
                          .toLowerCase()
                          .includes(searchTerm);

                      return (
                        matchesCategory && matchesItemCategory && matchesSearch
                      );
                    });

                    return (
                      <FormItem className="flex flex-col pt-4">
                        <div className="flex flex-col mb-2">
                          <FormLabel className="text-base font-bold flex items-center gap-2">
                            <PackageSearch className="w-4 h-4" />
                            Produk Terkait
                          </FormLabel>

                          <p className="text-[11px] text-muted-foreground mt-1">
                            Filter berdasarkan Product Category dan Item
                            Category, kemudian pilih produk untuk
                            direkomendasikan.
                          </p>
                        </div>

                        {/* FILTER KATEGORI PRODUK */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-stone-700">
                              Product Category
                            </p>

                            <Select
                              value={productCategoryFilter}
                              onValueChange={(value) => {
                                setProductCategoryFilter(value);

                                // Reset subkategori, bukan produk terpilih.
                                setItemCategoryFilter("all");
                              }}>
                              <SelectTrigger className="w-full bg-white">
                                <SelectValue placeholder="Pilih kategori produk" />
                              </SelectTrigger>

                              <SelectContent>
                                <SelectItem value="all">
                                  Semua Product Category
                                </SelectItem>

                                {productCategories.map((category) => (
                                  <SelectItem
                                    key={category.id}
                                    value={category.id}>
                                    {category.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-stone-700">
                              Item Category
                            </p>

                            <Select
                              value={itemCategoryFilter}
                              onValueChange={setItemCategoryFilter}>
                              <SelectTrigger className="w-full bg-white">
                                <SelectValue placeholder="Pilih item category" />
                              </SelectTrigger>

                              <SelectContent>
                                <SelectItem value="all">
                                  Semua Item Category
                                </SelectItem>

                                {itemCategories.map((category) => (
                                  <SelectItem
                                    key={category.id}
                                    value={category.id}>
                                    {category.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* PRODUCT SEARCH */}
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                type="button"
                                variant="outline"
                                role="combobox"
                                className="w-full justify-between bg-white text-muted-foreground hover:text-stone-700 font-normal">
                                <span className="truncate">
                                  Cari nama atau SKU produk...
                                </span>

                                <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>

                          <PopoverContent
                            className="w-(--radix-popover-trigger-width) p-0"
                            align="start">
                            <Command shouldFilter={false}>
                              <CommandInput
                                placeholder="Cari nama atau SKU produk..."
                                className="h-10"
                                value={productSearchQuery}
                                onValueChange={setProductSearchQuery}
                              />

                              <CommandList>
                                {filteredProducts.length === 0 ? (
                                  <div className="py-6 text-center text-sm text-muted-foreground">
                                    Produk tidak ditemukan untuk filter ini.
                                  </div>
                                ) : (
                                  <CommandGroup>
                                    {filteredProducts.map((product) => {
                                      const isSelected =
                                        selectedProductIds.includes(product.id);

                                      return (
                                        <CommandItem
                                          key={product.id}
                                          value={product.id}
                                          onSelect={() => {
                                            field.onChange(
                                              isSelected
                                                ? selectedProductIds.filter(
                                                    (id) => id !== product.id,
                                                  )
                                                : [
                                                    ...selectedProductIds,
                                                    product.id,
                                                  ],
                                            );
                                          }}>
                                          <Check
                                            className={cn(
                                              "mr-2 h-4 w-4 shrink-0",
                                              isSelected
                                                ? "opacity-100"
                                                : "opacity-0",
                                            )}
                                          />

                                          <div className="flex flex-col min-w-0">
                                            <span className="text-sm font-medium truncate">
                                              {product.name}
                                            </span>

                                            <span className="text-[10px] text-muted-foreground">
                                              SKU: {product.sku}
                                            </span>

                                            <span className="text-[10px] text-muted-foreground">
                                              {product.category?.name ??
                                                product.category?.name_id ??
                                                "Tanpa kategori"}
                                              {" / "}
                                              {product.itemCategory?.name ??
                                                "Tanpa item category"}
                                            </span>
                                          </div>
                                        </CommandItem>
                                      );
                                    })}
                                  </CommandGroup>
                                )}
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>

                        {/* SELECTED PRODUCT COUNT */}
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-[11px] text-muted-foreground">
                            {filteredProducts.length} produk sesuai filter
                          </span>

                          <span className="text-[11px] font-medium text-blue-600">
                            {selectedProductIds.length} dipilih
                          </span>
                        </div>

                        {/* PRODUK YANG SUDAH DIPILIH */}
                        {selectedProducts.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-3 p-3 border rounded-lg bg-stone-50/50">
                            {selectedProducts.map((product) => (
                              <div
                                key={product.id}
                                className="inline-flex items-center px-2.5 py-1.5 rounded-md border bg-white shadow-sm group max-w-full">
                                <span className="text-[11px] font-medium truncate pr-2 max-w-50">
                                  {product.name}
                                </span>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 text-stone-400 hover:text-rose-600 shrink-0 rounded-sm"
                                  onClick={() => {
                                    field.onChange(
                                      selectedProductIds.filter(
                                        (id) => id !== product.id,
                                      ),
                                    );
                                  }}>
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}

                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>

              {/* KOLOM KANAN (SIDEBAR PENGATURAN & SEO) */}
              <div className="space-y-6">
                <Card className="p-4 bg-stone-50/50 shadow-sm border-stone-200">
                  <div className="space-y-5">
                    <FormField
                      control={form.control}
                      name="autoTranslate"
                      render={({ field }) => {
                        const hasBeenTranslated =
                          isEditing && initialData?.isTranslated;

                        return (
                          <FormItem className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 p-3 shadow-sm">
                            <div className="space-y-1">
                              <FormLabel className="text-sm font-bold flex items-center gap-2 text-blue-800">
                                <Languages className="w-4 h-4" />
                                {hasBeenTranslated
                                  ? "Terjemahkan Bagian Baru?"
                                  : "Auto Translate"}
                              </FormLabel>
                              <p className="text-[10px] text-blue-600 leading-tight">
                                {hasBeenTranslated
                                  ? "Nyalakan jika ada tambahan teks Indonesia baru yang ingin diterjemahkan otomatis."
                                  : "Terjemahkan otomatis ke Bahasa Inggris saat disimpan."}
                              </p>

                              {/* Badge Status */}
                              {hasBeenTranslated && (
                                <div className="pt-1">
                                  <Badge
                                    variant="outline"
                                    className="bg-green-100 text-green-700 border-green-300 text-[9px] px-1.5 py-0">
                                    <Check className="w-3 h-3 mr-1" /> Sudah
                                    Terjemahan
                                  </Badge>
                                </div>
                              )}
                            </div>

                            <FormControl>
                              <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                          </FormItem>
                        );
                      }}
                    />
                    <FormField
                      control={form.control}
                      name="categoryId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-bold">Kategori</FormLabel>

                          <Dialog
                            open={isCategoryModalOpen}
                            onOpenChange={setIsCategoryModalOpen}>
                            <DialogContent className="sm:max-w-md">
                              <DialogHeader>
                                <DialogTitle>
                                  Tambah Kategori Artikel
                                </DialogTitle>
                              </DialogHeader>
                              <ArticleCategoryForm
                                onSubmit={handleAddCategoryFast}
                                isSubmitting={isSubmittingCategory}
                              />
                            </DialogContent>
                          </Dialog>

                          <Select
                            value={field.value}
                            onValueChange={(value) => {
                              if (value === "add_new_category") {
                                setIsCategoryModalOpen(true);
                              } else {
                                field.onChange(value);
                              }
                            }}>
                            <FormControl>
                              <SelectTrigger className="bg-white">
                                <SelectValue placeholder="Pilih Kategori" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id}>
                                  {cat.name_id}
                                </SelectItem>
                              ))}

                              {/* Garis Pemisah Visual */}
                              <div className="h-1px bg-stone-200 my-1 mx-2" />

                              <SelectItem
                                value="add_new_category"
                                className="text-blue-600 font-semibold focus:text-blue-800 focus:bg-blue-50 cursor-pointer">
                                <div className="flex items-center gap-2 text-xs">
                                  <Plus className="w-4 h-4" />
                                  Buat Kategori Baru...
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="published"
                      render={({ field }) => (
                        <FormItem className="flex items-center justify-between rounded-lg border bg-white p-3 shadow-sm">
                          <FormLabel className="text-sm font-medium">
                            Status Publish
                          </FormLabel>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="source"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs">
                            Referensi/Sumber
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="URL Sumber..."
                              className="bg-white text-xs"
                              {...field}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                </Card>

                {/* Kotak Khusus Analisis SEO */}
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="focusKeywords_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-bold text-blue-600">
                          Target Kata Kunci (SEO)
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="sepatu lari, diskon sepatu, ..."
                            className="bg-white border-blue-200"
                            {...field}
                          />
                        </FormControl>
                        <p className="text-[10px] text-muted-foreground leading-tight">
                          Gunakan koma (,) untuk memasukkan lebih dari satu kata
                          kunci yang diincar.
                        </p>
                      </FormItem>
                    )}
                  />

                  <SEOAnalyzer
                    title={watchedTitle || ""}
                    content={watchedContent || ""}
                    focusKeywords={watchedKeywords || ""}
                  />
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-stone-200">
              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex justify-between items-end mb-4">
                      <FormLabel className="text-xl font-bold">
                        Isi Artikel
                      </FormLabel>
                      <span className="text-xs text-muted-foreground italic">
                        Auto-save aktif
                      </span>
                    </div>
                    <FormControl>
                      <div
                        className="
      article-editor-container
      relative w-full min-w-0
      overflow-visible
      rounded-xl
      bg-white
      shadow-sm
    ">
                        <SimpleEditor
                          value={field.value}
                          onChange={field.onChange}
                          minHeight="50vh"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </TabsContent>

          <TabsContent value="seo" className="mt-0 focus-visible:outline-none">
            <FormSeo control={form.control} />
          </TabsContent>
        </Tabs>
        <div className="sticky bottom-4 z-20 px-4 sm:px-0">
          <Button
            type="submit"
            className="w-full  text-white font-semibold py-4 px-4 rounded-lg shadow-md hover:shadow-lg transition-all active:scale-95"
            disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="mr-2 h-6 w-6" />
                {isEditing ? "Perbarui Artikel" : "Terbitkan Artikel"}
              </>
            )}
          </Button>
        </div>
      </form>

      <AddTagModal
        isOpen={isTagModalOpen}
        onClose={() => {
          setIsTagModalOpen(false);
          setTagSearchQuery("");
        }}
        onSuccess={(newTags) => {
          setAvailableTags((prev) => {
            const existingIds = new Set(prev.map((tag) => tag.id));
            const merged = [...prev];

            newTags.forEach((tag) => {
              if (!existingIds.has(tag.id)) {
                merged.push(tag);
                existingIds.add(tag.id);
              }
            });

            return merged;
          });

          const currentTagIds = form.getValues("tagIds") || [];

          form.setValue(
            "tagIds",
            Array.from(
              new Set([...currentTagIds, ...newTags.map((tag) => tag.id)]),
            ),
            {
              shouldDirty: true,
              shouldValidate: true,
            },
          );

          setTagSearchQuery("");
        }}
      />

      <TagCategoryManagerModal
        isOpen={isTagCategoryModalOpen}
        onClose={() => setIsTagCategoryModalOpen(false)}
        availableTags={availableTags}
        tagCategories={tagCategories}
        onCategoriesChange={(updated) => {
          setTagCategories(updated);
        }}
        onTagCreated={(newTag) => {
          setAvailableTags((prev) => {
            if (prev.some((tag) => tag.id === newTag.id)) return prev;

            return [
              ...prev,
              {
                id: newTag.id,
                name: newTag.name,
                slug: (newTag as Tag).slug || "",
              },
            ];
          });
        }}
      />

      <ImagePreviewModal
        src={previewUrl}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        alt="Preview Sampul Artikel"
      />
    </Form>
  );
}
