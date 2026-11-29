export interface WhatsappClickAttribution {
  id: string;
  code: string;
  pagePath: string;
  ctaName: string;
  attribution?: any;
  createdAt: string;
}

export interface ParsedAttribution {
  code: string;
  platform: string;
  badgeClass: string;
  source: string;
  medium: string;
  campaign: string;
  content: string;
  term: string;
  pagePath: string;
  ctaName: string;
  landingPage: string;
  referrer: string;
  gaClientId: string | null;
  gaSessionId: string | null;
  createdAt: string;
}

export function parseWhatsappClickAttribution(
  click?: WhatsappClickAttribution | null
): ParsedAttribution | null {
  if (!click) return null;

  const rawAttr = click.attribution || {};
  const last = rawAttr.last || rawAttr.first || {};
  const params = last.params || {};

  const source = params.utm_source || "";
  const medium = params.utm_medium || "";
  const campaign = params.utm_campaign || "";
  const content = params.utm_content || "";
  const term = params.utm_term || "";
  const gclid = params.gclid || "";
  const fbclid = params.fbclid || "";
  const ttclid = params.ttclid || "";
  const referrer = last.referrer || "";

  let platform = "Direct";
  let badgeClass = "bg-sky-50 text-sky-700 border-sky-200";

  const srcLower = source.toLowerCase();
  const medLower = medium.toLowerCase();
  const refLower = referrer.toLowerCase();
  const isPaidMedium = ["cpc", "ppc", "paid", "ads", "paid_social", "cpm"].includes(medLower);

  if (gclid || params.gbraid || params.wbraid || (isPaidMedium && srcLower.includes("google"))) {
    platform = "Google Ads";
    badgeClass = "bg-amber-50 text-amber-700 border-amber-200";
  } else if (ttclid || (isPaidMedium && srcLower.includes("tiktok"))) {
    platform = "TikTok Ads";
    badgeClass = "bg-purple-50 text-purple-700 border-purple-200";
  } else if (isPaidMedium && (srcLower.includes("meta") || srcLower.includes("fb") || srcLower.includes("ig"))) {
    platform = "Meta Ads";
    badgeClass = "bg-blue-50 text-blue-700 border-blue-200";
  } else if (fbclid) {
    platform = srcLower.includes("ig") || srcLower.includes("instagram") ? "Instagram" : "Facebook";
    badgeClass = srcLower.includes("ig") || srcLower.includes("instagram")
      ? "bg-pink-50 text-pink-700 border-pink-200"
      : "bg-blue-50 text-blue-700 border-blue-200";
  } else if (srcLower.includes("instagram") || refLower.includes("instagram.com")) {
    platform = "Instagram";
    badgeClass = "bg-pink-50 text-pink-700 border-pink-200";
  } else if (srcLower.includes("facebook") || srcLower.includes("fb") || refLower.includes("facebook.com")) {
    platform = "Facebook";
    badgeClass = "bg-blue-50 text-blue-700 border-blue-200";
  } else if (srcLower.includes("tiktok") || refLower.includes("tiktok.com")) {
    platform = "TikTok";
    badgeClass = "bg-purple-50 text-purple-700 border-purple-200";
  } else if (srcLower.includes("linkedin") || refLower.includes("linkedin.com")) {
    platform = "LinkedIn";
    badgeClass = "bg-sky-50 text-sky-800 border-sky-200";
  } else if (srcLower.includes("google") || refLower.includes("google.")) {
    platform = "Google Search";
    badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (refLower) {
    platform = "Other Sites";
    badgeClass = "bg-teal-50 text-teal-700 border-teal-200";
  } else if (source) {
    platform = source;
  }

  return {
    code: click.code,
    platform,
    badgeClass,
    source,
    medium,
    campaign,
    content,
    term,
    pagePath: click.pagePath,
    ctaName: click.ctaName,
    landingPage: last.landing_page || click.pagePath,
    referrer,
    gaClientId: rawAttr.ga_client_id || null,
    gaSessionId: rawAttr.ga_session_id || null,
    createdAt: click.createdAt,
  };
}

export type CrmAttributionMatchType =
  | "CTWA"
  | "PARAM_EXISTS"
  | "PARAM_MATCH"
  | "REFERRER_HOST";

export interface CrmAttributionRuleItem {
  id: string;
  name: string;
  badgeLabel: string;
  badgeColor: string;
  matchType: CrmAttributionMatchType;
  matchParam?: string | null;
  matchValue?: string | null;
  secondaryParam?: string | null;
  secondaryValue?: string | null;
  activity: "ONLINE" | "OFFLINE";
  channelGroup:
    | "ADS"
    | "SOCIAL_MEDIA"
    | "SEO"
    | "REFERRAL"
    | "DIRECT"
    | "OFFLINE"
    | "NO_SOURCE";
  platform: string;
  priority: number;
  isActive: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export const CANONICAL_ATTRIBUTION_TARGETS: Array<{
  channelGroup: CrmAttributionRuleItem["channelGroup"];
  activity: CrmAttributionRuleItem["activity"];
  label: string;
  platforms: string[];
}> = [
  {
    channelGroup: "ADS",
    activity: "ONLINE",
    label: "Ads (Paid Marketing)",
    platforms: ["Google Ads", "Meta Ads", "TikTok Ads"],
  },
  {
    channelGroup: "SOCIAL_MEDIA",
    activity: "ONLINE",
    label: "Social Media (Organic)",
    platforms: ["Instagram", "Facebook", "TikTok", "LinkedIn"],
  },
  {
    channelGroup: "SEO",
    activity: "ONLINE",
    label: "SEO / Organic Search",
    platforms: ["Google Search", "Google Business Profile"],
  },
  {
    channelGroup: "REFERRAL",
    activity: "ONLINE",
    label: "Referral Website",
    platforms: ["Other Sites"],
  },
  {
    channelGroup: "DIRECT",
    activity: "ONLINE",
    label: "Direct Website",
    platforms: ["Direct"],
  },
  {
    channelGroup: "OFFLINE",
    activity: "OFFLINE",
    label: "Offline",
    platforms: ["Referral by Person", "Existing Customer", "Event / Exhibition", "Other"],
  },
];

export interface ResolvedSourceBadge {
  label: string;
  className: string;
  style?: { backgroundColor: string; color: string; borderColor: string };
  clickAttr: ParsedAttribution | null;
}

export function resolveLeadSourceBadge(lead: {
  sourceBadgeLabel?: string | null;
  sourceBadgeColor?: string | null;
  platform?: string | null;
  whatsappClick?: WhatsappClickAttribution | null;
}): ResolvedSourceBadge | null {
  const clickAttr = lead.whatsappClick ? parseWhatsappClickAttribution(lead.whatsappClick) : null;
  const label = (lead.sourceBadgeLabel || clickAttr?.platform || lead.platform || "").trim();
  if (!label) return null;

  const hex = lead.sourceBadgeColor?.trim();
  if (hex && /^#[0-9a-fA-F]{3,8}$/.test(hex)) {
    return {
      label,
      className: "",
      style: {
        backgroundColor: `${hex}18`,
        color: hex,
        borderColor: `${hex}40`,
      },
      clickAttr,
    };
  }

  return {
    label,
    className: clickAttr?.badgeClass || "bg-indigo-50 text-indigo-700 border-indigo-200",
    clickAttr,
  };
}
