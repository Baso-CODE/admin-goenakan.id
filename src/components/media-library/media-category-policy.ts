import { IMPORT_SOURCES } from "./import-ui-policy";

// The standard library does not run the heavy scanner. The other choices opt in.
export const MEDIA_CATEGORIES = [
  { value: "standard", label: "All media (standard)" },
  { value: "all", label: "All media with source labels" },
  { value: "referenced", label: "Detected public references (all modules)" },
  ...IMPORT_SOURCES.filter(source => source.value !== "all"),
  { value: "unclassified", label: "No supported public match" },
] as const;
export type MediaCategory = typeof MEDIA_CATEGORIES[number]["value"];
export function isMediaCategory(value: string): value is MediaCategory {
  return MEDIA_CATEGORIES.some(category => category.value === value);
}
export function groupLabels(groups: readonly string[] | undefined): string[] | undefined {
  if (!groups) return undefined;
  const labels = IMPORT_SOURCES.filter(source => source.value !== "all" && groups.includes(source.value)).map(source => source.label);
  return labels.length ? labels : ["No supported public match"];
}
export function mediaListPath(params: URLSearchParams, category: MediaCategory, allowClassified: boolean) {
  const query = new URLSearchParams(params);
  if (!allowClassified || category === "standard") return `/admin/media-library?${query}`;
  query.set("category", category);
  return `/admin/media-library/classified?${query}`;
}
