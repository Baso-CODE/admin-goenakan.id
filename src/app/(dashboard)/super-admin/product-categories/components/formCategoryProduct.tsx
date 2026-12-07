"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { MediaLibraryPicker, type MediaAsset } from "@/components/media-library/media-library";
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
import { Switch } from "@/components/ui/switch";
import { ClipboardList, Globe, ImageIcon, Loader2, Tag, X } from "lucide-react";
import Image from "next/image";

// === SCHEMA ===
const productCategorySchema = z.object({
  name_id: z
    .string()
    .min(2, { message: "Nama Kategori (ID) minimal 2 karakter." }),
  name_en: z.string().optional(),
  image: z.any().optional(), // Menampung file gambar
  isActive: z.boolean().optional(),
});

export type ProductCategoryFormValues = z.infer<typeof productCategorySchema>;

export default function ProductCategoryForm({
  initialData,
  onSubmit,
  isLoading = false,
  isSubmitting = false,
}: {
  initialData?: any;
  onSubmit: (data: FormData) => void;
  isLoading?: boolean;
  isSubmitting?: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaAsset | null>(null);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const form = useForm<ProductCategoryFormValues>({
    resolver: zodResolver(productCategorySchema),
    defaultValues: {
      name_id: initialData?.name_id || initialData?.name || "",
      name_en: initialData?.name_en || "",
      isActive: initialData?.isActive !== undefined ? initialData.isActive : true,
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        name_id: initialData.name_id || initialData.name || "",
        name_en: initialData.name_en || "",
        isActive: initialData.isActive !== undefined ? initialData.isActive : true,
      });
      setSelectedMedia(null);
      setPreview(initialData.image || null);
    }
  }, [initialData, form]);

  const handleImageChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    onChange: any,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedMedia(null);
      onChange(file);
      setPreview(URL.createObjectURL(file));
      e.target.value = "";
    }
  };

  const handleSubmit = (values: ProductCategoryFormValues) => {
    const formData = new FormData();
    formData.append("name_id", values.name_id);
    if (values.name_en) {
      formData.append("name_en", values.name_en);
    }
    if (selectedMedia) {
      formData.append("imageMediaAssetId", selectedMedia.id);
    } else if (values.image instanceof File) {
      formData.append("image", values.image);
    }
    formData.append("isActive", String(values.isActive ?? true));
    onSubmit(formData);
  };

  return (
    <Card className="w-full relative">
      {(isLoading || isSubmitting) && (
        <div className="absolute inset-0 bg-background/80 z-10 flex items-center justify-center rounded-lg">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}
      <CardContent className="pt-6">
        <Form {...form}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              form.handleSubmit(handleSubmit)(e);
            }}
            className="space-y-6">
            <div className="grid grid-cols-1 gap-6">
              {/* === Category Name === */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* === Category Name (Indonesian) === */}
                <FormField
                  control={form.control}
                  name="name_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-muted-foreground" />
                        Category Name (Indonesian) *
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Masukkan nama kategori (ID)"
                          {...field}
                          disabled={isLoading || isSubmitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* === Category Name (English) === */}
                <FormField
                  control={form.control}
                  name="name_en"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-muted-foreground" />
                        Category Name (English)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter category name (EN)"
                          {...field}
                          value={field.value || ""} // Menghindari warning nilai undefined
                          disabled={isLoading || isSubmitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* === Category Image === */}
              <FormField
                control={form.control}
                name="image"
                render={({ field: { value, onChange, ...fieldProps } }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <ImageIcon className="h-4 w-4 text-muted-foreground" />
                      Category Image
                    </FormLabel>
                    <div className="flex flex-wrap items-center gap-2">
                      <MediaLibraryPicker label="Choose from Media Library" disabled={isLoading || isSubmitting} onSelect={(asset) => {
                        form.setValue("image", undefined);
                        setSelectedMedia(asset);
                        setPreview(asset.url);
                      }} />
                      {selectedMedia && <Button type="button" variant="ghost" size="sm" disabled={isLoading || isSubmitting} onClick={() => {
                        setSelectedMedia(null);
                        setPreview(initialData?.image || null);
                      }}>Cancel selection</Button>}
                    </div>
                    <div className="space-y-4">
                      {preview && (
                        <div className="relative w-full aspect-video md:w-64 border rounded-lg overflow-hidden bg-stone-100">
                          <Image
                            src={preview}
                            alt="Preview"
                            fill
                            className="object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setPreview(selectedMedia ? initialData?.image || null : null);
                              setSelectedMedia(null);
                              form.setValue("image", undefined);
                            }}
                            className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      <FormControl>
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageChange(e, onChange)}
                          disabled={isLoading || isSubmitting}
                          className="cursor-pointer"
                          {...fieldProps}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* === Active Status === */}
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base font-semibold">
                        Status Kategori
                      </FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Jika dinonaktifkan, kategori dan produk di dalamnya tidak akan ditampilkan di sisi klien (storefront).
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value ?? true}
                        onCheckedChange={field.onChange}
                        disabled={isLoading || isSubmitting}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                className="w-full md:w-auto"
                disabled={isLoading || isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <ClipboardList className="h-4 w-4 mr-2" />
                )}
                {initialData ? "Update Category" : "Save Category"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
