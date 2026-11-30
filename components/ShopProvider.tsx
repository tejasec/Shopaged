"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { itemsToCsv } from "@/lib/csv";
import { copyToClipboard, downloadTextFile } from "@/lib/download";
import { getDictionary, type UiDictionary, type UiLanguage } from "@/lib/i18n";
import { downloadPosterPng } from "@/lib/poster-canvas";
import { buildPromo, buildSupplierRestockMessage, getPromoEligible } from "@/lib/promo";
import { assessStore, TRIAGE_RULES } from "@/lib/triage";
import type {
  InventoryItem,
  PromoChannel,
  PromoContent,
  PromoTone,
  SortKey,
  Store,
  StoreAssessment,
  TriageAssessment,
  TriageRulesConfig,
  TriageTab,
} from "@/lib/types";

export type WorkspaceMode = "demo" | "myshop";

function createDefaultMyShop(): Store {
  return {
    id: "myshop",
    name: "My Neighborhood Shop",
    kind: "grocery",
    area: "Local Market",
    address: "18 Main Market Road",
    hours: "9:00 am – 9:00 pm",
    tagline: "Daily stock, triaged locally.",
    items: [],
  };
}

export interface ShopContextValue {
  today: string;
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  uiLang: UiLanguage;
  setUiLang: (lang: UiLanguage) => void;
  t: UiDictionary;
  theme: "light" | "dark";
  toggleTheme: () => void;
  demoStores: Store[];
  storeId: string;
  store: Store;
  assessment: StoreAssessment;
  urgentCount: number;
  tab: TriageTab;
  setTab: (tab: TriageTab) => void;
  query: string;
  setQuery: (query: string) => void;
  sort: SortKey;
  setSort: (sort: SortKey) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  selected: TriageAssessment | null;
  selectedEligible: boolean;
  tone: PromoTone;
  setTone: (tone: PromoTone) => void;
  channel: PromoChannel;
  setChannel: (channel: PromoChannel) => void;
  discount: number;
  setDiscount: (discount: number) => void;
  floorAtCost: boolean;
  toggleFloorAtCost: () => void;
  customText: string | null;
  setCustomText: (next: string | null) => void;
  aiText: string | null;
  setAiText: (next: string | null) => void;
  aiState: "idle" | "loading";
  promo: PromoContent;
  restockOrder: { text: string; skuCount: number; totalUnits: number };
  rules: TriageRulesConfig;
  importOpen: boolean;
  setImportOpen: (open: boolean) => void;
  toast: string;
  announce: (message: string) => void;
  handleStoreChange: (nextId: string) => void;
  handleCopy: () => Promise<void>;
  handleCopyRestock: () => Promise<void>;
  handleExport: () => void;
  handlePolish: () => Promise<void>;
  handleDownloadPng: () => void;
  handleApplyImport: (items: InventoryItem[]) => void;
  handleAddQuickItem: (item: InventoryItem) => void;
  handleAdjustStock: (id: string, delta: number) => void;
  handleDeleteItem: (id: string) => void;
  handleResetDemo: () => void;
  handleUpdateMyShop: (patch: Partial<Omit<Store, "id" | "items">>) => void;
  handleClearMyShop: () => void;
  handleSeedMyShopFromDemo: () => void;
  handleRulesChange: (next: TriageRulesConfig) => void;
  handleResetRules: () => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function useShopContext(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error("useShopContext must be used inside ShopProvider.");
  }
  return ctx;
}

export function useOptionalShopContext(): ShopContextValue | null {
  return useContext(ShopContext);
}

interface ShopProviderProps {
  initialStores: Store[];
  today: string;
  children: ReactNode;
}

export function ShopProvider({ initialStores, today, children }: ShopProviderProps) {
  const [demoStores, setDemoStores] = useState<Store[]>(initialStores);
  const [storeId, setStoreId] = useState(initialStores[0].id);
  const [myShop, setMyShop] = useState<Store>(createDefaultMyShop);
  const [mode, setModeState] = useState<WorkspaceMode>("demo");
  const [uiLang, setUiLangState] = useState<UiLanguage>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [rules, setRules] = useState<TriageRulesConfig>(TRIAGE_RULES);

  const [tab, setTab] = useState<TriageTab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tone, setTone] = useState<PromoTone>("friendly");
  const [channel, setChannel] = useState<PromoChannel>("whatsapp");
  const [discount, setDiscount] = useState(20);
  const [floorAtCost, setFloorAtCost] = useState(false);
  const [customText, setCustomText] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading">("idle");
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem("shopaged-mode");
      if (savedMode === "demo" || savedMode === "myshop") {
        setModeState(savedMode);
      }
      const savedLang = window.localStorage.getItem("shopaged-lang");
      if (savedLang === "en" || savedLang === "hi" || savedLang === "mr") {
        setUiLangState(savedLang);
      }
      const savedMyShop = window.localStorage.getItem("shopaged-my-shop");
      if (savedMyShop) {
        const parsed = JSON.parse(savedMyShop) as Partial<Store>;
        if (parsed && typeof parsed.name === "string" && Array.isArray(parsed.items)) {
          setMyShop({ ...createDefaultMyShop(), ...parsed, id: "myshop" });
        }
      }
      const savedRules = window.localStorage.getItem("shopaged-rules");
      if (savedRules) {
        const parsed = JSON.parse(savedRules) as Partial<TriageRulesConfig>;
        if (
          typeof parsed.expiringDays === "number" &&
          typeof parsed.criticalExpiryDays === "number" &&
          typeof parsed.deadStockDays === "number" &&
          typeof parsed.overstockCoverDays === "number"
        ) {
          setRules({ ...TRIAGE_RULES, ...parsed });
        }
      }
      const savedTheme = window.localStorage.getItem("shopaged-theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        return;
      }
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        setTheme("dark");
      }
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("shopaged-theme", theme);
    } catch {
      // Ignore storage access errors.
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = uiLang;
    try {
      window.localStorage.setItem("shopaged-lang", uiLang);
    } catch {
      // Ignore storage access errors.
    }
  }, [uiLang]);

  useEffect(() => {
    try {
      window.localStorage.setItem("shopaged-mode", mode);
    } catch {
      // Ignore storage access errors.
    }
  }, [mode]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4_000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const persistMyShop = useCallback((next: Store) => {
    setMyShop(next);
    try {
      window.localStorage.setItem("shopaged-my-shop", JSON.stringify(next));
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const updateActiveItems = useCallback(
    (updater: (items: InventoryItem[]) => InventoryItem[]) => {
      if (mode === "myshop") {
        setMyShop((prev) => {
          const next = { ...prev, items: updater(prev.items) };
          try {
            window.localStorage.setItem("shopaged-my-shop", JSON.stringify(next));
          } catch {
            // Ignore storage access errors.
          }
          return next;
        });
        return;
      }
      setDemoStores((prev) =>
        prev.map((entry) =>
          entry.id === storeId ? { ...entry, items: updater(entry.items) } : entry,
        ),
      );
    },
    [mode, storeId],
  );

  const demoStore = demoStores.find((entry) => entry.id === storeId) ?? demoStores[0];
  const store = mode === "myshop" ? myShop : demoStore;
  const assessment = useMemo(() => assessStore(store, today, rules), [store, today, rules]);
  const urgentCount =
    assessment.counts.expired +
    assessment.counts.expiring +
    assessment.counts.deadStock +
    assessment.counts.lowStock;

  const selected = selectedId
    ? (assessment.items.find((entry) => entry.item.id === selectedId) ?? null)
    : null;
  const selectedEligible = selected
    ? getPromoEligible(assessment.items).some((entry) => entry.item.id === selected.item.id)
    : false;

  const promo = useMemo(
    () =>
      buildPromo({
        store,
        assessments: assessment.items,
        tone,
        discount,
        selectedId,
        floorAtCost,
      }),
    [store, assessment.items, tone, discount, selectedId, floorAtCost],
  );

  const restockOrder = useMemo(
    () => buildSupplierRestockMessage(store, assessment.items),
    [store, assessment.items],
  );

  const displayText = customText ?? aiText ?? promo.whatsappText;
  const t = useMemo(() => getDictionary(uiLang), [uiLang]);

  useEffect(() => {
    setAiText(null);
    setCustomText(null);
  }, [tone, discount, selectedId, storeId, mode, floorAtCost]);

  const announce = useCallback((message: string) => {
    setToast(message);
  }, []);

  const setMode = useCallback(
    (nextMode: WorkspaceMode) => {
      setModeState(nextMode);
      setTab("all");
      setQuery("");
      setSelectedId(null);
      setAiText(null);
      setCustomText(null);
      announce(
        nextMode === "myshop" ? "Switched to My Shop workspace." : "Switched to Demo mode.",
      );
    },
    [announce],
  );

  const setUiLang = useCallback((nextLang: UiLanguage) => {
    setUiLangState(nextLang);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleStoreChange = useCallback((nextId: string) => {
    setStoreId(nextId);
    setTab("all");
    setQuery("");
    setSelectedId(null);
    setAiText(null);
    setCustomText(null);
  }, []);

  const handleCopy = useCallback(async () => {
    const text = channel === "poster" ? promo.posterText : displayText;
    const copied = await copyToClipboard(text);
    announce(
      copied
        ? channel === "poster"
          ? "Poster text copied. Paste it anywhere."
          : "Message copied — paste it into WhatsApp."
        : "Copy failed. Select the preview text and copy it manually.",
    );
  }, [channel, promo.posterText, displayText, announce]);

  const handleCopyRestock = useCallback(async () => {
    if (!restockOrder.text) return;
    const copied = await copyToClipboard(restockOrder.text);
    announce(
      copied
        ? "Supplier restock order copied — paste it into WhatsApp."
        : "Copy failed. Use Order via WhatsApp instead.",
    );
  }, [restockOrder.text, announce]);

  const handleExport = useCallback(() => {
    downloadTextFile(
      `shopaged-${store.id}-${today}.csv`,
      itemsToCsv(assessment.items),
      "text/csv;charset=utf-8",
    );
    announce("Triage CSV exported.");
  }, [store.id, today, assessment.items, announce]);

  const handlePolish = useCallback(async () => {
    if (promo.lines.length === 0) return;
    setAiState("loading");
    try {
      const response = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: store.name,
          area: store.area,
          address: store.address,
          hours: store.hours,
          tone,
          channel: "whatsapp",
          lines: promo.lines.map((line) => ({
            name: line.name,
            offerPrice: line.offerPrice,
            price: line.price,
            discount: line.discount,
            expiryLabel: line.expiryLabel,
          })),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        text?: unknown;
        error?: unknown;
      };
      if (!response.ok || typeof payload.text !== "string") {
        announce(
          typeof payload.error === "string"
            ? payload.error
            : "AI polish unavailable — template kept.",
        );
        return;
      }
      setCustomText(null);
      setAiText(payload.text);
      announce("AI polish applied. Review the copy before sending.");
    } catch {
      announce("AI polish unavailable — template kept.");
    } finally {
      setAiState("idle");
    }
  }, [promo.lines, store.name, store.area, store.address, store.hours, tone, announce]);

  const handleDownloadPng = useCallback(() => {
    const saved = downloadPosterPng(store, promo);
    announce(
      saved
        ? "Poster PNG downloaded — ready for WhatsApp Status."
        : "Could not render PNG poster in this browser.",
    );
  }, [store, promo, announce]);

  const handleApplyImport = useCallback(
    (items: InventoryItem[]) => {
      updateActiveItems(() => items);
      setSelectedId(null);
      setTab("all");
      setQuery("");
      setAiText(null);
      setCustomText(null);
      announce(`${items.length} products imported. Triage refreshed.`);
    },
    [updateActiveItems, announce],
  );

  const handleAddQuickItem = useCallback(
    (item: InventoryItem) => {
      updateActiveItems((prev) => [item, ...prev]);
      setSelectedId(item.id);
      setTab("all");
      setQuery("");
      setAiText(null);
      setCustomText(null);
      announce(`Added ${item.name}. Triage refreshed.`);
    },
    [updateActiveItems, announce],
  );

  const handleAdjustStock = useCallback(
    (id: string, delta: number) => {
      const target = store.items.find((entry) => entry.id === id);
      if (!target) return;
      const nextStock = Math.max(0, target.stock + delta);
      if (nextStock === target.stock) return;
      updateActiveItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                stock: nextStock,
                unitsSold30d:
                  delta < 0 ? item.unitsSold30d + Math.abs(delta) : item.unitsSold30d,
                daysSinceLastSale: delta < 0 ? 0 : item.daysSinceLastSale,
              }
            : item,
        ),
      );
      setAiText(null);
      setCustomText(null);
      announce(
        delta < 0
          ? `Sold 1 ${target.name} (${nextStock} ${target.unit} left).`
          : `Restocked +${delta} ${target.name} (${nextStock} ${target.unit} left).`,
      );
    },
    [store.items, updateActiveItems, announce],
  );

  const handleDeleteItem = useCallback(
    (id: string) => {
      const target = store.items.find((entry) => entry.id === id);
      if (!target) return;
      updateActiveItems((prev) => prev.filter((item) => item.id !== id));
      if (selectedId === id) setSelectedId(null);
      setAiText(null);
      setCustomText(null);
      announce(`Removed ${target.name} from triage.`);
    },
    [store.items, updateActiveItems, selectedId, announce],
  );

  const handleResetDemo = useCallback(() => {
    const original = initialStores.find((entry) => entry.id === demoStore.id);
    if (!original) return;
    setDemoStores((prev) =>
      prev.map((entry) => (entry.id === demoStore.id ? original : entry)),
    );
    setSelectedId(null);
    setTab("all");
    setQuery("");
    setAiText(null);
    setCustomText(null);
    announce("Sample shop restored.");
  }, [initialStores, demoStore.id, announce]);

  const handleUpdateMyShop = useCallback(
    (patch: Partial<Omit<Store, "id" | "items">>) => {
      persistMyShop({ ...myShop, ...patch, id: "myshop" });
      announce("Shop profile saved.");
    },
    [myShop, persistMyShop, announce],
  );

  const handleClearMyShop = useCallback(() => {
    persistMyShop({ ...myShop, items: [] });
    setSelectedId(null);
    setAiText(null);
    setCustomText(null);
    announce("My Shop stock cleared.");
  }, [myShop, persistMyShop, announce]);

  const handleSeedMyShopFromDemo = useCallback(() => {
    const sample = demoStore.items.map((item) => ({ ...item, id: `my-${item.id}` }));
    persistMyShop({ ...myShop, items: sample });
    setSelectedId(null);
    announce(`Loaded ${sample.length} sample products into My Shop.`);
  }, [demoStore.items, myShop, persistMyShop, announce]);

  const handleRulesChange = useCallback((next: TriageRulesConfig) => {
    setRules(next);
    try {
      window.localStorage.setItem("shopaged-rules", JSON.stringify(next));
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const handleResetRules = useCallback(() => {
    handleRulesChange(TRIAGE_RULES);
    announce("Triage rules restored to defaults.");
  }, [handleRulesChange, announce]);

  const value: ShopContextValue = {
    today,
    mode,
    setMode,
    uiLang,
    setUiLang,
    t,
    theme,
    toggleTheme,
    demoStores,
    storeId,
    store,
    assessment,
    urgentCount,
    tab,
    setTab,
    query,
    setQuery,
    sort,
    setSort,
    selectedId,
    setSelectedId,
    selected,
    selectedEligible,
    tone,
    setTone,
    channel,
    setChannel,
    discount,
    setDiscount,
    floorAtCost,
    toggleFloorAtCost: () => setFloorAtCost((prev) => !prev),
    customText,
    setCustomText,
    aiText,
    setAiText,
    aiState,
    promo,
    restockOrder,
    rules,
    importOpen,
    setImportOpen,
    toast,
    announce,
    handleStoreChange,
    handleCopy,
    handleCopyRestock,
    handleExport,
    handlePolish,
    handleDownloadPng,
    handleApplyImport,
    handleAddQuickItem,
    handleAdjustStock,
    handleDeleteItem,
    handleResetDemo,
    handleUpdateMyShop,
    handleClearMyShop,
    handleSeedMyShopFromDemo,
    handleRulesChange,
    handleResetRules,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}
