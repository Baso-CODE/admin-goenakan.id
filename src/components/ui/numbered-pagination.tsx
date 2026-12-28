"use client";

import { Button } from "@/components/ui/button";

type PaginationMeta = {
  hasNext: boolean;
  hasPrevious: boolean;
  page: number;
  perPage: number;
  total: number;
};

type PageItem = number | "ellipsis";

type NumberedPaginationProps = {
  meta: PaginationMeta | null;
  page: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  label?: string;
};

function getPageNumbers(currentPage: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const visible = new Set<number>([
    1,
    2,
    totalPages - 1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);

  if (currentPage <= 3) {
    visible.add(3);
    visible.add(4);
  }

  if (currentPage >= totalPages - 2) {
    visible.add(totalPages - 2);
    visible.add(totalPages - 3);
  }

  const sorted = [...visible]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);

  const result: PageItem[] = [];

  sorted.forEach((value, index) => {
    const previous = sorted[index - 1];

    if (previous !== undefined) {
      const gap = value - previous;

      if (gap === 2) {
        result.push(previous + 1);
      } else if (gap > 2) {
        result.push("ellipsis");
      }
    }

    result.push(value);
  });

  return result;
}

export function NumberedPagination({
  meta,
  page,
  onPageChange,
  disabled = false,
  label = "Pagination",
}: NumberedPaginationProps) {
  if (!meta) return null;

  const totalPages =
    Number.isSafeInteger(meta.total) &&
    meta.total >= 0 &&
    Number.isSafeInteger(meta.perPage) &&
    meta.perPage > 0
      ? Math.max(1, Math.ceil(meta.total / meta.perPage))
      : null;

  const pageNumbers =
    totalPages === null
      ? []
      : getPageNumbers(Math.min(page, totalPages), totalPages);

  const isDisabled = disabled || totalPages === null;

  const goToPage = (targetPage: number) => {
    if (
      isDisabled ||
      totalPages === null ||
      !Number.isInteger(targetPage) ||
      targetPage < 1 ||
      targetPage > totalPages ||
      targetPage === page
    ) {
      return;
    }

    onPageChange(targetPage);
  };

  return (
    <div className="flex flex-col gap-4 border-t p-4 md:flex-row md:items-center md:justify-between">
      <div className="text-sm text-muted-foreground">
        Halaman{" "}
        <span className="font-semibold text-foreground">{meta.page}</span>
        {" dari "}
        <span className="font-semibold text-foreground">
          {totalPages ?? "—"}
        </span>
        {" • Total "}
        <span className="font-semibold text-foreground">{meta.total}</span>
        {" Data"}
      </div>

      <nav
        aria-label={label}
        className="flex flex-wrap items-center justify-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page <= 1 || !meta.hasPrevious || isDisabled}
          onClick={() => goToPage(Math.min(page - 1, totalPages ?? 1))}
          className="h-9 min-w-20 rounded-lg">
          Previous
        </Button>

        {pageNumbers.map((item, index) => {
          if (typeof item !== "number") {
            return (
              <span
                key={`ellipsis-${index}`}
                aria-hidden="true"
                className="flex h-9 w-8 items-center justify-center text-sm text-muted-foreground">
                ...
              </span>
            );
          }

          const isActive = item === page;

          return (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={isActive ? "default" : "outline"}
              aria-label={`Page ${item}`}
              aria-current={isActive ? "page" : undefined}
              disabled={isDisabled}
              onClick={() => goToPage(item)}
              className={`h-9 min-w-9 rounded-lg px-2.5 ${
                isActive
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "hover:border-primary/40 hover:text-primary"
              }`}>
              {item}
            </Button>
          );
        })}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={
            totalPages === null ||
            page >= totalPages ||
            !meta.hasNext ||
            isDisabled
          }
          onClick={() => goToPage(page + 1)}
          className="h-9 min-w-16 rounded-lg">
          Next
        </Button>
      </nav>
    </div>
  );
}
