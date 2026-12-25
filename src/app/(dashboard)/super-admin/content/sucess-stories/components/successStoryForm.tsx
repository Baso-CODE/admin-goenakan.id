"use client";

import {
  MediaLibraryPicker,
  type MediaAsset,
} from "@/components/media-library/media-library";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Resolver, useForm } from "react-hook-form";
import { z } from "zod";

import { ImageCropper } from "@/helper/image-cropper";
import { useApi } from "@/hooks/useApi";

import { SimpleEditor } from "@/components/tiptap-templates/simple/simple-editor";
import { useCloudinaryUpload } from "@/hooks/useCloudinaryUpload";
import {
  ClipboardList,
  ImageIcon,
  Loader2,
  Type,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";

// === SKEMA VALIDASI ZOD (Hanya untuk ID) ===
const storySchema = z.object({
  heroMediaAssetId: z.string().optional(),
  media1AssetId: z.string().optional(),
  media2AssetId: z.string().optional(),
  titleId: z.string().min(5, "Judul (ID) minimal 5 karakter"),
  clientIds: z.array(z.string().min(1)).min(1, "Pilih minimal satu klien")
    .max(100, "Maksimal 100 klien")
    .refine((ids) => new Set(ids).size === ids.length, "Klien tidak boleh duplikat"),
  sideContentHtmlId: z.string().optional(),
  mainContentHtmlId: z.string().optional(),
});

export type SuccessStoryFormValues = z.infer<typeof storySchema>;

export type ClientData = {
  id: string;
  name: string;
};

export default function SuccessStoryForm({
  initialData,
  onSubmit,
  isLoading = false,
  isSubmitting = false,
}: {
  initialData?: SuccessStoryFormValues & {
    heroImageUrl?: string;
    media1Url?: string;
    media2Url?: string;
    selectedClients?: ClientData[];
  };
  onSubmit: (
    data: SuccessStoryFormValues & {
      heroImageUrl?: string;
      media1Url?: string;
      media2Url?: string;
    },
  ) => Promise<void>;
  isLoading?: boolean;
  isSubmitting?: boolean;
}) {
  const { fetchApi } = useApi();

  const { uploadFile, isUploading: isUploadingToCloudinary } =
    useCloudinaryUpload();

  const [clients, setClients] = useState<ClientData[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [clientLoadError, setClientLoadError] = useState(false);
  const [reloadClients, setReloadClients] = useState(0);
  const [clientSearch, setClientSearch] = useState("");

  // === STATES UNTUK PREVIEW FILE ===
  const [previewHero, setPreviewHero] = useState<string | null>(
    initialData?.heroImageUrl || null,
  );
  const [previewMedia1, setPreviewMedia1] = useState<string | null>(
    initialData?.media1Url || null,
  );
  const [previewMedia2, setPreviewMedia2] = useState<string | null>(
    initialData?.media2Url || null,
  );

  const [selectedHero, setSelectedHero] = useState<File | undefined>();
  const [heroMedia, setHeroMedia] = useState<MediaAsset | null>(null);
  const [selectedMedia1, setSelectedMedia1] = useState<File | undefined>();
  const [libraryMedia1, setLibraryMedia1] = useState<MediaAsset | null>(null);
  const [selectedMedia2, setSelectedMedia2] = useState<File | undefined>();
  const [libraryMedia2, setLibraryMedia2] = useState<MediaAsset | null>(null);

  const form = useForm<SuccessStoryFormValues>({
    resolver: zodResolver(storySchema) as Resolver<SuccessStoryFormValues>,
    defaultValues: initialData ?? {
      titleId: "",
      clientIds: [],
      sideContentHtmlId: "",
      mainContentHtmlId: "",
    },
    mode: "onBlur",
  });

  const { isSubmitting: formIsSubmitting } = form.formState;
  const isCurrentlySubmitting =
    isLoading || isSubmitting || formIsSubmitting || isUploadingToCloudinary;

  useEffect(() => {
    let active = true;
    const getClients = async () => {
      setLoadingClients(true);
      setClientLoadError(false);
      try {
        const res = await fetchApi("/clients/order");
        if (!res.ok) throw new Error("Gagal memuat klien");
        const json = await res.json();
        const list: unknown = json.data ?? json;
        if (!Array.isArray(list)) throw new Error("Data klien tidak valid");
        const options = new Map<string, ClientData>();
        for (const entry of list) {
          if (typeof entry?.id === "string" && entry.id &&
              typeof entry.name === "string") {
            options.set(entry.id, { id: entry.id, name: entry.name || "-" });
          }
        }
        if (active) setClients([...options.values()]);
      } catch {
        if (active) setClientLoadError(true);
      } finally {
        if (active) setLoadingClients(false);
      }
    };
    void getClients();
    return () => { active = false; };
  }, [fetchApi, reloadClients]);

  const clientLabels = new Map(
    [...(initialData?.selectedClients ?? []), ...clients].map((client) => [client.id, client.name]),
  );
  const visibleClients = clients.filter((client) =>
    client.name.toLocaleLowerCase().includes(clientSearch.trim().toLocaleLowerCase()),
  );

  // Handler file
  const handleHeroChange = (file: File) => {
    setHeroMedia(null);
    setSelectedHero(file);
    setPreviewHero(URL.createObjectURL(file));
  };

  const handleMedia1Change = (file: File) => {
    if (file) {
      setLibraryMedia1(null);
      setSelectedMedia1(file);
      setPreviewMedia1(URL.createObjectURL(file));
    }
  };

  const handleMedia2Change = (file: File) => {
    if (file) {
      setLibraryMedia2(null);
      setSelectedMedia2(file);
      setPreviewMedia2(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (values: SuccessStoryFormValues) => {
    try {
      let finalHeroUrl = initialData?.heroImageUrl;
      let finalMedia1Url = initialData?.media1Url;
      let finalMedia2Url = initialData?.media2Url;

      /*
       * ==========================================
       * VALIDASI HERO
       * ==========================================
       */
      if (!selectedHero && !finalHeroUrl && !heroMedia) {
        throw new Error("Hero Image wajib diunggah.");
      }

      /*
       * ==========================================
       * UPLOAD MEDIA
       * ==========================================
       */
      console.time("☁️ TOTAL_MEDIA_UPLOAD");

      const [newHeroUrl, newMedia1Url, newMedia2Url] = await Promise.all([
        selectedHero
          ? uploadFile(selectedHero, "success-stories")
          : Promise.resolve(null),
        selectedMedia1
          ? uploadFile(selectedMedia1, "success-stories")
          : Promise.resolve(null),
        selectedMedia2
          ? uploadFile(selectedMedia2, "success-stories")
          : Promise.resolve(null),
      ]);

      console.timeEnd("☁️ TOTAL_MEDIA_UPLOAD");

      /*
       * ==========================================
       * PILIH URL FINAL
       * ==========================================
       */
      if (newHeroUrl) finalHeroUrl = newHeroUrl;
      if (newMedia1Url) finalMedia1Url = newMedia1Url;
      if (newMedia2Url) finalMedia2Url = newMedia2Url;

      if (!finalHeroUrl && !heroMedia) {
        throw new Error("Hero Image gagal mendapatkan URL.");
      }

      /*
       * ==========================================
       * CREATE / UPDATE KE BACKEND
       * ==========================================
       */
      console.time("🌐 SUCCESS_STORY_API");

      await onSubmit({
        ...values,
        heroMediaAssetId: heroMedia?.id,
        media1AssetId: libraryMedia1?.id,
        media2AssetId: libraryMedia2?.id,
        heroImageUrl: heroMedia ? undefined : finalHeroUrl,
        media1Url: libraryMedia1 ? undefined : finalMedia1Url || undefined,
        media2Url: libraryMedia2 ? undefined : finalMedia2Url || undefined,
      });

      console.timeEnd("🌐 SUCCESS_STORY_API");
    } catch (error) {
      console.error("❌ Success Story Submit Error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan Success Story.",
      );
    } finally {
      console.timeEnd("🟣 TOTAL_SUCCESS_STORY_SUBMIT");
    }
  };

  return (
    <Card className="w-full relative">
      {isCurrentlySubmitting && (
        <div className="absolute inset-0 bg-background/80 z-50 flex items-center justify-center rounded-lg">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      <CardContent className="pt-6">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-8 w-full">
            {/* === BAGIAN 1: GAMBAR & MEDIA === */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">1. Media & Assets</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Hero Image */}
                <div className="col-span-1 md:col-span-2">
                  <FormItem>
                    <FormLabel className="flex items-center gap-2 mb-2">
                      <ImageIcon className="h-4 w-4 text-muted-foreground" />
                      Hero Image Banner (Wajib)
                    </FormLabel>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <MediaLibraryPicker
                        label="Choose Hero Image Banner from Media Library"
                        disabled={isCurrentlySubmitting}
                        onSelect={(asset) => {
                          setSelectedHero(undefined);
                          setHeroMedia(asset);
                          setPreviewHero(asset.url);
                        }}
                      />
                      {heroMedia && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isCurrentlySubmitting}
                          onClick={() => {
                            setHeroMedia(null);
                            setPreviewHero(initialData?.heroImageUrl || null);
                          }}>
                          Cancel selection
                        </Button>
                      )}
                    </div>
                    <FormControl>
                      <ImageCropper
                        aspectRatio={21 / 9}
                        disabled={isCurrentlySubmitting}
                        onCropComplete={handleHeroChange}>
                        <div className="relative w-full h-48 md:h-64 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 transition-colors flex flex-col items-center justify-center overflow-hidden group">
                          {previewHero ? (
                            <>
                              <img
                                src={previewHero}
                                alt="Preview Hero"
                                className="w-full h-full object-contain"
                              />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <p className="text-white font-medium flex items-center gap-2">
                                  <UploadCloud className="h-5 w-5" /> Ubah
                                  Gambar (Crop Ulang)
                                </p>
                              </div>
                            </>
                          ) : (
                            <div className="text-center space-y-2 p-4">
                              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto shadow-sm border border-stone-200">
                                <UploadCloud className="h-6 w-6 text-stone-400" />
                              </div>
                              <div className="text-sm font-medium text-stone-700">
                                Klik untuk unggah Hero Image
                              </div>
                              <p className="text-xs text-stone-500">
                                Otomatis dipotong ke rasio lebar (21:9)
                              </p>
                            </div>
                          )}
                        </div>
                      </ImageCropper>
                    </FormControl>
                  </FormItem>
                </div>

                {/* Media 1 */}
                <div className="col-span-1">
                  <FormItem>
                    <FormLabel className="flex items-center gap-2 mb-2">
                      <Video className="h-4 w-4 text-muted-foreground" />
                      Media 1 (Foto / Video Opsional)
                    </FormLabel>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <MediaLibraryPicker
                        label="Choose Media 1 from Media Library"
                        disabled={isCurrentlySubmitting}
                        onSelect={(asset) => {
                          setSelectedMedia1(undefined);
                          setLibraryMedia1(asset);
                          setPreviewMedia1(asset.url);
                        }}
                      />
                      {libraryMedia1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isCurrentlySubmitting}
                          onClick={() => {
                            setLibraryMedia1(null);
                            setPreviewMedia1(initialData?.media1Url || null);
                          }}>
                          Cancel selection
                        </Button>
                      )}
                    </div>
                    <FormControl>
                      <ImageCropper
                        aspectRatio={3 / 4}
                        allowVideo={
                          true
                        } /* ✨ PASTIKAN INI ADA agar video bisa dipilih */
                        disabled={isCurrentlySubmitting}
                        onCropComplete={handleMedia1Change}>
                        <div className="relative w-full aspect-[3/4] rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 transition-colors flex flex-col items-center justify-center overflow-hidden group cursor-pointer">
                          {previewMedia1 ? (
                            <>
                              {/* ✨ LOGIKA BARU: Cek dari tipe file asli, BUKAN dari kata 'blob' */}
                              {!libraryMedia1 &&
                              (selectedMedia1?.type?.startsWith("video/") ||
                                previewMedia1.endsWith(".mp4") ||
                                previewMedia1.includes("video")) ? (
                                <video
                                  src={previewMedia1}
                                  autoPlay
                                  loop
                                  muted
                                  playsInline
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={previewMedia1}
                                  alt="Media 1"
                                  className="w-full h-full object-cover"
                                />
                              )}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <p className="text-white font-medium flex items-center gap-2">
                                  <UploadCloud className="h-5 w-5" /> Ganti
                                  Media 1
                                </p>
                              </div>
                            </>
                          ) : (
                            <div className="text-center space-y-1 p-4">
                              <UploadCloud className="h-6 w-6 text-stone-400 mx-auto" />
                              <span className="text-xs font-medium text-stone-700">
                                Klik untuk pilih Media 1
                              </span>
                              <p className="text-[10px] text-stone-500">
                                Foto otomatis dipotong ke rasio (3:4)
                              </p>
                            </div>
                          )}
                        </div>
                      </ImageCropper>
                    </FormControl>
                  </FormItem>
                </div>

                {/* Media 2 */}
                <div className="col-span-1">
                  <FormItem>
                    <FormLabel className="flex items-center gap-2 mb-2">
                      <Video className="h-4 w-4 text-muted-foreground" />
                      Media 2 (Foto / Video Opsional)
                    </FormLabel>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <MediaLibraryPicker
                        label="Choose Media 2 from Media Library"
                        disabled={isCurrentlySubmitting}
                        onSelect={(asset) => {
                          setSelectedMedia2(undefined);
                          setLibraryMedia2(asset);
                          setPreviewMedia2(asset.url);
                        }}
                      />
                      {libraryMedia2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isCurrentlySubmitting}
                          onClick={() => {
                            setLibraryMedia2(null);
                            setPreviewMedia2(initialData?.media2Url || null);
                          }}>
                          Cancel selection
                        </Button>
                      )}
                    </div>
                    <FormControl>
                      <ImageCropper
                        aspectRatio={3 / 4}
                        allowVideo={true}
                        disabled={isCurrentlySubmitting}
                        onCropComplete={handleMedia2Change}>
                        <div className="relative w-full aspect-[3/4] rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 transition-colors flex flex-col items-center justify-center overflow-hidden group cursor-pointer">
                          {previewMedia2 ? (
                            <>
                              {/* ✨ LOGIKA BARU: Cek dari tipe file asli, BUKAN dari kata 'blob' */}
                              {!libraryMedia2 &&
                              (selectedMedia2?.type?.startsWith("video/") ||
                                previewMedia2.endsWith(".mp4") ||
                                previewMedia2.includes("video")) ? (
                                <video
                                  src={previewMedia2}
                                  autoPlay
                                  loop
                                  muted
                                  playsInline
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={previewMedia2}
                                  alt="Media 2"
                                  className="w-full h-full object-cover"
                                />
                              )}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <p className="text-white font-medium flex items-center gap-2">
                                  <UploadCloud className="h-5 w-5" /> Ganti
                                  Media 2
                                </p>
                              </div>
                            </>
                          ) : (
                            <div className="text-center space-y-1 p-4">
                              <UploadCloud className="h-6 w-6 text-stone-400 mx-auto" />
                              <span className="text-xs font-medium text-stone-700">
                                Klik untuk pilih Media 2
                              </span>
                              <p className="text-[10px] text-stone-500">
                                Foto otomatis dipotong ke rasio (3:4)
                              </p>
                            </div>
                          )}
                        </div>
                      </ImageCropper>
                    </FormControl>
                  </FormItem>
                </div>
              </div>
            </div>

            {/* === BAGIAN 2: INFORMASI DASAR === */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">
                2. Informasi Dasar
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="col-span-1">
                  <FormField
                    control={form.control}
                    name="clientIds"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pilih Klien *</FormLabel>
                        <div className="space-y-2 rounded-md border p-3">
                          <div className="text-xs text-muted-foreground">
                            {field.value.length} klien dipilih (maks. 100)
                          </div>
                          {field.value.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {field.value.map((clientId, index) => (
                                <span key={clientId} className="inline-flex max-w-full items-center gap-1 rounded-md border bg-muted px-2 py-1 text-xs">
                                  <span className="break-all">
                                    {clientLabels.get(clientId) ?? "Klien tidak tersedia"}
                                    {index === 0 ? " (utama)" : ""}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isCurrentlySubmitting}
                                    className="shrink-0 rounded p-0.5 hover:bg-background disabled:opacity-50"
                                    aria-label={`Hapus ${clientLabels.get(clientId) ?? "klien"}`}
                                    onClick={() => field.onChange(field.value.filter((id) => id !== clientId))}>
                                    <X className="size-3.5" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <FormControl>
                            <Input
                              value={clientSearch}
                              onChange={(event) => setClientSearch(event.target.value)}
                              onBlur={field.onBlur}
                              onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                              disabled={loadingClients || clientLoadError || isCurrentlySubmitting}
                              placeholder="Cari nama klien..."
                            />
                          </FormControl>
                          {loadingClients ? (
                            <p className="text-sm text-muted-foreground">Memuat klien...</p>
                          ) : clientLoadError ? (
                            <div className="space-y-2">
                              <p role="alert" className="text-sm text-destructive">Gagal memuat daftar klien. Pilihan sebelumnya tetap tersimpan.</p>
                              <Button type="button" variant="outline" size="sm" disabled={isCurrentlySubmitting} onClick={() => setReloadClients((n) => n + 1)}>
                                Coba lagi
                              </Button>
                            </div>
                          ) : (
                            <div role="group" aria-label="Daftar klien" className="max-h-52 overflow-y-auto rounded-md border">
                              {visibleClients.length === 0 ? (
                                <p className="p-3 text-sm text-muted-foreground">Klien tidak ditemukan.</p>
                              ) : visibleClients.map((client) => {
                                const checked = field.value.includes(client.id);
                                return (
                                  <label key={client.id} className="flex cursor-pointer items-start gap-2 border-b p-2.5 text-sm last:border-b-0 hover:bg-muted/50">
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 size-4 shrink-0 accent-primary"
                                      checked={checked}
                                      disabled={isCurrentlySubmitting || (!checked && field.value.length >= 100)}
                                      onChange={(event) => field.onChange(
                                        event.target.checked
                                          ? [...field.value, client.id]
                                          : field.value.filter((id) => id !== client.id),
                                      )}
                                    />
                                    <span className="min-w-0 break-words">{client.name}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="col-span-1">
                  <FormField
                    control={form.control}
                    name="titleId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Type className="h-4 w-4 text-muted-foreground" />
                          Judul Cerita *
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Contoh: Sukses bersama PT ABC..."
                            {...field}
                            disabled={isCurrentlySubmitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* === BAGIAN 3: KONTEN HTML (SIMPLE EDITOR) === */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">3. Konten Cerita</h3>

              <div className="grid grid-cols-1 gap-6">
                {/* Side Content ID */}
                <FormField
                  control={form.control}
                  name="sideContentHtmlId"
                  render={({ field }) => (
                    <FormItem className="z-10">
                      <FormLabel>Side Content</FormLabel>
                      <FormControl>
                        <SimpleEditor
                          value={field.value || ""}
                          onChange={field.onChange}
                          minHeight="200px"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Main Content ID */}
                <FormField
                  control={form.control}
                  name="mainContentHtmlId"
                  render={({ field }) => (
                    <FormItem className="z-10">
                      <FormLabel>Main Content</FormLabel>
                      <FormControl>
                        <SimpleEditor
                          value={field.value || ""}
                          onChange={field.onChange}
                          minHeight="300px"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* === SUBMIT BUTTON === */}
            <div className="flex justify-end pt-4">
              <Button
                type="submit"
                className="w-full md:w-auto cursor-pointer"
                variant="default"
                disabled={isCurrentlySubmitting}>
                {isCurrentlySubmitting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <ClipboardList className="h-4 w-4 mr-2" />
                )}
                {initialData ? "Update Success Story" : "Simpan Success Story"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
