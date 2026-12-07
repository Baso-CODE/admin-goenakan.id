export type Kind = "campaign" | "template";
export type Locale = "id" | "en";
export interface ContentInput {
  imageMediaAssetId?: string | null; // omitted = preserve; null = remove; UUID = select

  name: string;
  subject: string;
  preheader: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  locale: Locale;
}
export interface ContentRecord extends ContentInput {
  imageUrl?: string | null;
  imageAltText?: string | null;

  id: string;
  version: number;
  status?: string;
  createdAt: string;
  updatedAt: string;
  createdById: string;
  updatedById: string;
}
export interface ContentList {
  data: ContentRecord[];
  meta: { page: number; perPage: number; total: number; hasNext: boolean; hasPrevious: boolean };
}
export const emptyContent: ContentInput = { name: "", subject: "", preheader: "", body: "", ctaLabel: "", ctaUrl: "", locale: "id" };
export const endpointFor = (kind: Kind) => `/admin/newsletter/${kind === "campaign" ? "campaigns" : "templates"}`;
export function contentFrom(record: ContentRecord): ContentInput {
  const { name, subject, preheader, body, ctaLabel, ctaUrl, locale } = record;
  return { name, subject, preheader, body, ctaLabel, ctaUrl, locale };
}
export async function responseData<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(typeof data?.message === "string" ? data.message : "Request failed. Please try again.");
  return data as T;
}
