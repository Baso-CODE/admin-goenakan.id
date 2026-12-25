export interface OrderProduct {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customization: string;
  remarks: string;
  billedQuantity?: number;
  remainingQuantity?: number;
  billedAmount?: number;
  remainingBilledAmount?: number;
}

export interface OrderVendor {
  id: string;
  companyName: string;
  picName: string;
  picPhone: string;
  role: string;
}

export interface OrderInvoice {
  id: number;
  invoiceNumber: string | null;
  createdAt: string;
  dueDate: string | null;
  totalAmount: number;
  status: "DRAFT" | "UNPAID" | "PAID" | "OVERDUE" | "CANCELLED";
  category: "DP" | "FULL_PAYMENT" | "INSTALLMENT" | "REMAINING_BALANCE";
  billingMode?: "STANDARD" | "PARTIAL_QUANTITY";
}
export interface OrderDetail {
  id: string;
  orderNumber: string;
  poNumber: string;
  status: "PENDING" | "PROCESSING" | "SHIPPED" | "COMPLETED" | "CANCELLED";
  dateOrder: string;
  salesCategory: "SALES" | "SAMPLE";
  isTest?: boolean;
  shippingAddress: string;
  totalAmount: number;
  currencyCode: string;
  createdAt: string;
  purchaseChannelName: string;
  clientInfo: {
    name: string;
    phone: string;
    email: string;
    type: string;
    picName: string;
    picPhone: string;
  };
  sales: {
    name: string;
    phone: string;
  };
  products: OrderProduct[];
  vendors: OrderVendor[];
  invoices: OrderInvoice[];
  sampleFollowUps: SampleFollowUp[];

  clientPurchaseOrder?: {
    id: string;
    poNumber: string | null;
    fileUrl: string | null;
    fileName: string | null;
    fileType: string | null;
  } | null;
}

export interface NoteCategory {
  id: string;
  name: string;
  templates: { id: string; title: string; content: string }[];
}

export interface InvoiceNote {
  categoryId: string;
  contents: string[];
}

export interface SplitItem {
  orderProductId: string;
  quantity: number;
  maxQty: number;
  price: number;
}
export type SampleFollowUp = {
  id: string;
  name: string;
  date: string;
  isDone: boolean;
  createdAt: string;
};

export type PIC = { id: string; name: string; position?: string };
export type PurchaseChannel = { id: string; name: string };
export type Currency = { code: string; symbol: string; name: string };
export type QuotationRef = {
  id: string;
  quotationNumber: string;
  totalAmount: number;
};
export type SampleOrderRef = {
  id: string;
  orderNumber: string;
  dateOrder: string;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  address: string;
  custCode?: string;
  type?: "B2B" | "B2C";
  pics?: PIC[];
  purchaseChannelId?: string;
};

export type Sales = { id: string; name: string; phone: string };
export type Vendor = {
  id: string;
  companyName: string;
  vendorType: "PRODUCT" | "SERVICE";
};

export type AttributeValueOption = {
  valueId: string;
  value: string;
  priceModifier: number;
  productAttributeValueId: string;
};

export type AvailableAttribute = {
  attributeId: string;
  attributeName: string;
  attributeType: string;
  isCustom: boolean;
  values: AttributeValueOption[];
};

export type PriceTier = {
  id: string;
  minQuantity: number;
  maxQuantity?: number | null;
  price: number;
  freightMode?: string | null;
};

export type ProductVariant = {
  id: string;
  sku: string;
  variantName: string;
  price: number;
  stock: number;
  combinationIds: string[];
  attributesDescription: string;
  priceTiers?: PriceTier[];
};

export type Product = {
  isPotential?: boolean;
  id: string;
  sku: string;
  uom: string;
  name: string;
  basePrice: number;
  isCustom: boolean;
  stock: number;
  category?: { id: string; name: string } | null;
  availableAttributes: AvailableAttribute[];
  productVariants: ProductVariant[];
  priceTiers: PriceTier[];
};
