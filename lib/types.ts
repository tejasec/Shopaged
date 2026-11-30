export type StoreKind = "grocery" | "bakery" | "pharmacy" | "boutique";

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  batchCode: string;
  stock: number;
  unitCost: number;
  price: number;
  /** Calendar date, YYYY-MM-DD. */
  expiryDate: string;
  unitsSold30d: number;
  daysSinceLastSale: number;
  leadTimeDays: number;
}

export interface Store {
  id: string;
  name: string;
  kind: StoreKind;
  area: string;
  address: string;
  hours: string;
  tagline: string;
  items: InventoryItem[];
}

export type TriageStatus =
  "expired" | "expiring" | "low-stock" | "dead-stock" | "overstock" | "healthy";

export interface TriageFlags {
  expired: boolean;
  expiring: boolean;
  expiringCritical: boolean;
  lowStock: boolean;
  deadStock: boolean;
  overstock: boolean;
}

export interface TriageAssessment {
  item: InventoryItem;
  daysToExpiry: number;
  dailyVelocity: number;
  coverDays: number;
  reorderQty: number;
  flags: TriageFlags;
  status: TriageStatus;
  statusLabel: string;
  severity: number;
  actionLabel: string;
  actionDetail: string;
  suggestedDiscount: number;
  retailValue: number;
  valueAtRisk: number;
}

export interface StoreCounts {
  expired: number;
  expiring: number;
  deadStock: number;
  lowStock: number;
  overstock: number;
  healthy: number;
}

export interface TriageRulesConfig {
  criticalExpiryDays: number;
  expiringDays: number;
  deadStockDays: number;
  overstockCoverDays: number;
  reorderHorizonDays: number;
}

export interface StoreAssessment {
  store: Store;
  items: TriageAssessment[];
  counts: StoreCounts;
  valueAtRisk: number;
  expiringValue: number;
  deadCapital: number;
  expiredValue: number;
  restockUnits: number;
  healthScore: number;
  recoverableCash: number;
  brief: string[];
}

export type PromoTone = "friendly" | "urgent" | "premium" | "hinglish";
export type PromoChannel = "whatsapp" | "poster";
export type TriageTab = "all" | "expired" | "expiring" | "dead" | "low" | "overstock";
export type SortKey = "priority" | "value" | "expiry" | "name";

export interface PromoLine {
  name: string;
  unit: string;
  unitCost: number;
  price: number;
  offerPrice: number;
  discount: number;
  belowCost: boolean;
  expiryLabel: string;
  stock: number;
}

export interface PromoContent {
  headline: string;
  subhead: string;
  lines: PromoLine[];
  comboHint: string | null;
  belowCostCount: number;
  footer: string;
  whatsappText: string;
  posterText: string;
  charCount: number;
  itemCount: number;
}
