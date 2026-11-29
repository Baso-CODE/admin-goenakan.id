export interface MarketingFilterState {
  range: string;
  startDate: string;
  endDate: string;
  compare: boolean;
  activity: string;
  channelGroup: string;
  platform: string;
  campaign: string;
  temperature: string;
  country: string;
}

export interface MarketingFunnelStep {
  key: string;
  label: string;
  count: number;
  pctOfLeads: number;
  pctOfPrevStep: number;
}

export interface MarketingTemperatureRow {
  temperature: string;
  label: string;
  leads: number;
  quotation: number;
  pctQuotation: number;
  sample: number;
  pctSample: number;
  salesOrder: number;
  pctSalesOrder: number;
  paid: number;
  pctPaid: number;
  revenue: number;
  avgDaysToPaid: number | null;
}

export interface MarketingPlatformRow {
  channelGroup: string;
  platform: string | null;
  rowLabel: string;
  leads: number;
  hot: number;
  warm: number;
  cold: number;
  sample: number;
  paidSales: number;
  revenue: number;
  spend: number;
  costPerLead: number | null;
  roas: number | null;
  roi: number | null;
}

export interface MarketingAnalyticsResponse {
  period: {
    range: string;
    start: string;
    end: string;
    prevStart: string;
    prevEnd: string;
  };
  overview: {
    leads: number;
    temperatures: {
      hot: number;
      warm: number;
      cold: number;
      notSet: number;
    };
    paidSales: number;
    revenuePaid: number;
    marketingSpend: number;
    roas: number | null;
    roi: number | null;
    costPerLead: number | null;
  };
  comparison: {
    leadsDeltaPct: number | null;
    paidSalesDeltaPct: number | null;
    revenuePaidDeltaPct: number | null;
    marketingSpendDeltaPct: number | null;
    roasDeltaPct: number | null;
    roiDeltaPct: number | null;
    costPerLeadDeltaPct: number | null;
  } | null;
  leadJourney: {
    steps: MarketingFunnelStep[];
    byTemperature: MarketingTemperatureRow[];
  };
  breakdowns: {
    byActivityDonut: {
      ads: number;
      organic: number;
      offline: number;
      noSource: number;
    };
    monthlyChannelLeads: Array<Record<string, any>>;
    monthlyChannelRevenue: Array<Record<string, any>>;
    byCountrySummary: {
      domestic: number;
      international: number;
    };
    byCountry: Array<{ countryCode: string; count: number }>;
    byWebsitePage: Array<{ pagePath: string; leads: number; paidSales: number }>;
  };
  platformPerformance: MarketingPlatformRow[];
  moreDetail: {
    lostReasons: Array<{ key: string; label: string; count: number }>;
    productsAsked: Array<{ name: string; count: number }>;
    newVsRepeatMonthly: Array<{
      month: string;
      newCustomers: number;
      repeatCustomers: number;
    }>;
  };
  filterOptions: {
    campaigns: string[];
    countries: string[];
  };
}

export const INITIAL_MARKETING_FILTERS: MarketingFilterState = {
  range: "this_month",
  startDate: "",
  endDate: "",
  compare: true,
  activity: "ALL",
  channelGroup: "ALL",
  platform: "ALL",
  campaign: "ALL",
  temperature: "ALL",
  country: "ALL",
};

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatInt(val: number): string {
  return new Intl.NumberFormat("id-ID").format(val || 0);
}
