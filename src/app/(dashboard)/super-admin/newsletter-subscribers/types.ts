export type SubscriberStatus =
  | "PENDING"
  | "SUBSCRIBED"
  | "UNSUBSCRIBED"
  | "BOUNCED";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  locale: string;
  status: SubscriberStatus;
  source: string;

  consentAt: string;
  consentVersion: string;

  subscribedAt: string | null;
  unsubscribedAt: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface NewsletterStats {
  total: number;
  subscribed: number;
  pending: number;
  unsubscribed: number;
  bounced: number;
  activeRate: number;
}

export interface NewsletterPagination {
  page: number;
  perPage: number;
  total: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface NewsletterResponse {
  data: NewsletterSubscriber[];
  meta: NewsletterPagination;
  stats: NewsletterStats;
}

export const SUBSCRIBER_STATUS_LABELS: Record<SubscriberStatus, string> = {
  PENDING: "Pending",
  SUBSCRIBED: "Subscribed",
  UNSUBSCRIBED: "Unsubscribed",
  BOUNCED: "Bounced",
};

export const SUBSCRIBER_STATUS_STYLES: Record<SubscriberStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",

  SUBSCRIBED: "border-emerald-200 bg-emerald-50 text-emerald-700",

  UNSUBSCRIBED: "border-slate-200 bg-slate-100 text-slate-600",

  BOUNCED: "border-red-200 bg-red-50 text-red-700",
};

export function formatNewsletterDate(value?: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}
