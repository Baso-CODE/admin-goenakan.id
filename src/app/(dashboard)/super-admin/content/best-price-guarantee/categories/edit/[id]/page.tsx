"use client";

import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import CategoryBestPriceGuaranteeForm, {
  BestPriceCategoryFormValues,
} from "../../../components/categortBestPriceGuaranteeForm";

const CATEGORY_LIST_URL =
  "/super-admin/content/best-price-guarantee/categories";

export default function EditBestPriceCategory() {
  const { fetchApi, status } = useApi();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [categoryData, setCategoryData] =
    useState<BestPriceCategoryFormValues>();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || status !== "authenticated") return;

    let cancelled = false;

    const fetchData = async () => {
      setIsLoading(true);
      setError("");

      try {
        const res = await fetchApi(
          `/content/best-price-guarantee/categories/${id}`,
        );

        if (!res.ok) {
          throw new Error("Failed to load category.");
        }

        const data = await res.json();

        if (cancelled) return;

        setCategoryData({
          nameId: data.nameId ?? "",
          nameEn: data.nameEn ?? "",
          descriptionId: data.descriptionId ?? "",
          descriptionEn: data.descriptionEn ?? "",
          displayOrder: data.displayOrder ?? 0,
          isActive: data.isActive ?? true,
        });
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load category.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchData();

    return () => {
      cancelled = true;
    };
  }, [id, status, fetchApi]);

  const handleUpdate = async (values: BestPriceCategoryFormValues) => {
    if (status !== "authenticated" || !categoryData || isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetchApi(
        `/content/best-price-guarantee/categories/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(values),
        },
      );

      if (!res.ok) {
        const result = await res.json().catch(() => ({}));

        throw new Error(result.message || "Failed to update category.");
      }

      toast.success("Category updated successfully!");

      router.push(CATEGORY_LIST_URL);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update category.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 mx-auto">
      <h2 className="text-xl font-semibold tracking-tight uppercase">
        Edit Best Price Category
      </h2>

      {error ? (
        <div className="rounded-lg border p-6 space-y-4">
          <p className="text-sm text-destructive">{error}</p>

          <Button
            variant="outline"
            onClick={() => router.push(CATEGORY_LIST_URL)}>
            Back to Categories
          </Button>
        </div>
      ) : (
        <CategoryBestPriceGuaranteeForm
          initialData={categoryData}
          onSubmit={handleUpdate}
          isLoading={isLoading}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}
