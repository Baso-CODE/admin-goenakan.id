export type CrmActivityType = "ONLINE" | "OFFLINE";

export type CrmChannelGroupType =
  | "ADS"
  | "SOCIAL_MEDIA"
  | "SEO"
  | "REFERRAL"
  | "DIRECT"
  | "OFFLINE"
  | "NO_SOURCE";

export type CrmTemperatureType = "HOT" | "WARM" | "COLD";

export interface CrmLeadCycleItem {
  id: string;
  leadId: string;
  activity?: CrmActivityType | null;
  channelGroup: CrmChannelGroupType;
  platform?: string | null;
  sourceBadgeLabel?: string | null;
  sourceBadgeColor?: string | null;
  isAutoAttributed: boolean;
  utmCampaign?: string | null;
  ctwaClid?: string | null;
  ctwaSourceId?: string | null;
  sourceNotes?: string | null;
  websitePagePath?: string | null;
  temperature?: CrmTemperatureType | null;
  temperatureLocked: boolean;
  lostReason?: string | null;
  lostReasonNote?: string | null;
  productCategoryIds?: string[] | null;
  openedAt: string;
  lastCustomerMessageAt?: string | null;
  lastActivityAt: string;
  closedAt?: string | null;
  finalStatus: string;
  isClosed: boolean;
  whatsappClick?: { code: string; pagePath: string } | null;
  sourceCode?: { code: string; label: string } | null;
}

export interface CrmMarketingOptionsResponse {
  lostReasons: Array<{ key: string; label: string }>;
  manualSources: Array<{
    channelGroup: Exclude<CrmChannelGroupType, "ADS" | "DIRECT" | "NO_SOURCE">;
    activity: CrmActivityType;
    label: string;
    platforms: string[];
  }>;
  marketingPlatforms: string[];
  productCategories: Array<{ id: string; name: string; slug: string }>;
}
