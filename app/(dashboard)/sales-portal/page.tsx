"use client";

import { Suspense, useCallback, useEffect, useState, useRef, useMemo, type ComponentProps } from "react";
import { getErrorMessage } from "@/lib/error-utils";
import { useSearchParams } from "next/navigation";
import { PosGridSkeleton, PosFullSkeleton } from "@/components/ui/table-skeleton";
import {
  Search,
  Plus,
  Trash2,
  Minus,
  Check,
  X,
  RotateCcw,
  ShoppingCart,
  ShoppingBag,
  ArrowRightLeft,
  Loader2,
  Printer,
  Home,
  Egg,
  Fish,
} from "lucide-react";
import { usePosStore, CartItem, Customer } from "@/lib/pos-store";
import {
  DEFAULT_EGG_TRAY_CAPACITY,
  getEggUnitMultiplier,
  resolveEggTrayCapacityValue,
} from "@/lib/egg-config";
import { formatBdCurrency } from "@/lib/utils";
import { ThermalReceiptModal } from "@/components/pos/thermal-receipt";
import { CustomerModal } from "@/components/pos/customer-modal";
import { ExchangeModal } from "@/components/pos/exchange-modal";
import { useToast } from "@/components/ui/toast";
import { CustomSelect, SelectOption } from "@/components/ui/custom-select";

interface ChickenStockRow {
  id: number;
  flock_code: string;
  shed_name: string;
  breed: string;
  current_birds: number;
  medium_birds?: number;
  adult_birds?: number;
  age_stage?: 1 | 2 | 3;
  age_stage_label?: string;
  age_display?: string;
  age_total_days?: number;
  avg_weight_display?: string;
  avg_weight_g?: number;
  housing_date?: string;
  linked_product?: {
    id: number;
    sell_price: number;
    cost_price: number;
  } | null;
}

interface UnifiedEggStock {
  product_id: number;
  product_name: string;
  total_pieces: number;
  tray_capacity?: number;
  trays: number;
  hali: number;
  sell_price: number;
  cost_price: number;
  last_collection_date: string | null;
}

interface ManualFishRow {
  rowId: string;
  fish_name: string;
  pond_name: string;
  age: string;
  weight: string;
  qty: string;
  unit: string;
  rate: string;
}

interface RowSaleDraft {
  qty: string;
  unit: string;
  rate: string;
}

function createEmptyManualFishRow(): ManualFishRow {
  return {
    rowId: `MF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fish_name: "",
    pond_name: "",
    age: "",
    weight: "",
    qty: "1",
    unit: "Kg",
    rate: "",
  };
}

function getUnitBanglaLabel(unit: string): string {
  const u = (unit || "").toLowerCase();
  if (u === "hali") return "হালি";
  if (u === "dozen") return "ডজন";
  if (u === "tray" || u === "khacha") return "খাঁচা";
  if (u === "mon" || u === "মণ") return "মণ";
  if (u === "kg") return "কেজি";
  if (u === "gram") return "গ্রাম";
  return "পিস";
}

function getCartItemCategory(item: CartItem): "EGGS" | "FISH" | "POULTRY" {
  if (item.stock_source?.source_type === "EGG") return "EGGS";
  if (item.stock_source?.source_type === "FISH" || item.stock_source?.source_type === "FISH_MANUAL") return "FISH";
  if (item.stock_source?.source_type === "CHICKEN") return "POULTRY";
  const cat = (item.category || "").toLowerCase();
  const name = (item.product_name || "").toLowerCase();
  if (cat.includes("egg") || cat.includes("ডিম") || name.includes("ডিম") || name.includes("egg")) return "EGGS";
  if (cat.includes("fish") || cat.includes("মাছ") || name.includes("মাছ") || name.includes("fish")) return "FISH";
  return "POULTRY";
}

function SalesPortalContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isExchangeModalOpen, setIsExchangeModalOpen] = useState(false);

  const {
    cart,
    selectedCustomer,
    discount,
    discountType,
    deliveryCharge,
    returnAdjustment,
    paidAmount,
    paymentMethod,
    paymentAccount,
    transactionId,
    orderNote,
    addItem,
    removeItem,
    updateQty,
    updatePrice,
    updateUnit,
    setCustomer,
    setDiscount,
    setDiscountType,
    setReturnAdjustment,
    setPaidAmount,
    setPaymentMethod,
    setPaymentAccount,
    setTransactionId,
    setOrderNote,
    clearCart,
    getSubTotal,
    getGrandTotal,
    getDueAmount,
  } = usePosStore();

  // Live Stock States (মুরগির হিসাব, একীভূত ডিমের স্টক, এবং মাছের ম্যানুয়াল এডিটেবল টেবিল)
  const [chickenStock, setChickenStock] = useState<ChickenStockRow[]>([]);
  const [unifiedEggStock, setUnifiedEggStock] = useState<UnifiedEggStock | null>(null);
  const [eggDraft, setEggDraft] = useState<RowSaleDraft>({ qty: "1", unit: "Piece", rate: "12" });
  const [manualFishRows, setManualFishRows] = useState<ManualFishRow[]>(() => [createEmptyManualFishRow()]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const submitInFlightRef = useRef(false);
  const submitOrderRef = useRef<() => void>(() => {});

  // Per-row inline action controls state
  const [rowDrafts, setRowDrafts] = useState<Record<string, RowSaleDraft>>({});

  // Modals
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<
    ComponentProps<typeof ThermalReceiptModal>["receiptData"] | null
  >(null);

  // Sync category tab from ?tab=EGGS|POULTRY|FISH|ALL query parameter
  useEffect(() => {
    const tab = (searchParams.get("tab") || "").toUpperCase();
    if (tab === "EGGS" || tab === "POULTRY" || tab === "FISH" || tab === "ALL") {
      let active = true;
      void Promise.resolve().then(() => {
        if (active) setSelectedCategory(tab);
      });
      return () => {
        active = false;
      };
    }
  }, [searchParams]);

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [flocksRes, eggsRes, custsRes] = await Promise.all([
        fetch("/api/egg/flocks", { cache: "no-store" }),
        fetch("/api/egg/collections", { cache: "no-store" }),
        fetch("/api/customers?page=1&limit=100", { cache: "no-store" }),
      ]);

      const [flocksJson, eggsJson, custsJson] = await Promise.all([
        flocksRes.json(),
        eggsRes.json(),
        custsRes.json(),
      ]);

      // 1. Chicken Stock (Stage 2 মাঝারি & Stage 3 বড় মুরগি)
      if (flocksJson.status === "success" && Array.isArray(flocksJson.data)) {
        type RawChickenStockRow = ChickenStockRow & { current_birds_count?: number | string };
        const sellableFlocks: ChickenStockRow[] = (flocksJson.data as RawChickenStockRow[])
          .map((f) => ({
            ...f,
            current_birds: Number(f.current_birds ?? f.current_birds_count ?? 0),
          }))
          .filter((f: ChickenStockRow) => (f.age_stage ? f.age_stage >= 2 : (f.age_total_days ?? 0) >= 45));
        setChickenStock(sellableFlocks);
      }

      // 2. Unified Single-Row Egg Stock (No categories / grades)
      if (eggsJson.status === "success" && eggsJson.data) {
        const unified = eggsJson.data.unified_stock;
        const totalPieces = Number(unified?.total_pieces ?? eggsJson.data.summary?.current_egg_stock_pieces ?? 0);
        const trayCap = resolveEggTrayCapacityValue(unified?.tray_capacity);
        const sellPrice = Number(unified?.sell_price || 12);
        const costPrice = Number(unified?.cost_price ?? 0);
        setUnifiedEggStock({
          product_id: Number(unified?.product_id || 0),
          product_name: unified?.product_name || unified?.name || "ডিম",
          total_pieces: totalPieces,
          tray_capacity: trayCap,
          trays: Number(unified?.trays ?? Math.floor(totalPieces / trayCap)),
          hali: Number(unified?.hali ?? unified?.halis ?? Math.floor(totalPieces / 4)),
          sell_price: sellPrice,
          cost_price: costPrice,
          last_collection_date: unified?.last_collection_date || null,
        });
        setEggDraft((prev) => ({
          ...prev,
          rate: String(Number((sellPrice * getEggUnitMultiplier(prev.unit, trayCap)).toFixed(2))),
        }));
      }

      // 3. Customers
      if (custsJson.status === "success" && Array.isArray(custsJson.data)) {
        type RawCustomerDto = {
          id: number | string;
          customer_id?: string;
          customer_name?: string;
          name?: string;
          mobile?: string;
          address_details?: string;
          address?: string;
          due_amount?: string | number;
          previous_due?: string | number;
          previous_due_amount?: string | number;
        };
        const formattedCusts: Customer[] = (custsJson.data as RawCustomerDto[]).map((c) => ({
          id: Number(c.id),
          customer_id: c.customer_id || `CUST-${c.id}`,
          customer_name: c.customer_name || c.name || "Customer",
          mobile: c.mobile || "",
          address_details: c.address_details || c.address || "",
          previous_due_amount: Number(c.due_amount || c.previous_due || c.previous_due_amount || 0),
        }));
        setCustomers(formattedCusts);
        if (!usePosStore.getState().selectedCustomer && formattedCusts.length > 0) {
          setCustomer(formattedCusts[0]);
        }
      }
    } catch (err) {
      console.error("Sales Portal Data fetch error:", err);
      toast.error("স্টক ডাটা লোড করতে ব্যর্থ হয়েছে", "ত্রুটি");
    } finally {
      setLoading(false);
    }
  }, [setCustomer, toast]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadInitialData();
    });
    return () => {
      active = false;
    };
  }, [loadInitialData]);

  const handleReset = useCallback(() => {
    clearCart();
    setSearchQuery("");
    setReturnAdjustment(0);
    setPaymentAccount("");
    setTransactionId("");
    toast.info("বিক্রয় পোর্টাল রিসেট সম্পন্ন হয়েছে");
  }, [clearCart, setReturnAdjustment, setPaymentAccount, setTransactionId, toast]);

  // Keyboard Shortcuts: F2 search, F4 submit, F6 print, Esc reset
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F4") {
        e.preventDefault();
        submitOrderRef.current();
      } else if (e.key === "F6") {
        e.preventDefault();
        if (completedOrder) {
          setIsReceiptModalOpen(true);
        } else {
          toast.info("কোনো সক্রিয় চালান বা মেমো নেই");
        }
      } else if (e.key === "Escape") {
        if (isCustomerModalOpen) setIsCustomerModalOpen(false);
        else if (isReceiptModalOpen) setIsReceiptModalOpen(false);
        else handleReset();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [completedOrder, isCustomerModalOpen, isReceiptModalOpen, handleReset, toast]);

  // Search-filtered Stock Lists
  const filteredChickenStock = useMemo(() => {
    if (!searchQuery.trim()) return chickenStock;
    const q = searchQuery.toLowerCase().trim();
    return chickenStock.filter(
      (f) =>
        f.shed_name.toLowerCase().includes(q) ||
        f.flock_code.toLowerCase().includes(q) ||
        f.breed.toLowerCase().includes(q)
    );
  }, [chickenStock, searchQuery]);

  const categoryCounts = useMemo(
    () => ({
      poultry: chickenStock.length,
      eggs: unifiedEggStock ? 1 : 0,
      fish: manualFishRows.length,
      all: chickenStock.length + (unifiedEggStock ? 1 : 0) + manualFishRows.length,
    }),
    [chickenStock.length, unifiedEggStock, manualFishRows.length]
  );

  // Draft Helpers for Chicken Rows
  const getChickenDraft = (row: ChickenStockRow): RowSaleDraft => {
    const key = `CHK-${row.id}`;
    if (rowDrafts[key]) return rowDrafts[key];
    const defaultPrice =
      row.linked_product?.sell_price ||
      ((row.age_total_days ?? 0) >= 120 ? 250 : 190);
    return {
      qty: "1",
      unit: "Piece",
      rate: String(defaultPrice),
    };
  };

  const updateChickenDraft = (row: ChickenStockRow, patch: Partial<RowSaleDraft>) => {
    const key = `CHK-${row.id}`;
    const prev = getChickenDraft(row);
    let nextRate = patch.rate !== undefined ? patch.rate : prev.rate;
    if (patch.unit && patch.unit !== prev.unit && patch.rate === undefined) {
      const basePcsRate =
        row.linked_product?.sell_price ||
        ((row.age_total_days ?? 0) >= 120 ? 250 : 190);
      if (patch.unit === "Gram") nextRate = String(Number((basePcsRate / 1000).toFixed(3)));
      else nextRate = String(basePcsRate);
    }
    setRowDrafts((d) => ({ ...d, [key]: { ...prev, ...patch, rate: nextRate } }));
  };

  // Draft Helpers for Unified Egg Row (No grades/categories)
  const updateUnifiedEggDraft = (patch: Partial<RowSaleDraft>) => {
    setEggDraft((prev) => {
      const nextUnit = patch.unit || prev.unit || "Piece";
      let nextRate = patch.rate !== undefined ? patch.rate : prev.rate;
      if (patch.unit && patch.unit !== prev.unit && patch.rate === undefined) {
        const basePiece = unifiedEggStock?.sell_price || 12;
        const trayCap = resolveEggTrayCapacityValue(unifiedEggStock?.tray_capacity);
        nextRate = String(Number((basePiece * getEggUnitMultiplier(nextUnit, trayCap)).toFixed(2)));
      }
      return { ...prev, ...patch, unit: nextUnit, rate: nextRate };
    });
  };

  // Manual Editable Fish Row Helpers (Sales Portal Fish Tab)
  const updateManualFishRow = (rowId: string, patch: Partial<ManualFishRow>) => {
    setManualFishRows((rows) =>
      rows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r))
    );
  };

  const addManualFishRow = () => {
    setManualFishRows((rows) => [...rows, createEmptyManualFishRow()]);
  };

  const removeManualFishRow = (rowId: string) => {
    setManualFishRows((rows) => (rows.length > 1 ? rows.filter((r) => r.rowId !== rowId) : rows));
  };

  // Add Stock Row to POS Cart Handlers
  const handleAddChickenToCart = (row: ChickenStockRow) => {
    const draft = getChickenDraft(row);
    const qty = parseFloat(draft.qty || "0");
    const rate = parseFloat(draft.rate || "0");
    if (!qty || qty <= 0) {
      toast.error("সঠিক পরিমাণ লিখুন", "সতর্কতা");
      return;
    }
    if (row.current_birds <= 0) {
      toast.error("এই শেডে বর্তমান মুরগির স্টক নেই!", "স্টক শেষ");
      return;
    }
    if (draft.unit === "Piece" && qty > row.current_birds) {
      toast.error(`শেডে বর্তমান মুরগি আছে ${row.current_birds} টি!`, "স্টক সতর্কতা");
      return;
    }

    const stage = row.age_stage || ((row.age_total_days ?? 0) >= 120 ? 3 : 2);
    const sizeLabel = stage === 3 ? "বড় মুরগি" : "মাঝারি মুরগি";
    const prodName = `${sizeLabel} - ${row.breed} (${row.shed_name})`;
    const cartKey = `CHICKEN-${row.id}-${draft.unit}`;

    addItem(
      {
        cart_key: cartKey,
        product_id: row.linked_product?.id || 0,
        product_name: prodName,
        barcode: row.flock_code,
        cost_price: row.linked_product?.cost_price || 0,
        selling_price: rate,
        base_price: draft.unit === "Gram" ? rate * 1000 : rate,
        base_unit: draft.unit,
        stock: row.current_birds,
        unit: draft.unit,
        category: "Poultry",
        line_discount: 0,
        stock_source: {
          source_type: "CHICKEN",
          source_id: row.id,
        },
      },
      qty
    );
    toast.success(`${prodName} (${qty} ${getUnitBanglaLabel(draft.unit)}) কার্টে যুক্ত হয়েছে`);
  };

  const handleAddUnifiedEggToCart = () => {
    if (!unifiedEggStock) return;
    const qty = parseFloat(eggDraft.qty || "0");
    const rate = parseFloat(eggDraft.rate || "0");
    if (!qty || qty <= 0) {
      toast.error("সঠিক ডিমের পরিমাণ লিখুন", "সতর্কতা");
      return;
    }

    const eggTrayCap = resolveEggTrayCapacityValue(unifiedEggStock?.tray_capacity);
    const reqPieces = Math.round(qty * getEggUnitMultiplier(eggDraft.unit, eggTrayCap));
    const alreadyInCartPieces = cart
      .filter((c) => c.stock_source?.source_type === "EGG")
      .reduce((sum, c) => sum + Math.round(c.quantity * getEggUnitMultiplier(c.unit, eggTrayCap)), 0);
    const remainingAvail = Math.max(0, unifiedEggStock.total_pieces - alreadyInCartPieces);

    if (reqPieces > remainingAvail) {
      toast.error(
        `পর্যাপ্ত ডিম মজুত নেই! অবশিষ্ট মজুত ${remainingAvail} পিস, চাওয়া হয়েছে ${reqPieces} পিস।`,
        "স্টক সতর্কতা"
      );
      return;
    }

    const basePiecePrice = rate / getEggUnitMultiplier(eggDraft.unit, eggTrayCap);
    const cartKey = `EGG-UNIFIED-${eggDraft.unit}`;

    addItem(
      {
        cart_key: cartKey,
        product_id: unifiedEggStock.product_id || 0,
        product_name: "ডিম",
        barcode: "EGG-UNIFIED",
        cost_price: unifiedEggStock.cost_price || 0,
        selling_price: rate,
        base_price: basePiecePrice,
        base_unit: "Piece",
        stock: unifiedEggStock.total_pieces,
        unit: eggDraft.unit,
        tray_capacity: eggTrayCap || DEFAULT_EGG_TRAY_CAPACITY,
        category: "Eggs",
        line_discount: 0,
        stock_source: {
          source_type: "EGG",
          source_id: 0,
        },
      },
      qty
    );
    toast.success(`ডিম (${qty} ${getUnitBanglaLabel(eggDraft.unit)}) কার্টে যুক্ত হয়েছে`);
  };

  const handleAddManualFishToCart = (row: ManualFishRow) => {
    const fishName = row.fish_name.trim();
    const pondName = row.pond_name.trim();
    const qty = parseFloat(row.qty || "0");
    const rate = parseFloat(row.rate || "0");

    if (!fishName) {
      toast.error("মাছের নাম লিখুন", "সতর্কতা");
      return;
    }
    if (!qty || qty <= 0) {
      toast.error("সঠিক মাছের পরিমাণ লিখুন", "সতর্কতা");
      return;
    }
    if (!rate || rate <= 0) {
      toast.error("বিক্রয় দর (৳) লিখুন", "সতর্কতা");
      return;
    }

    const prodName = pondName ? `${fishName} (${pondName})` : fishName;
    const baseKgPrice =
      row.unit === "Mon"
        ? rate / 40
        : row.unit === "Gram"
        ? rate * 1000
        : rate;
    const cartKey = `FISH-MANUAL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    addItem(
      {
        cart_key: cartKey,
        product_id: 0,
        product_name: prodName,
        barcode: `FISH-${Date.now().toString().slice(-4)}`,
        cost_price: 0,
        selling_price: rate,
        base_price: baseKgPrice,
        base_unit: "Kg",
        stock: 999999,
        unit: row.unit,
        category: "Fish",
        line_discount: 0,
        stock_source: {
          source_type: "FISH_MANUAL",
          source_id: 0,
          fish_name: fishName,
          pond_name: pondName || "সাধারণ পুকুর",
          fish_age: row.age.trim() || "—",
          fish_weight: row.weight.trim() || "—",
        },
      },
      qty
    );

    // Reset the row for next quick entry
    updateManualFishRow(row.rowId, {
      fish_name: "",
      pond_name: "",
      age: "",
      weight: "",
      qty: "1",
      rate: "",
    });

    toast.success(`${prodName} (${qty} ${getUnitBanglaLabel(row.unit)}) কার্টে যুক্ত হয়েছে`);
  };

  // Customer Select Options
  const customerOptions: SelectOption[] = useMemo(() => {
    return customers.map((c) => ({
      value: c.id,
      label: c.customer_name,
      subLabel: `মোবাইল: ${c.mobile || "N/A"}${c.address_details ? ` • ${c.address_details}` : ""}`,
      badge: c.previous_due_amount > 0 ? `বকেয়া: ${formatBdCurrency(c.previous_due_amount)}` : undefined,
    }));
  }, [customers]);

  const handleCustomerChange = (val: string | number) => {
    const cust = customers.find((c) => c.id === Number(val));
    if (cust) {
      setCustomer(cust);
    }
  };

  // Unit Options for Cart Table (supports পিস, হালি, খাঁচা, ডজন, কেজি, গ্রাম)
  const getUnitOptions = (item: CartItem): SelectOption[] => {
    const pCat = getCartItemCategory(item);
    if (pCat === "EGGS") {
      return [
        { value: "Piece", label: "পিস" },
        { value: "Hali", label: "হালি" },
        { value: "Tray", label: "খাঁচা" },
        { value: "Dozen", label: "ডজন" },
      ];
    }
    if (pCat === "FISH") {
      return [
        { value: "Kg", label: "কেজি" },
        { value: "Mon", label: "মণ (৪০ কেজি)" },
        { value: "Gram", label: "গ্রাম" },
        { value: "Piece", label: "পিস" },
      ];
    }
    return [
      { value: "Piece", label: "পিস" },
      { value: "Kg", label: "কেজি" },
      { value: "Gram", label: "গ্রাম" },
    ];
  };

  const handleSubmitOrder = async () => {
    if (submitInFlightRef.current) return;

    if (cart.length === 0) {
      toast.error("কার্ট খালি! অনুগ্রহ করে প্রথমে স্টক টেবিল হতে পণ্য যোগ করুন।", "ত্রুটি");
      return;
    }

    if (!selectedCustomer) {
      toast.error("অনুগ্রহ করে কাস্টমার নির্বাচন করুন।", "ত্রুটি");
      return;
    }

    submitInFlightRef.current = true;
    try {
      setSubmittingOrder(true);

      const netPayable = getGrandTotal();
      const currentDue = getDueAmount();

      const mappedItems = cart.map((item) => ({
        product_id: item.product_id || 0,
        product_name: item.product_name,
        quantity: item.quantity,
        unit: item.unit || "Piece",
        price: item.cost_price || 0,
        unit_price: item.selling_price,
        selling_price: item.selling_price,
        line_discount: item.line_discount || 0,
        total_price: item.selling_price * item.quantity - (item.line_discount || 0),
        stock_source: item.stock_source || null,
      }));

      const orderPayload = {
        customer_id: selectedCustomer.id,
        invoice_date: new Date().toISOString().split("T")[0],
        sub_total: getSubTotal(),
        discount_amount: discount,
        discount_type: discountType === "flat" ? "flat" : "percent",
        delivery_charge: deliveryCharge,
        return_adjustment_amount: returnAdjustment,
        net_payable: netPayable,
        paid_amount: paidAmount,
        due_amount: currentDue,
        previous_due_amount: selectedCustomer.previous_due_amount || 0,
        total_outstanding_due: (selectedCustomer.previous_due_amount || 0) + currentDue,
        payment_method: paymentMethod.toUpperCase(),
        payment_account: paymentAccount || null,
        transaction_id: transactionId || null,
        order_note: `${orderNote}${paymentAccount ? ` [A/C: ${paymentAccount}]` : ""}${transactionId ? ` [TrxID: ${transactionId}]` : ""}`.trim(),
        exchange_details:
          returnAdjustment > 0
            ? { description: orderNote || "পণ্য বিনিময় সমন্বয়", amount: returnAdjustment }
            : null,
        products: mappedItems,
        items: mappedItems,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });

      const json = await res.json();

      if (res.ok && (json.status === "success" || json.success)) {
        toast.success("অর্ডার সফলভাবে সম্পন্ন ও স্টক সমন্বয় হয়েছে!", "অভিনন্দন");

        const orderId = json.invoice_id || json.data?.id || json.order_id;
        if (orderId) {
          try {
            const receiptRes = await fetch(`/api/invoice-print-receipt?id=${orderId}`);
            const receiptJson = await receiptRes.json();
            if (receiptJson.status === "success" && receiptJson.rows) {
              setCompletedOrder(receiptJson.rows);
              setIsReceiptModalOpen(true);
            }
          } catch (e) {
            console.error("Receipt fetch error:", e);
          }
        }
        clearCart();
        loadInitialData();
      } else {
        toast.error(json.message || "অর্ডার সম্পন্ন করতে ব্যর্থ হয়েছে", "ত্রুটি");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setSubmittingOrder(false);
    }
  };

  useEffect(() => {
    submitOrderRef.current = handleSubmitOrder;
  });

  const subtotal = getSubTotal();
  const netPayable = getGrandTotal();
  const currentDue = getDueAmount();

  if (loading && chickenStock.length === 0 && !unifiedEggStock) {
    return <PosFullSkeleton />;
  }

  const showChickenTable = selectedCategory === "ALL" || selectedCategory === "POULTRY";
  const showEggTable = selectedCategory === "ALL" || selectedCategory === "EGGS";
  const showFishTable = selectedCategory === "ALL" || selectedCategory === "FISH";

  const hasAnyVisibleRows =
    (showChickenTable && filteredChickenStock.length > 0) ||
    (showEggTable && Boolean(unifiedEggStock)) ||
    showFishTable;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 select-none font-sans">
      {/* 1. TOP SALES PORTAL HEADER */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-2 px-3 sm:px-4 mb-2 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs">
            <ShoppingCart className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 leading-tight">
              বিক্রয় পোর্টাল
            </h1>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium leading-none mt-0.5">
              লাইভ স্টক নির্বাচন, পরিমাণ, একক ও সমন্বিত ক্যাশ সেলস
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1.5 w-full sm:w-auto flex-1">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
              কাস্টমার:
            </span>
            <div className="flex-1 sm:w-72 md:w-80 lg:w-[340px] min-w-[170px]">
              <CustomSelect
                options={customerOptions}
                value={selectedCustomer?.id}
                onChange={handleCustomerChange}
                placeholder="কাস্টমার নির্বাচন বা মোবাইল নম্বর..."
                searchThreshold={0}
                minPopoverWidth={340}
                triggerClassName="h-[38px] px-3 rounded-xl text-xs font-medium"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
            <button
              onClick={() => setIsCustomerModalOpen(true)}
              className="flex-1 sm:flex-initial h-[38px] px-3 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer shrink-0 active:scale-95"
              title="নতুন কাস্টমার যোগ করুন"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>নতুন কাস্টমার</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. CATEGORY TABS & SEARCH BAR (নতুন পণ্য button removed) */}
      <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 mb-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          <button
            onClick={() => setSelectedCategory("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1.5 ${
              selectedCategory === "ALL"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span>সব পণ্য</span>
            <span className="text-[10px] opacity-80">({categoryCounts.all})</span>
          </button>

          <button
            onClick={() => setSelectedCategory("POULTRY")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1.5 ${
              selectedCategory === "POULTRY"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span>🐔 মুরগি</span>
            <span className="text-[10px] opacity-80">({categoryCounts.poultry})</span>
          </button>

          <button
            onClick={() => setSelectedCategory("EGGS")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1.5 ${
              selectedCategory === "EGGS"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span>🥚 ডিম</span>
            <span className="text-[10px] opacity-80">({categoryCounts.eggs})</span>
          </button>

          <button
            onClick={() => setSelectedCategory("FISH")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1.5 ${
              selectedCategory === "FISH"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span>🐟 মাছ</span>
            <span className="text-[10px] opacity-80">({categoryCounts.fish})</span>
          </button>
        </div>

        {/* Search Input Only (No নতুন পণ্য button) */}
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="শেড, পুকুর, জাত বা ভাউচার খুঁজুন... (F2)"
            className="w-full h-[34px] pl-8 pr-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </section>

      {/* 3. LIVE STOCK TABLES SECTION (Replaces Product Cards) */}
      <section className="mb-2.5 shrink-0">
        {loading ? (
          <PosGridSkeleton count={4} />
        ) : !hasAnyVisibleRows ? (
          <div className="h-36 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-400 p-4 text-xs">
            <ShoppingBag className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-1" />
            <span>এই ক্যাটাগরিতে কোনো বিক্রয়যোগ্য স্টক খুঁজে পাওয়া যায়নি</span>
          </div>
        ) : (
          <div className="max-h-[340px] md:max-h-[250px] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs scrollbar-thin space-y-1.5 md:space-y-2.5 p-1.5 md:p-2">
            {/* A. POULTRY / CHICKEN STOCK TABLE */}
            {showChickenTable && filteredChickenStock.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {selectedCategory === "ALL" && (
                  <div className="px-2.5 md:px-3 py-1 md:py-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-[11px] font-black text-[#166534] dark:text-emerald-400">
                    <Home className="w-3.5 h-3.5" />
                    <span>মুরগির স্টক ({filteredChickenStock.length} টি শেড)</span>
                  </div>
                )}
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                        <th className="p-2 text-center w-10">ক্র: নং</th>
                        <th className="p-2">শেডের নাম ও ব্যাচ কোড</th>
                        <th className="p-2 text-center">মাঝারি মুরগি</th>
                        <th className="p-2 text-center">বড় মুরগি</th>
                        <th className="p-2 text-center">বর্তমান মুরগি</th>
                        <th className="p-2 text-center">বয়স</th>
                        <th className="p-2 text-center">ওজন</th>
                        <th className="p-2 text-center">অ্যাকশন (পরিমাণ • একক • দর • যোগ)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredChickenStock.map((row, idx) => {
                        const totalDays = row.age_total_days ?? 0;
                        const stage = row.age_stage || (totalDays >= 120 ? 3 : 2);
                        const mediumBirds = row.medium_birds ?? (stage === 2 ? row.current_birds : 0);
                        const adultBirds = row.adult_birds ?? (stage === 3 ? row.current_birds : 0);
                        const draft = getChickenDraft(row);

                        return (
                          <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="p-2 text-center font-bold text-slate-400">{idx + 1}</td>
                            <td className="p-2">
                              <div className="font-bold text-slate-900 dark:text-slate-100 leading-tight">
                                {row.shed_name}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span className="text-[10px] font-mono text-slate-400">{row.flock_code}</span>
                                <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                                  জাত: {row.breed}
                                </span>
                              </div>
                            </td>
                            <td className="p-2 text-center font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                              {mediumBirds > 0 ? `${mediumBirds.toLocaleString("en-US")} টি` : "0"}
                            </td>
                            <td className="p-2 text-center font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                              {adultBirds > 0 ? `${adultBirds.toLocaleString("en-US")} টি` : "0"}
                            </td>
                            <td className="p-2 text-center font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {row.current_birds.toLocaleString("en-US")} টি
                            </td>
                            <td className="p-2 text-center font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {row.age_display || `${totalDays} দিন`}
                            </td>
                            <td className="p-2 text-center font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {row.avg_weight_display || "—"}
                            </td>
                            <td className="p-2">
                              <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                                <input
                                  type="number"
                                  min="0.1"
                                  step="any"
                                  value={draft.qty}
                                  onChange={(e) => updateChickenDraft(row, { qty: e.target.value })}
                                  placeholder="Qty"
                                  title="পরিমাণ"
                                  className="w-14 h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                                />
                                <div className="w-[78px]">
                                  <CustomSelect
                                    options={[
                                      { value: "Piece", label: "পিস" },
                                      { value: "Kg", label: "কেজি" },
                                      { value: "Gram", label: "গ্রাম" },
                                    ]}
                                    value={draft.unit}
                                    onChange={(val) => updateChickenDraft(row, { unit: String(val) })}
                                    matchTriggerWidth={true}
                                    searchThreshold={99}
                                    triggerClassName="h-7 min-h-7 px-2 py-0 text-[11px] font-bold rounded-lg"
                                  />
                                </div>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={draft.rate}
                                  onChange={(e) => updateChickenDraft(row, { rate: e.target.value })}
                                  placeholder="দর ৳"
                                  title="বিক্রয় দর (৳)"
                                  className="w-16 h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 focus:outline-none focus:border-emerald-600"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddChickenToCart(row)}
                                  className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs active:scale-95 transition-all"
                                >
                                  <Plus className="w-3 h-3 stroke-[2.5]" />
                                  <span>যোগ</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Box View: Poultry */}
                <div className="md:hidden p-1.5 space-y-1.5 bg-slate-50/40 dark:bg-slate-950/20">
                  {filteredChickenStock.map((row, idx) => {
                    const totalDays = row.age_total_days ?? 0;
                    const stage = row.age_stage || (totalDays >= 120 ? 3 : 2);
                    const mediumBirds = row.medium_birds ?? (stage === 2 ? row.current_birds : 0);
                    const adultBirds = row.adult_birds ?? (stage === 3 ? row.current_birds : 0);
                    const draft = getChickenDraft(row);

                    return (
                      <div
                        key={row.id}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-black text-slate-400 shrink-0">#{idx + 1}</span>
                              <span className="font-bold text-[11.5px] text-slate-900 dark:text-slate-100 truncate">
                                {row.shed_name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10px]">
                              <span className="font-mono text-slate-400">{row.flock_code}</span>
                              <span className="px-1.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 font-bold leading-tight">
                                {row.breed}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black text-[#166534] dark:text-emerald-400 leading-none">
                              {row.current_birds.toLocaleString("en-US")} টি
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] px-1.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                          <span className="text-sky-700 dark:text-sky-400 font-bold">
                            মাঝারি: {mediumBirds > 0 ? `${mediumBirds.toLocaleString("en-US")} টি` : "0"}
                          </span>
                          <span className="text-orange-600 dark:text-orange-400 font-bold">
                            বড়: {adultBirds > 0 ? `${adultBirds.toLocaleString("en-US")} টি` : "0"}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300 font-semibold">
                            বয়স: {row.age_display || `${totalDays} দিন`}
                          </span>
                          <span className="text-slate-700 dark:text-slate-200 font-bold">
                            ওজন: {row.avg_weight_display || "—"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0.1"
                            step="any"
                            value={draft.qty}
                            onChange={(e) => updateChickenDraft(row, { qty: e.target.value })}
                            placeholder="Qty"
                            className="w-12 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600 shrink-0"
                          />
                          <div className="flex-1 min-w-[68px]">
                            <CustomSelect
                              options={[
                                { value: "Piece", label: "পিস" },
                                { value: "Kg", label: "কেজি" },
                                { value: "Gram", label: "গ্রাম" },
                              ]}
                              value={draft.unit}
                              onChange={(val) => updateChickenDraft(row, { unit: String(val) })}
                              matchTriggerWidth={true}
                              searchThreshold={99}
                              triggerClassName="h-7 min-h-7 px-1.5 py-0 text-[11px] font-bold rounded-lg"
                            />
                          </div>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={draft.rate}
                            onChange={(e) => updateChickenDraft(row, { rate: e.target.value })}
                            placeholder="দর ৳"
                            className="w-16 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 focus:outline-none focus:border-emerald-600 shrink-0"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddChickenToCart(row)}
                            className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-0.5 cursor-pointer shadow-2xs active:scale-95 transition-all shrink-0"
                          >
                            <Plus className="w-3 h-3 stroke-[2.5]" />
                            <span>যোগ</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* B. UNIFIED EGG STOCK TABLE (Single Row — No Categories/Grades) */}
            {showEggTable && unifiedEggStock && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {selectedCategory === "ALL" && (
                  <div className="px-2.5 md:px-3 py-1 md:py-1.5 bg-amber-50/80 dark:bg-amber-950/30 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-[11px] font-black text-amber-800 dark:text-amber-300">
                    <Egg className="w-3.5 h-3.5" />
                    <span>ডিমের স্টক (মোট {unifiedEggStock.total_pieces.toLocaleString("en-US")} পিস)</span>
                  </div>
                )}
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                        <th className="p-2 text-center w-10">ক্র: নং</th>
                        <th className="p-2">পণ্য</th>
                        <th className="p-2 text-center">সর্বশেষ সংগ্রহ</th>
                        <th className="p-2 text-center">মোট মজুত (পিস)</th>
                        <th className="p-2 text-center">খাঁচা ও হালি</th>
                        <th className="p-2 text-center">অ্যাকশন (পরিমাণ • একক • দর • যোগ)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-2 text-center font-bold text-slate-400">1</td>
                        <td className="p-2">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {unifiedEggStock.product_name || "ডিম"}
                          </div>
                          <div className="text-[10px] text-slate-400">একীভূত ডিমের স্টক</div>
                        </td>
                        <td className="p-2 text-center font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {unifiedEggStock.last_collection_date || "—"}
                        </td>
                        <td className="p-2 text-center font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {unifiedEggStock.total_pieces.toLocaleString("en-US")} পিস
                        </td>
                        <td className="p-2 text-center font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                          {unifiedEggStock.trays.toLocaleString("en-US")} খাঁচা •{" "}
                          {unifiedEggStock.hali.toLocaleString("en-US")} হালি
                        </td>
                        <td className="p-2">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={eggDraft.qty}
                              onChange={(e) => updateUnifiedEggDraft({ qty: e.target.value })}
                              placeholder="Qty"
                              title="পরিমাণ"
                              className="w-16 h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                            <div className="w-[82px]">
                              <CustomSelect
                                options={[
                                  { value: "Piece", label: "পিস" },
                                  { value: "Hali", label: "হালি" },
                                  { value: "Tray", label: "খাঁচা" },
                                  { value: "Dozen", label: "ডজন" },
                                ]}
                                value={eggDraft.unit}
                                onChange={(val) => updateUnifiedEggDraft({ unit: String(val) })}
                                matchTriggerWidth={true}
                                searchThreshold={99}
                                triggerClassName="h-7 min-h-7 px-2 py-0 text-[11px] font-bold rounded-lg"
                              />
                            </div>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={eggDraft.rate}
                              onChange={(e) => updateUnifiedEggDraft({ rate: e.target.value })}
                              placeholder="দর ৳"
                              title="বিক্রয় দর (৳)"
                              className="w-18 h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 focus:outline-none focus:border-emerald-600"
                            />
                            <button
                              type="button"
                              onClick={handleAddUnifiedEggToCart}
                              className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs active:scale-95 transition-all"
                            >
                              <Plus className="w-3 h-3 stroke-[2.5]" />
                              <span>যোগ</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Box View: Unified Eggs */}
                <div className="md:hidden p-1.5 bg-slate-50/40 dark:bg-slate-950/20">
                  <div className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5 shadow-2xs">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[12px] text-slate-900 dark:text-slate-100">
                          {unifiedEggStock.product_name || "ডিম"}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {unifiedEggStock.trays.toLocaleString("en-US")} খাঁচা •{" "}
                          {unifiedEggStock.hali.toLocaleString("en-US")} হালি
                          {unifiedEggStock.last_collection_date ? ` • ${unifiedEggStock.last_collection_date}` : ""}
                        </div>
                      </div>
                      <span className="inline-block px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black text-[#166534] dark:text-emerald-400 leading-none shrink-0">
                        {unifiedEggStock.total_pieces.toLocaleString("en-US")} পিস
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={eggDraft.qty}
                        onChange={(e) => updateUnifiedEggDraft({ qty: e.target.value })}
                        placeholder="পরিমাণ"
                        className="w-14 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600 shrink-0"
                      />
                      <div className="flex-1 min-w-[70px]">
                        <CustomSelect
                          options={[
                            { value: "Piece", label: "পিস" },
                            { value: "Hali", label: "হালি" },
                            { value: "Tray", label: "খাঁচা" },
                            { value: "Dozen", label: "ডজন" },
                          ]}
                          value={eggDraft.unit}
                          onChange={(val) => updateUnifiedEggDraft({ unit: String(val) })}
                          matchTriggerWidth={true}
                          searchThreshold={99}
                          triggerClassName="h-7 min-h-7 px-1.5 py-0 text-[11px] font-bold rounded-lg"
                        />
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={eggDraft.rate}
                        onChange={(e) => updateUnifiedEggDraft({ rate: e.target.value })}
                        placeholder="দর ৳"
                        className="w-16 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 focus:outline-none focus:border-emerald-600 shrink-0"
                      />
                      <button
                        type="button"
                        onClick={handleAddUnifiedEggToCart}
                        className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-0.5 cursor-pointer shadow-2xs active:scale-95 transition-all shrink-0"
                      >
                        <Plus className="w-3 h-3 stroke-[2.5]" />
                        <span>যোগ</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* C. FISH INLINE-EDITABLE MANUAL ENTRY TABLE */}
            {showFishTable && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-2.5 md:px-3 py-1 md:py-1.5 bg-sky-50/80 dark:bg-sky-950/30 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] font-black text-sky-800 dark:text-sky-300">
                  <div className="flex items-center gap-1.5">
                    <Fish className="w-3.5 h-3.5" />
                    <span>মাছ বিক্রয় (টেবিলের ভেতরে তথ্য লিখে কার্টে যোগ করুন • ১ মণ = ৪০ কেজি)</span>
                  </div>
                  <button
                    type="button"
                    onClick={addManualFishRow}
                    className="h-6 px-2 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>নতুন সারি</span>
                  </button>
                </div>

                {/* Desktop Table (Inline Editable Columns) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                        <th className="p-2 text-center w-10">ক্র:</th>
                        <th className="p-2 min-w-[130px]">মাছের নাম *</th>
                        <th className="p-2 min-w-[115px]">পুকুরের নাম</th>
                        <th className="p-2 w-24">বয়স</th>
                        <th className="p-2 w-24">ওজন</th>
                        <th className="p-2 text-center w-20">পরিমাণ</th>
                        <th className="p-2 text-center w-[112px]">একক</th>
                        <th className="p-2 text-center w-24">দর (৳)</th>
                        <th className="p-2 text-center w-24">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {manualFishRows.map((row, idx) => (
                        <tr
                          key={row.rowId}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="p-1.5 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.fish_name}
                              onChange={(e) => updateManualFishRow(row.rowId, { fish_name: e.target.value })}
                              placeholder="যেমন: রুই, পাঙ্গাশ"
                              className="w-full h-7 px-2 font-semibold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.pond_name}
                              onChange={(e) => updateManualFishRow(row.rowId, { pond_name: e.target.value })}
                              placeholder="যেমন: পুকুর ১"
                              className="w-full h-7 px-2 font-medium text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.age}
                              onChange={(e) => updateManualFishRow(row.rowId, { age: e.target.value })}
                              placeholder="৪ মাস"
                              className="w-full h-7 px-2 font-medium text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.weight}
                              onChange={(e) => updateManualFishRow(row.rowId, { weight: e.target.value })}
                              placeholder="১.২ কেজি"
                              className="w-full h-7 px-2 font-medium text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={row.qty}
                              onChange={(e) => updateManualFishRow(row.rowId, { qty: e.target.value })}
                              placeholder="পরিমাণ"
                              className="w-full h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <CustomSelect
                              options={[
                                { value: "Kg", label: "কেজি" },
                                { value: "Mon", label: "মণ (৪০ কেজি)" },
                                { value: "Gram", label: "গ্রাম" },
                                { value: "Piece", label: "পিস" },
                              ]}
                              value={row.unit}
                              onChange={(val) => updateManualFishRow(row.rowId, { unit: String(val) })}
                              matchTriggerWidth={true}
                              searchThreshold={99}
                              triggerClassName="h-7 min-h-7 px-2 py-0 text-[11px] font-bold rounded-lg"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.rate}
                              onChange={(e) => updateManualFishRow(row.rowId, { rate: e.target.value })}
                              placeholder="দর ৳"
                              className="w-full h-7 px-1.5 text-center font-bold text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleAddManualFishToCart(row)}
                                className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs active:scale-95 transition-all"
                              >
                                <Plus className="w-3 h-3 stroke-[2.5]" />
                                <span>যোগ</span>
                              </button>
                              {manualFishRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeManualFishRow(row.rowId)}
                                  title="সারি মুছুন"
                                  className="h-7 w-7 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Editable View: Fish */}
                <div className="md:hidden p-1.5 space-y-1.5 bg-slate-50/40 dark:bg-slate-950/20">
                  {manualFishRows.map((row, idx) => (
                    <div
                      key={row.rowId}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>মাছ #{idx + 1}</span>
                        {manualFishRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeManualFishRow(row.rowId)}
                            className="text-red-600 flex items-center gap-0.5"
                          >
                            <Trash2 className="w-3 h-3" /> মুছুন
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={row.fish_name}
                          onChange={(e) => updateManualFishRow(row.rowId, { fish_name: e.target.value })}
                          placeholder="মাছের নাম *"
                          className="h-7 px-2 font-semibold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={row.pond_name}
                          onChange={(e) => updateManualFishRow(row.rowId, { pond_name: e.target.value })}
                          placeholder="পুকুরের নাম"
                          className="h-7 px-2 font-medium text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={row.age}
                          onChange={(e) => updateManualFishRow(row.rowId, { age: e.target.value })}
                          placeholder="বয়স (যেমন: ৪ মাস)"
                          className="h-7 px-2 font-medium text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={row.weight}
                          onChange={(e) => updateManualFishRow(row.rowId, { weight: e.target.value })}
                          placeholder="ওজন (যেমন: ১ কেজি)"
                          className="h-7 px-2 font-medium text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={row.qty}
                          onChange={(e) => updateManualFishRow(row.rowId, { qty: e.target.value })}
                          placeholder="পরিমাণ"
                          className="w-14 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white shrink-0"
                        />
                        <div className="flex-1 min-w-[78px]">
                          <CustomSelect
                            options={[
                              { value: "Kg", label: "কেজি" },
                              { value: "Mon", label: "মণ (৪০ কেজি)" },
                              { value: "Gram", label: "গ্রাম" },
                              { value: "Piece", label: "পিস" },
                            ]}
                            value={row.unit}
                            onChange={(val) => updateManualFishRow(row.rowId, { unit: String(val) })}
                            matchTriggerWidth={true}
                            searchThreshold={99}
                            triggerClassName="h-7 min-h-7 px-1.5 py-0 text-[11px] font-bold rounded-lg"
                          />
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.rate}
                          onChange={(e) => updateManualFishRow(row.rowId, { rate: e.target.value })}
                          placeholder="দর ৳"
                          className="w-16 h-7 px-1 text-center font-bold text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shrink-0"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddManualFishToCart(row)}
                          className="h-7 px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-0.5 cursor-pointer shadow-2xs active:scale-95 transition-all shrink-0"
                        >
                          <Plus className="w-3 h-3 stroke-[2.5]" />
                          <span>যোগ</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. MAIN SPLIT: CART TABLE (LEFT 60%) & PAYMENT SUMMARY (RIGHT 40%) */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-3 items-start">
        {/* Left Side: Cart Table */}
        <div className="w-full lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-2xs flex flex-col h-auto">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                নির্বাচিত পণ্যসমূহ ({cart.length} টি)
              </h2>
            </div>
            {cart.length > 0 && (
              <span className="text-[11px] font-semibold text-slate-400">
                মোট আইটেম সংখ্যা: {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto min-h-[160px] scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6">
                <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2 stroke-[1.5]" />
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 text-center">
                  কোনো পণ্য কার্টে যুক্ত করা হয়নি
                </p>
                <p className="text-[11px] text-slate-400 text-center mt-0.5">
                  ওপরের স্টক টেবিল থেকে পরিমাণ ও একক নির্বাচন করে কার্টে যোগ করুন <span className="hidden sm:inline">(F2)</span>
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Cart Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700 z-10">
                      <tr>
                        <th className="py-2 px-2 text-center w-8">#</th>
                        <th className="py-2 px-2.5 min-w-[130px]">পণ্য</th>
                        <th className="py-2 px-2 text-center w-[110px]">পরিমাণ</th>
                        <th className="py-2 px-2 text-center w-[92px]">একক</th>
                        <th className="py-2 px-2 text-center w-[85px]">দর (৳)</th>
                        <th className="py-2 px-2 text-right w-[85px]">মোট (৳)</th>
                        <th className="py-2 px-2 text-right w-[85px]">নেট মোট (৳)</th>
                        <th className="py-2 px-1 text-center w-9">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-medium">
                      {cart.map((item, idx) => {
                        const itemKey = item.cart_key || String(item.product_id);
                        const rowTotal = item.selling_price * item.quantity;
                        const rowNet = rowTotal - (item.line_discount || 0);

                        return (
                          <tr
                            key={itemKey}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-1.5 px-2 text-center font-bold text-slate-500">
                              {idx + 1}
                            </td>

                            <td className="py-1.5 px-2.5">
                              <div className="font-bold text-slate-800 dark:text-slate-100 leading-tight">
                                {item.product_name}
                              </div>
                              <div className="text-[10px] text-slate-400 leading-none mt-0.5 font-mono">
                                {item.barcode || `PRD-${item.product_id}`}
                              </div>
                            </td>

                            <td className="py-1.5 px-2">
                              <div className="flex items-center justify-center border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/60 overflow-hidden h-7 mx-auto w-[96px]">
                                <button
                                  type="button"
                                  onClick={() => updateQty(itemKey, item.quantity - 1)}
                                  className="w-7 h-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="number"
                                  min={0.1}
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) => updateQty(itemKey, parseFloat(e.target.value) || 0)}
                                  className="w-12 h-full text-center font-bold text-xs bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateQty(itemKey, item.quantity + 1)}
                                  className="w-7 h-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </td>

                            <td className="py-1.5 px-2 text-center">
                              <div className="w-[84px] mx-auto">
                                <CustomSelect
                                  options={getUnitOptions(item)}
                                  value={item.unit || "Piece"}
                                  onChange={(val) => updateUnit(itemKey, String(val))}
                                  matchTriggerWidth={true}
                                  searchThreshold={99}
                                  triggerClassName="h-8 min-h-8 px-2 py-0 text-xs font-semibold rounded-lg"
                                />
                              </div>
                            </td>

                            <td className="py-1.5 px-2 text-center">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={item.selling_price}
                                onChange={(e) => updatePrice(itemKey, parseFloat(e.target.value) || 0)}
                                className="w-18 h-7 text-center font-bold text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                              />
                            </td>

                            <td className="py-1.5 px-2 text-right font-bold text-slate-700 dark:text-slate-200">
                              {rowTotal.toFixed(2)}
                            </td>

                            <td className="py-1.5 px-2 text-right font-black text-emerald-700 dark:text-emerald-400">
                              {rowNet.toFixed(2)}
                            </td>

                            <td className="py-1.5 px-1 text-center">
                              <button
                                type="button"
                                onClick={() => removeItem(itemKey)}
                                className="w-7 h-7 rounded-lg text-rose-500 hover:text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer mx-auto"
                                title="মুছে ফেলুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cart Cards (Compact Box Design) */}
                <div className="md:hidden space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5 scrollbar-thin">
                  {cart.map((item, idx) => {
                    const itemKey = item.cart_key || String(item.product_id);
                    const rowTotal = item.selling_price * item.quantity;
                    const rowNet = rowTotal - (item.line_discount || 0);

                    return (
                      <div
                        key={itemKey}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[9.5px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate leading-tight">
                                {item.product_name}
                              </h4>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(itemKey)}
                            className="w-6 h-6 rounded-lg text-rose-500 hover:text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 items-center">
                          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 overflow-hidden h-7">
                            <button
                              type="button"
                              onClick={() => updateQty(itemKey, item.quantity - 1)}
                              className="w-6 h-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={item.quantity}
                              onChange={(e) => updateQty(itemKey, parseFloat(e.target.value) || 0)}
                              className="flex-1 min-w-0 h-full text-center font-bold text-[11px] bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateQty(itemKey, item.quantity + 1)}
                              className="w-6 h-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <CustomSelect
                            options={getUnitOptions(item)}
                            value={item.unit || "Piece"}
                            onChange={(val) => updateUnit(itemKey, String(val))}
                            matchTriggerWidth={true}
                            searchThreshold={99}
                            triggerClassName="h-7 min-h-7 px-2 py-0 text-[11px] font-semibold rounded-lg"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[11px] pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                          <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <span>দর:</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item.selling_price}
                              onChange={(e) => updatePrice(itemKey, parseFloat(e.target.value) || 0)}
                              className="w-16 h-6 text-center font-bold text-[11px] border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                            />
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[10px] text-slate-400">নেট: </span>
                            <span className="font-black text-xs text-emerald-700 dark:text-emerald-400">
                              ৳{rowNet.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Under Table Sub-Actions */}
          <div className="pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearCart}
                disabled={cart.length === 0}
                className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>সব মুছে ফেলুন</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>রিসেট <span className="hidden sm:inline">(Esc)</span></span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Payment Summary Panel */}
        <div className="w-full lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between h-auto">
          <div className="space-y-2 pr-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-400">মোট মূল্য:</span>
              <span className="font-black text-slate-900 dark:text-white text-sm">
                {formatBdCurrency(subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-400">সামগ্রিক ছাড়:</span>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setDiscountType("flat")}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      discountType === "flat"
                        ? "bg-[#166534] text-white"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    ৳
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType("percent")}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      discountType === "percent"
                        ? "bg-[#166534] text-white"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={discount || ""}
                  placeholder="0.00"
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-20 h-7 text-right font-black text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 bg-white dark:bg-slate-800 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            {returnAdjustment > 0 && (
              <div className="flex items-center justify-between text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-2 text-amber-800 dark:text-amber-300">
                <span className="font-bold flex items-center gap-1">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
                  বিনিময় কর্তন:
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-black">- {formatBdCurrency(returnAdjustment)}</span>
                  <button
                    type="button"
                    onClick={() => setIsExchangeModalOpen(true)}
                    className="px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-800 text-[10px] font-bold hover:bg-amber-300 cursor-pointer"
                  >
                    পরিবর্তন
                  </button>
                </div>
              </div>
            )}

            <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-2 flex items-center justify-between shadow-2xs">
              <span className="text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">
                পরিশোধযোগ্য:
              </span>
              <span className="text-base sm:text-lg font-black text-emerald-800 dark:text-emerald-300">
                {formatBdCurrency(netPayable)}
              </span>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                পেমেন্ট মাধ্যম (Payment Method)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {[
                  { id: "cash", label: "নগদ" },
                  { id: "bkash", label: "bKash" },
                  { id: "nagad", label: "Nagad" },
                  { id: "rocket", label: "Rocket" },
                  { id: "bank", label: "ব্যাংক" },
                  { id: "card", label: "কার্ড" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer text-center ${
                      paymentMethod.toLowerCase() === m.id
                        ? "bg-[#166534] text-white shadow-xs font-black"
                        : "bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod.toLowerCase() !== "cash" && (
              <div className="grid grid-cols-2 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 animate-in fade-in duration-100">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    মোবাইল / হিসাব নং
                  </label>
                  <input
                    type="text"
                    value={paymentAccount}
                    onChange={(e) => setPaymentAccount(e.target.value)}
                    placeholder="017xxxxxxxx / A/C"
                    className="w-full h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    ট্রানজেকশন আইডি (TrxID)
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="TrxID / Ref"
                    className="w-full h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs pt-0.5">
              <span className="font-bold text-slate-700 dark:text-slate-300">প্রদেয় পরিমাণ:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaidAmount(netPayable)}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 transition-colors cursor-pointer"
                  title="পুরো টাকা পরিশোধ"
                >
                  সম্পূর্ণ
                </button>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={paidAmount || ""}
                  placeholder="0.00"
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                  className="w-28 h-7.5 text-right font-black text-xs sm:text-sm border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 bg-white dark:bg-slate-800 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800 pt-1.5">
              <span className="font-bold text-slate-600 dark:text-slate-400">বকেয়া (বর্তমান):</span>
              <span
                className={`font-black text-sm ${
                  currentDue > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-800 dark:text-slate-200"
                }`}
              >
                {formatBdCurrency(currentDue)}
              </span>
            </div>

            <div>
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="✏️ বিবরণ / স্পেশাল নোট লিখুন..."
                className="w-full h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-all"
              />
            </div>

            {selectedCustomer && selectedCustomer.previous_due_amount > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-1.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>পূর্বের মোট বকেয়া:</span>
                <span className="font-black">{formatBdCurrency(selectedCustomer.previous_due_amount)}</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (completedOrder) {
                  setIsReceiptModalOpen(true);
                } else {
                  toast.info("কোনো সক্রিয় চালান বা মেমো নেই। বিক্রয় সম্পন্ন হলে অটো প্রিন্ট হবে।");
                }
              }}
              className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
              title="চালান প্রিন্ট করুন (F6)"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>প্রিন্ট <span className="hidden sm:inline">(F6)</span></span>
            </button>

            <button
              type="button"
              onClick={handleSubmitOrder}
              disabled={submittingOrder || cart.length === 0}
              className="h-10 px-3 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingOrder ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>প্রসেস...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>বিক্রয় সম্পন্ন <span className="hidden sm:inline">(F4)</span></span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Modals */}
      <ExchangeModal
        isOpen={isExchangeModalOpen}
        onClose={() => setIsExchangeModalOpen(false)}
        subTotal={getSubTotal()}
        initialCustomers={customers}
      />

      {isCustomerModalOpen && (
        <CustomerModal
          isOpen={isCustomerModalOpen}
          onClose={() => setIsCustomerModalOpen(false)}
          onCustomerCreated={(newCust) => {
            setCustomers((prev) => [newCust, ...prev]);
            setCustomer(newCust);
            setIsCustomerModalOpen(false);
            toast.success("নতুন কাস্টমার সফলভাবে তৈরি ও নির্বাচিত হয়েছে!");
          }}
        />
      )}

      {isReceiptModalOpen && completedOrder && (
        <ThermalReceiptModal
          receiptData={completedOrder}
          onClose={() => setIsReceiptModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function SalesPortalPage() {
  return (
    <Suspense fallback={<PosFullSkeleton />}>
      <SalesPortalContent />
    </Suspense>
  );
}
