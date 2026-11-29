import { CrmLeadItem } from "../components/LeadCardItem";
import { CrmStatusConfigItem } from "./crmStatus.type";

export interface ErpQuotationChip {
  id: string;
  quotationNumber: string | null;
  status: string;
  totalAmount: number;
  updatedAt: string;
}

export interface ErpOrderChip {
  id: string;
  orderNumber: string | null;
  status: string;
  salesCategory: string;
  totalAmount: number;
  currentProductionStep: number | null;
  productionStatus: string | null;
  paidInvoicesCount: number;
  totalInvoicesCount: number;
  shipmentStatus: string | null;
  trackingNumber: string | null;
  updatedAt: string;
}

export interface LeadErpSummary {
  activeQuotations: ErpQuotationChip[];
  activeOrders: ErpOrderChip[];
  totalOpenValue: number;
}

export interface PipelineLeadItem extends CrmLeadItem {
  erpSummary?: LeadErpSummary | null;
}

export interface PipelineColumn {
  status: CrmStatusConfigItem;
  leads: PipelineLeadItem[];
  count: number;
  totalValue: number;
}

export interface PipelineBoardData {
  statuses: CrmStatusConfigItem[];
  columns: PipelineColumn[];
  summary: {
    totalLeads: number;
    totalPipelineValue: number;
    counts?: {
      all: number;
      me: number;
      unassigned: number;
    };
  };
}
