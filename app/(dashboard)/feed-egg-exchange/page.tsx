"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useIsMounted } from "@/lib/hooks/use-is-mounted";
import { getErrorMessage } from "@/lib/error-utils";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowRightLeft,
  Plus,
  Search,
  Egg,
  Boxes,
  Wallet,
  Sparkles,
  CheckCircle2,
  X,
  Loader2,
  Trash2,
  Pencil,
  Calendar,
  ArrowRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Lock,
} from "lucide-react";
import { formatBdCurrency } from "@/lib/utils";
import {
  CustomDatePicker,
  CustomSelect,
  useToast,
  Pagination,
  PageSkeleton,
  DeleteConfirmModal,
} from "@/components/ui";
import { SupplierModal, SupplierData } from "@/components/suppliers/supplier-modal";
import {
  DEFAULT_EGG_TRAY_CAPACITY,
  getEggUnitMultiplier,
  resolveEggTrayCapacityValue,
} from "@/lib/egg-config";

interface SupplierItem {
  id: number;
  supplier_id: string;
  name: string;
  company: string;
  mobile: string;
  purchase_payable_amount: number;
  available_excess_taka: number;
  available_excess_eggs: number;
  net_remaining_due: number;
}

interface BarterOverview {
  supplier_id: number;
  supplier_name: string;
  supplier_company: string;
  supplier_mobile: string;
  month: string;
  month_feed_bags: number;
  month_feed_bill: number;
  month_feed_cash_paid: number;
  month_egg_pieces: number;
  month_egg_value: number;
  month_remaining_due: number;
  total_feed_bags: number;
  total_feed_bill: number;
  total_feed_cash_paid: number;
  total_egg_pieces: number;
  total_egg_value: number;
  total_excess_cash_settled: number;
  net_remaining_due: number;
  available_excess_taka: number;
  available_excess_eggs: number;
  avg_egg_rate: number;
}

interface DailyDelivery {
  id: number;
  reference_no: string;
  supplier_id: number;
  supplier_name: string;
  supplier_company: string;
  supplier_mobile?: string;
  date: string;
  month: string;
  unit: "piece" | "hali" | "khacha";
  qty: number;
  pieces: number;
  rate: number;
  rate_per_piece: number;
  total_value: number;
  deducted_stock: boolean;
  note: string;
  is_today: boolean;
  supplier_total_receivable: number;
  today_paid: number;
  cumulative_paid: number;
  remaining_due: number;
  excess_credit: number;
}

interface FeedContractPurchaseItem {
  id: number;
  purchase_id: string;
  date: string;
  bags: number;
  bag_weight_kg: number;
  cost_per_bag: number;
  target_type: "POULTRY" | "FISH";
  payment_method: string;
  grand_subtotal: number;
  cash_paid: number;
  referance_no: string;
}

interface FeedContract {
  id: number;
  purchase_id: string;
  referance_no: string;
  supplier_id: number;
  supplier_name: string;
  date: string;
  month: string;
  bags: number;
  bag_weight_kg: number;
  cost_per_bag: number;
  target_type: "POULTRY" | "FISH" | string;
  payment_method?: string;
  grand_subtotal: number;
  cash_paid: number;
  carryover_paid: number;
  egg_settled: number;
  paid_amount: number;
  due_amount: number;
  has_egg_exchange: boolean;
  purchase_count?: number;
  purchases_list?: FeedContractPurchaseItem[];
}

interface SettlementRow {
  id: number;
  type: "FEED_EGG_SETTLEMENT" | "FEED_EGG_CARRYOVER";
  reference_no: string;
  supplier_id: number;
  supplier_name: string;
  date: string;
  month: string;
  amount: number;
  payment_method: string;
  note: string;
}

const MONTH_NAMES_BN = [
  "জানু",
  "ফেব্রু",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টে",
  "অক্টো",
  "নভে",
  "ডিসে",
];

const MONTH_NAMES_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function getUnitBangla(u: string) {
  if (u === "hali") return "হালি";
  if (u === "khacha") return "খাঁচা";
  return "পিস";
}

function getUnitMultiplier(u: string, trayCapacity = DEFAULT_EGG_TRAY_CAPACITY) {
  return getEggUnitMultiplier(u, trayCapacity);
}

function formatDdMmYy(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const parts = dateStr.slice(0, 10).split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}-${parts[1]}-${parts[0].slice(-2)}`;
}

function formatMonthDisplay(ym: string): string {
  if (!ym) return "সব মাস";
  const [y, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  if (idx >= 0 && idx < 12) {
    return `${MONTH_NAMES_FULL[idx]} ${y}`;
  }
  return ym;
}

function CustomMonthPicker({
  value,
  onChange,
  placeholder = "মাস নির্বাচন করুন",
  compact = false,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  compact?: boolean;
}) {
  const mounted = useIsMounted();
  const [open, setOpen] = useState(false);
  const currentYear = value ? parseInt(value.split("-")[0], 10) || new Date().getFullYear() : new Date().getFullYear();
  const [viewYear, setViewYear] = useState(currentYear);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; bottom: number; left: number; placement: "top" | "bottom" }>({
    top: 0,
    bottom: 0,
    left: 0,
    placement: "bottom",
  });

  useEffect(() => {
    if (!value) return;
    const y = parseInt(value.split("-")[0], 10);
    if (isNaN(y)) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setViewYear(y);
    });
    return () => {
      active = false;
    };
  }, [value]);

  const updatePos = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const popupWidth = 256;
    const popupHeight = 260;
    const spaceBelow = vh - rect.bottom;
    const spaceAbove = rect.top;
    const placement: "top" | "bottom" = spaceBelow < popupHeight && spaceAbove > spaceBelow ? "top" : "bottom";
    const safeLeft = Math.max(10, Math.min(rect.left, vw - popupWidth - 10));
    setCoords({
      top: rect.bottom + 6,
      bottom: vh - rect.top + 6,
      left: safeLeft,
      placement,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const handleOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (containerRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    const handleScrollOrResize = () => updatePos();
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open) updatePos();
          setOpen((o) => !o);
        }}
        className={`w-full ${
          compact ? "h-[38px]" : "h-[42px]"
        } px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] hover:border-emerald-600 text-xs font-bold text-slate-800 dark:text-white flex items-center justify-between gap-2 transition-colors cursor-pointer`}
      >
        <span className="truncate">{value ? formatMonthDisplay(value) : placeholder}</span>
        <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: "fixed",
              left: `${coords.left}px`,
              width: "256px",
              ...(coords.placement === "top"
                ? { bottom: `${coords.bottom}px` }
                : { top: `${coords.top}px` }),
              zIndex: 99999,
            }}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3 animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewYear((y) => y - 1)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-black text-slate-900 dark:text-white">{viewYear}</span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y + 1)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_NAMES_BN.map((bnName, i) => {
                const ym = `${viewYear}-${String(i + 1).padStart(2, "0")}`;
                const isSelected = value === ym;
                return (
                  <button
                    key={ym}
                    type="button"
                    onClick={() => {
                      onChange(ym);
                      setOpen(false);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#166534] text-white shadow-xs"
                        : "bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-800"
                    }`}
                  >
                    {bnName}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function FeedEggExchangePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [activeTab, setActiveTab] = useState<"deliveries" | "contracts" | "settlements">("deliveries");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [overview, setOverview] = useState<BarterOverview | null>(null);
  const [excessSuppliers, setExcessSuppliers] = useState<BarterOverview[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [deliveries, setDeliveries] = useState<DailyDelivery[]>([]);
  const [contracts, setContracts] = useState<FeedContract[]>([]);
  const [settlements, setSettlements] = useState<SettlementRow[]>([]);
  const [availableEggPieces, setAvailableEggPieces] = useState<number>(0);
  const [defaultEggPieceRate, setDefaultEggPieceRate] = useState<number>(12);
  const [trayCapacity, setTrayCapacity] = useState<number>(DEFAULT_EGG_TRAY_CAPACITY);
  const submitInFlightRef = useRef(false);

  // Daily Egg Exchange Add / Edit Modal State
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState<DailyDelivery | null>(null);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliverySupplierId, setDeliverySupplierId] = useState<string>("");
  const [deliveryUnit, setDeliveryUnit] = useState<"piece" | "hali" | "khacha">("khacha");
  const [deliveryQty, setDeliveryQty] = useState<string>("10");
  const [deliveryRate, setDeliveryRate] = useState<string>("360");
  const [deliveryDate, setDeliveryDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [deliveryMonth, setDeliveryMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [deductStock, setDeductStock] = useState<boolean>(true);
  const [deliveryNote, setDeliveryNote] = useState<string>("");
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  // Cash Settlement Modal for Excess Eggs
  const [settleTarget, setSettleTarget] = useState<BarterOverview | null>(null);
  const [settleAmount, setSettleAmount] = useState<string>("");
  const [settleMethod, setSettleMethod] = useState<string>("Cash");
  const [settleDate, setSettleDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [settleNote, setSettleNote] = useState<string>("");
  const [savingSettle, setSavingSettle] = useState(false);

  // Delete Delivery State
  const [deleteTarget, setDeleteTarget] = useState<DailyDelivery | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Feed Contract Edit / Delete State
  const [editingContract, setEditingContract] = useState<FeedContract | null>(null);
  const [selectedContractPurchaseId, setSelectedContractPurchaseId] = useState<number>(0);
  const [contractForm, setContractForm] = useState({
    category: "POULTRY" as "POULTRY" | "FISH",
    supplier_id: "",
    bags: "",
    bag_weight_kg: "50",
    cost_price: "",
    paid_amount: "0",
    payment_method: "Cash",
    date: "",
    note: "",
  });
  const [savingContract, setSavingContract] = useState(false);
  const [deleteContractTarget, setDeleteContractTarget] = useState<FeedContract | null>(null);
  const [deletingContract, setDeletingContract] = useState(false);

  const loadData = useCallback(async (suppId: string, month: string) => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (suppId && suppId !== "all") q.set("supplier_id", suppId);
      if (month) q.set("month", month);

      const res = await fetch(`/api/feed-egg-exchange?${q.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        setOverview(json.data.overview);
        setExcessSuppliers(json.data.excess_suppliers || []);
        setSuppliers(json.data.suppliers || []);
        setDeliveries(json.data.daily_deliveries || []);
        setContracts(json.data.feed_contracts || []);
        setSettlements(json.data.settlements || []);
        setAvailableEggPieces(Number(json.data.unified_egg_stock?.total_pieces || 0));
        setDefaultEggPieceRate(Number(json.data.unified_egg_stock?.sell_price || 12));
        setTrayCapacity(resolveEggTrayCapacityValue(json.data.unified_egg_stock?.tray_capacity));
      } else {
        toast.error(json.message || "ডাটা লোড করতে ব্যর্থ হয়েছে", "ত্রুটি");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setPage(1);
      void loadData(selectedSupplierId, selectedMonth);
    });
    return () => {
      active = false;
    };
  }, [selectedSupplierId, selectedMonth, loadData]);

  const handleUnitChangeInModal = (nextUnit: "piece" | "hali" | "khacha") => {
    setDeliveryUnit(nextUnit);
    const mult = getUnitMultiplier(nextUnit, trayCapacity);
    setDeliveryRate(String(Number((defaultEggPieceRate * mult).toFixed(2))));
  };

  const handleOpenDeliveryModal = () => {
    setEditingDelivery(null);
    const defSupp =
      selectedSupplierId !== "all"
        ? selectedSupplierId
        : suppliers[0]?.id
        ? String(suppliers[0].id)
        : "";
    setDeliverySupplierId(defSupp);
    setDeliveryUnit("khacha");
    setDeliveryQty("10");
    setDeliveryRate(String(Number((defaultEggPieceRate * trayCapacity).toFixed(2))));
    const today = new Date().toISOString().split("T")[0];
    setDeliveryDate(today);
    setDeliveryMonth(selectedMonth || today.slice(0, 7));
    setDeductStock(true);
    setDeliveryNote("");
    setIsDeliveryModalOpen(true);
  };

  const handleOpenEditDelivery = (d: DailyDelivery) => {
    if (!d.is_today) {
      toast.error("শুধুমাত্র আজকের ডিম বিনিময় এন্ট্রি সম্পাদনা করা যাবে!", "লকড");
      return;
    }
    setEditingDelivery(d);
    setDeliverySupplierId(String(d.supplier_id));
    setDeliveryUnit(d.unit);
    setDeliveryQty(String(d.qty));
    setDeliveryRate(String(d.rate));
    setDeliveryDate(d.date);
    setDeliveryMonth(d.month);
    setDeductStock(d.deducted_stock);
    setDeliveryNote(d.note || "");
    setIsDeliveryModalOpen(true);
  };

  const previewPieces = useMemo(() => {
    const q = parseFloat(deliveryQty || "0") || 0;
    return Math.round(q * getUnitMultiplier(deliveryUnit, trayCapacity));
  }, [deliveryQty, deliveryUnit, trayCapacity]);

  const previewTotalTaka = useMemo(() => {
    const q = parseFloat(deliveryQty || "0") || 0;
    const r = parseFloat(deliveryRate || "0") || 0;
    return Number((q * r).toFixed(2));
  }, [deliveryQty, deliveryRate]);

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverySupplierId) {
      toast.error("অনুগ্রহ করে সরবরাহকারী নির্বাচন করুন", "সতর্কতা");
      return;
    }
    if (previewPieces <= 0 || previewTotalTaka <= 0) {
      toast.error("ডিমের সঠিক পরিমাণ ও দর দিন", "সতর্কতা");
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      setSavingDelivery(true);
      const isEdit = Boolean(editingDelivery);
      const res = await fetch("/api/feed-egg-exchange", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingDelivery!.id } : {}),
          supplier_id: Number(deliverySupplierId),
          unit: deliveryUnit,
          qty: parseFloat(deliveryQty),
          rate: parseFloat(deliveryRate),
          date: deliveryDate,
          month: deliveryMonth,
          deduct_stock: deductStock,
          note: deliveryNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(
          json.message || (isEdit ? "ডিম বিনিময় হালনাগাদ হয়েছে!" : "দৈনিক ডিম বিনিময় সংরক্ষিত হয়েছে!"),
          "সফল"
        );
        setIsDeliveryModalOpen(false);
        setEditingDelivery(null);
        await loadData(selectedSupplierId, selectedMonth);
      } else {
        toast.error(json.message || "সংরক্ষণ করা যায়নি", "ব্যর্থ");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setSavingDelivery(false);
    }
  };

  const handleOpenSettleCash = (ov: BarterOverview) => {
    setSettleTarget(ov);
    setSettleAmount(String(ov.available_excess_taka));
    setSettleMethod("Cash");
    setSettleDate(new Date().toISOString().split("T")[0]);
    setSettleNote("");
  };

  const handleSaveSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const amt = parseFloat(settleAmount || "0");
    if (!amt || amt <= 0) {
      toast.error("সঠিক টাকার পরিমাণ লিখুন", "সতর্কতা");
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      setSavingSettle(true);
      const res = await fetch("/api/feed-egg-exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SETTLE_EXCESS_CASH",
          supplier_id: settleTarget.supplier_id,
          amount: amt,
          payment_method: settleMethod,
          date: settleDate,
          month: selectedMonth,
          note: settleNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(json.message || "অতিরিক্ত পাওনা আদায় সংরক্ষিত হয়েছে!", "সফল");
        setSettleTarget(null);
        await loadData(selectedSupplierId, selectedMonth);
      } else {
        toast.error(json.message || "সংরক্ষণ করা যায়নি", "ব্যর্থ");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setSavingSettle(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      setDeleting(true);
      const res = await fetch(`/api/feed-egg-exchange?id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(json.message || "ডিম বিনিময় রেকর্ড বাতিল হয়েছে!", "সফল");
        setDeleteTarget(null);
        await loadData(selectedSupplierId, selectedMonth);
      } else {
        toast.error(json.message || "বাতিল করা যায়নি", "ব্যর্থ");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setDeleting(false);
    }
  };

  const populateContractFormFromPurchase = (
    p: FeedContractPurchaseItem,
    supplierId: number
  ) => {
    setSelectedContractPurchaseId(p.id);
    setContractForm({
      category: p.target_type === "FISH" ? "FISH" : "POULTRY",
      supplier_id: String(supplierId),
      bags: String(p.bags),
      bag_weight_kg: String(p.bag_weight_kg || 50),
      cost_price: String(p.cost_per_bag || 0),
      paid_amount: String(p.cash_paid || 0),
      payment_method: p.payment_method || "Cash",
      date: p.date,
      note: "",
    });
  };

  const handleOpenEditContract = (c: FeedContract) => {
    setEditingContract(c);
    const firstP = c.purchases_list && c.purchases_list[0];
    if (firstP) {
      populateContractFormFromPurchase(firstP, c.supplier_id);
    } else {
      setSelectedContractPurchaseId(c.id);
      setContractForm({
        category: c.target_type === "FISH" ? "FISH" : "POULTRY",
        supplier_id: String(c.supplier_id),
        bags: String(c.bags),
        bag_weight_kg: String(c.bag_weight_kg || 50),
        cost_price: String(c.cost_per_bag || 0),
        paid_amount: String(c.cash_paid || 0),
        payment_method: c.payment_method || "Cash",
        date: c.date,
        note: "",
      });
    }
  };

  const handleSaveContractEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;
    const bagsNum = parseFloat(contractForm.bags);
    if (!bagsNum || bagsNum <= 0) {
      toast.error("সঠিক বস্তার পরিমাণ দিন", "সতর্কতা");
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      setSavingContract(true);
      const res = await fetch("/api/feed/stock-in", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedContractPurchaseId || editingContract.id,
          category: contractForm.category,
          supplier_id: Number(contractForm.supplier_id),
          unit: "bag",
          amount: bagsNum,
          bag_weight_kg: parseFloat(contractForm.bag_weight_kg) || 50,
          cost_price: parseFloat(contractForm.cost_price) || 0,
          paid_amount: parseFloat(contractForm.paid_amount) || 0,
          payment_method: contractForm.payment_method,
          date: contractForm.date,
          note: contractForm.note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(json.message || "ফিড চুক্তি সফলভাবে হালনাগাদ হয়েছে!", "সফল");
        setEditingContract(null);
        await loadData(selectedSupplierId, selectedMonth);
      } else {
        toast.error(json.message || "হালনাগাদ করা যায়নি", "ব্যর্থ");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setSavingContract(false);
    }
  };

  const handleAttemptDeleteContract = (c: FeedContract) => {
    if (c.has_egg_exchange) {
      toast.error(
        "এই ফিড ক্রয়/চুক্তির অধীনে ডিম বিনিময় এন্ট্রি বিদ্যমান থাকায় এটি মুছে ফেলা যাবে না!",
        "সতর্কতা"
      );
      return;
    }
    setDeleteContractTarget(c);
  };

  const handleConfirmDeleteContract = async () => {
    if (!deleteContractTarget || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      setDeletingContract(true);
      const res = await fetch(`/api/feed/stock-in?id=${deleteContractTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(json.message || "ফিড চুক্তি সফলভাবে মুছে ফেলা হয়েছে!", "সফল");
        setDeleteContractTarget(null);
        await loadData(selectedSupplierId, selectedMonth);
      } else {
        toast.error(json.message || "মুছে ফেলা যায়নি", "সতর্কতা");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "সার্ভার এরর"), "ত্রুটি");
    } finally {
      submitInFlightRef.current = false;
      setDeletingContract(false);
    }
  };

  const filteredDeliveries = useMemo(() => {
    let list = deliveries;
    if (selectedMonth) {
      list = list.filter((d) => !selectedMonth || d.month === selectedMonth);
    }
    if (!searchTerm.trim()) return list;
    const q = searchTerm.toLowerCase();
    return list.filter(
      (d) =>
        d.supplier_name.toLowerCase().includes(q) ||
        d.reference_no.toLowerCase().includes(q) ||
        d.date.includes(q) ||
        d.note.toLowerCase().includes(q)
    );
  }, [deliveries, selectedMonth, searchTerm]);

  const displayedDeliveries = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredDeliveries.slice(start, start + pageSize);
  }, [filteredDeliveries, page, pageSize]);

  const visibleExcessBanners = useMemo(() => {
    if (selectedSupplierId !== "all") {
      return overview && overview.available_excess_taka > 0 ? [overview] : [];
    }
    return excessSuppliers;
  }, [selectedSupplierId, overview, excessSuppliers]);

  if (loading && !overview) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-5 h-5 text-[#166534]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white m-0 leading-tight">
              ফিড ও ডিম বিনিময় হিসাব (Feed-for-Egg Barter)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
              মাসিক ফিড চুক্তির বিপরীতে দৈনিক ডিম (পিস, হালি, খাঁচা) দিয়ে শোধ ও অতিরিক্ত ডিম/টাকার সমন্বয়
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/feed"
            className="h-[38px] px-3.5 rounded-xl border border-[#cbd5e1] dark:border-[#334155] bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Boxes className="w-4 h-4 text-emerald-700" />
            <span>ফিড স্টক যোগ</span>
          </Link>
          <button
            type="button"
            onClick={handleOpenDeliveryModal}
            className="h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>দৈনিক ডিম বিনিময় এন্ট্রি</span>
          </button>
        </div>
      </div>

      {/* 2. EXCESS EGG / SURPLUS BANNER BOX */}
      {visibleExcessBanners.length > 0 && (
        <div className="space-y-2.5">
          {visibleExcessBanners.map((ex) => {
            const exTrays = Math.floor(ex.available_excess_eggs / trayCapacity);
            const exRem = ex.available_excess_eggs % trayCapacity;
            return (
              <div
                key={ex.supplier_id}
                className="rounded-2xl border-2 border-amber-400 dark:border-amber-600 bg-gradient-to-r from-amber-50 via-orange-50/80 to-emerald-50/70 dark:from-amber-950/60 dark:via-orange-950/40 dark:to-emerald-950/40 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-extrabold">
                        অতিরিক্ত ডিম প্রদত্ত (সাপ্লায়ারের কাছে পাওনা)
                      </span>
                      <Link
                        href={`/suppliers/${ex.supplier_id}`}
                        className="text-sm font-black text-slate-900 dark:text-white hover:underline"
                      >
                        {ex.supplier_name}
                        {ex.supplier_company ? ` (${ex.supplier_company})` : ""}
                      </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-200">
                        অতিরিক্ত ডিম:{" "}
                        <strong className="text-sm text-orange-700 dark:text-orange-300">
                          {ex.available_excess_eggs.toLocaleString("en-US")} পিস
                        </strong>{" "}
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          ({exTrays} খাঁচা + {exRem} পিস)
                        </span>
                      </span>
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">
                        অতিরিক্ত পাওনা টাকা:{" "}
                        <strong className="text-base font-black text-[#166534] dark:text-emerald-400">
                          {formatBdCurrency(ex.available_excess_taka)}
                        </strong>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 m-0">
                      সরবরাহকারী এই অতিরিক্ত টাকা নগদ/ব্যাংকে শোধ করতে পারবেন অথবা পরবর্তী মাসে নতুন ফিড নেওয়ার সময় স্বয়ংক্রিয়ভাবে বিল থেকে কেটে সমন্বয় হবে।
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenSettleCash(ex)}
                    className="h-[38px] px-3.5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                  >
                    <Banknote className="w-4 h-4" />
                    <span>নগদ/ব্যাংকে শোধ নিন</span>
                  </button>
                  <Link
                    href="/feed"
                    className="h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <span>পরবর্তী ফিডে সমন্বয়</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>মোট ফিড গ্রহণ ({selectedMonth || "সব মাস"})</span>
            <Boxes className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1.5">
            {formatBdCurrency(overview?.month_feed_bill || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {overview?.month_feed_bags || 0} বস্তা • সর্বমোট: {formatBdCurrency(overview?.total_feed_bill || 0)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>ডিম দিয়ে শোধ ({selectedMonth || "সব মাস"})</span>
            <Egg className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-black text-sky-700 dark:text-sky-400 mt-1.5">
            {formatBdCurrency(overview?.month_egg_value || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {(overview?.month_egg_pieces || 0).toLocaleString("en-US")} পিস (
            {Math.floor((overview?.month_egg_pieces || 0) / trayCapacity)} খাঁচা)
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>সাপ্লায়ার অবশিষ্ট বকেয়া</span>
            <Wallet className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1.5">
            {formatBdCurrency(overview?.net_remaining_due || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            চলতি মাসের বাকি: {formatBdCurrency(overview?.month_remaining_due || 0)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>অতিরিক্ত ডিম পাওনা</span>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1.5">
            {formatBdCurrency(overview?.available_excess_taka || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {(overview?.available_excess_eggs || 0).toLocaleString("en-US")} পিস অতিরিক্ত ডিম
          </div>
        </div>
      </div>

      {/* 4. Filter Bar: Supplier, Custom Month Picker, Tabs, Search */}
      <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="w-full sm:w-64">
              <CustomSelect
                options={[
                  { value: "all", label: "সকল সরবরাহকারী (All Suppliers)" },
                  ...suppliers.map((s) => ({
                    value: String(s.id),
                    label: s.name,
                    subLabel: `${s.company ? `${s.company} • ` : ""}${s.mobile}`,
                    badge:
                      s.available_excess_taka > 0
                        ? `পাওনা: ${formatBdCurrency(s.available_excess_taka)}`
                        : s.net_remaining_due > 0
                        ? `বকেয়া: ${formatBdCurrency(s.net_remaining_due)}`
                        : undefined,
                  })),
                ]}
                value={selectedSupplierId}
                onChange={(v) => setSelectedSupplierId(String(v))}
                placeholder="সরবরাহকারী নির্বাচন করুন"
                className="[&_button]:!min-h-[38px] [&_button]:!h-[38px]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <div className="w-44">
                <CustomMonthPicker
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  placeholder="মাস নির্বাচন করুন"
                  compact
                />
              </div>
              {selectedMonth && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth("")}
                  className="h-[38px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  সব মাস
                </button>
              )}
            </div>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="সার্চ করুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("deliveries")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              activeTab === "deliveries"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            }`}
          >
            দৈনিক ডিম বিনিময় তালিকা ({filteredDeliveries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("contracts")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              activeTab === "contracts"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            }`}
          >
            ফিড ক্রয় ও মাসিক চুক্তি ({contracts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("settlements")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              activeTab === "settlements"
                ? "bg-[#166534] text-white shadow-xs"
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            }`}
          >
            অতিরিক্ত পাওনা শোধ ও সমন্বয় ({settlements.length})
          </button>
        </div>
      </div>

      {/* 5. Main Table Container */}
      <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs overflow-hidden">
        {activeTab === "deliveries" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                    <th className="p-[10px] text-center w-10">ক্র:</th>
                    <th className="p-[10px]">তারিখ ও রেফারেন্স</th>
                    <th className="p-[10px]">সরবরাহকারী</th>
                    <th className="p-[10px] text-center">প্রদত্ত ডিম ও দর</th>
                    <th className="p-[10px] text-right">মোট টাকা পাবে</th>
                    <th className="p-[10px] text-right">আজকের পরিশোধ</th>
                    <th className="p-[10px] text-right">মোট শোধ (৳)</th>
                    <th className="p-[10px] text-right">মোট বাকি</th>
                    <th className="p-[10px]">মন্তব্য</th>
                    <th className="p-[10px] text-center w-24">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {displayedDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400 font-bold">
                        এই সময়কালে কোনো দৈনিক ডিম বিনিময় রেকর্ড নেই। &quot;দৈনিক ডিম বিনিময় এন্ট্রি&quot; বাটনে ক্লিক করে যোগ করুন।
                      </td>
                    </tr>
                  ) : (
                    displayedDeliveries.map((d, idx) => (
                      <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-[10px] text-center font-bold text-slate-400">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="p-[10px] whitespace-nowrap">
                          <div className="font-bold text-slate-800 dark:text-white">
                            {formatDdMmYy(d.date)}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">{d.reference_no}</div>
                        </td>
                        <td className="p-[10px]">
                          <Link
                            href={`/suppliers/${d.supplier_id}`}
                            className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline block"
                          >
                            {d.supplier_name}
                          </Link>
                          <div className="text-[10px] text-slate-400">
                            {d.supplier_company ? `${d.supplier_company}` : ""}
                            {d.supplier_mobile ? `${d.supplier_company ? " • " : ""}${d.supplier_mobile}` : ""}
                          </div>
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-bold text-sky-700 dark:text-sky-400">
                            {d.qty} {getUnitBangla(d.unit)} ({d.pieces.toLocaleString("en-US")} পিস)
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            @ ৳{d.rate.toFixed(2)}/{getUnitBangla(d.unit)} • মাস: {d.month}
                          </div>
                        </td>
                        <td className="p-[10px] text-right font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatBdCurrency(d.supplier_total_receivable)}
                        </td>
                        <td className="p-[10px] text-right font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                          {formatBdCurrency(d.today_paid)}
                        </td>
                        <td className="p-[10px] text-right font-black text-[#166534] dark:text-emerald-400 whitespace-nowrap">
                          {formatBdCurrency(d.cumulative_paid)}
                        </td>
                        <td className="p-[10px] text-right whitespace-nowrap">
                          {d.excess_credit > 0 ? (
                            <div>
                              <span className="font-black text-emerald-700 dark:text-emerald-400">
                                ৳ 0.00
                              </span>
                              <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                অতিরিক্ত পাওনা: {formatBdCurrency(d.excess_credit)}
                              </div>
                            </div>
                          ) : (
                            <span className="font-black text-rose-600 dark:text-rose-400">
                              {formatBdCurrency(d.remaining_due)}
                            </span>
                          )}
                        </td>
                        <td className="p-[10px] text-slate-500 max-w-[140px] truncate">
                          {d.note || "—"}
                        </td>
                        <td className="p-[10px] text-center">
                          {d.is_today ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditDelivery(d)}
                                className="w-7 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-600 border border-amber-200 dark:border-amber-800 flex items-center justify-center cursor-pointer transition-colors"
                                title="আজকের এন্ট্রি সম্পাদনা করুন"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(d)}
                                className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 text-rose-600 border border-rose-200 dark:border-rose-800 flex items-center justify-center cursor-pointer transition-colors"
                                title="আজকের এন্ট্রি বাতিল করুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span
                              title="পূর্ববর্তী তারিখের রেকর্ড পরিবর্তন করা যায় না"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-bold"
                            >
                              <Lock className="w-3 h-3" />
                              <span>লকড</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredDeliveries.length > 0 && (() => {
                  const filteredEggPaidTotal = filteredDeliveries.reduce((s, d) => s + d.today_paid, 0);
                  const latestPerSupplier = Array.from(
                    filteredDeliveries
                      .reduce((map, d) => {
                        if (!map.has(d.supplier_id)) map.set(d.supplier_id, d);
                        return map;
                      }, new Map<number, DailyDelivery>())
                      .values()
                  );
                  const filteredRemainingDueTotal = latestPerSupplier.reduce(
                    (s, d) => s + Math.max(0, d.remaining_due),
                    0
                  );

                  return (
                    <tfoot className="bg-emerald-50/70 dark:bg-emerald-950/40 border-t-2 border-[#166534] font-bold text-xs">
                      <tr>
                        <td colSpan={3} className="p-[10px] text-right text-slate-700 dark:text-slate-200">
                          মোট ডিম বিনিময়:
                        </td>
                        <td className="p-[10px] text-center font-black text-slate-900 dark:text-white">
                          {filteredDeliveries.reduce((s, d) => s + d.pieces, 0).toLocaleString("en-US")} পিস
                        </td>
                        <td className="p-[10px]" />
                        <td className="p-[10px] text-right font-black text-sky-700 dark:text-sky-400">
                          {formatBdCurrency(filteredEggPaidTotal)}
                        </td>
                        <td className="p-[10px] text-right font-black text-[#166534] dark:text-emerald-400">
                          {formatBdCurrency(filteredEggPaidTotal)}
                        </td>
                        <td className="p-[10px] text-right font-black text-rose-600 dark:text-rose-400">
                          {formatBdCurrency(filteredRemainingDueTotal)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  );
                })()}
              </table>
            </div>
            <Pagination
              currentPage={page}
              totalItems={filteredDeliveries.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[20, 50, 100, 200]}
            />
          </>
        )}

        {activeTab === "contracts" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                  <th className="p-[10px] text-center w-12">ক্র: নং</th>
                  <th className="p-[10px]">তারিখ ও রেফারেন্স</th>
                  <th className="p-[10px]">সরবরাহকারী</th>
                  <th className="p-[10px]">বিবরণ</th>
                  <th className="p-[10px] text-center">বস্তা</th>
                  <th className="p-[10px] text-right">মোট ফিড বিল</th>
                  <th className="p-[10px] text-right">পরিশোধ / সমন্বয়</th>
                  <th className="p-[10px] text-right">বকেয়া</th>
                  <th className="p-[10px] text-center w-24">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {contracts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400 font-bold">
                      কোনো ফিড ক্রয়ের রেকর্ড পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  contracts.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-[10px] text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="p-[10px] whitespace-nowrap">
                        <div className="font-bold text-slate-800 dark:text-white">
                          {formatDdMmYy(c.date)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">{c.purchase_id}</div>
                      </td>
                      <td className="p-[10px]">
                        <Link
                          href={`/suppliers/${c.supplier_id}`}
                          className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          {c.supplier_name}
                        </Link>
                      </td>
                      <td className="p-[10px] text-slate-700 dark:text-slate-300">{c.referance_no}</td>
                      <td className="p-[10px] text-center font-bold">{c.bags} বস্তা</td>
                      <td className="p-[10px] text-right font-bold whitespace-nowrap">
                        {formatBdCurrency(c.grand_subtotal)}
                      </td>
                      <td className="p-[10px] text-right whitespace-nowrap">
                        <div className="font-black text-emerald-700 dark:text-emerald-400">
                          {formatBdCurrency(c.paid_amount)}
                        </div>
                        {(c.egg_settled > 0 || c.cash_paid > 0 || c.carryover_paid > 0) && (
                          <div className="text-[10px] text-slate-500 font-medium">
                            {[
                              c.egg_settled > 0 ? `ডিম: ৳${c.egg_settled.toLocaleString("en-IN")}` : "",
                              c.cash_paid > 0 ? `নগদ: ৳${c.cash_paid.toLocaleString("en-IN")}` : "",
                              c.carryover_paid > 0 ? `সমন্বয়: ৳${c.carryover_paid.toLocaleString("en-IN")}` : "",
                            ]
                              .filter(Boolean)
                              .join(" • ")}
                          </div>
                        )}
                      </td>
                      <td className="p-[10px] text-right font-black text-rose-600 whitespace-nowrap">
                        {formatBdCurrency(c.due_amount)}
                      </td>
                      <td className="p-[10px] text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditContract(c)}
                            className="w-7 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-600 border border-amber-200 dark:border-amber-800 flex items-center justify-center cursor-pointer transition-colors"
                            title="ফিড চুক্তি সম্পাদনা করুন"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAttemptDeleteContract(c)}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                              c.has_egg_exchange
                                ? "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700"
                                : "bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 text-rose-600 border-rose-200 dark:border-rose-800"
                            }`}
                            title={
                              c.has_egg_exchange
                                ? "ডিম বিনিময় থাকায় মুছে ফেলা যাবে না"
                                : "ফিড চুক্তি মুছে ফেলুন"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "settlements" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                  <th className="p-[10px] text-center w-12">ক্র: নং</th>
                  <th className="p-[10px]">তারিখ ও রেফারেন্স</th>
                  <th className="p-[10px]">সরবরাহকারী</th>
                  <th className="p-[10px] text-center">সমন্বয়ের ধরণ</th>
                  <th className="p-[10px] text-right">টাকার পরিমাণ</th>
                  <th className="p-[10px]">বিবরণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {settlements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-bold">
                      কোনো অতিরিক্ত পাওনা শোধ বা সমন্বয়ের রেকর্ড নেই।
                    </td>
                  </tr>
                ) : (
                  settlements.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-[10px] text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="p-[10px] whitespace-nowrap">
                        <div className="font-bold text-slate-800 dark:text-white">
                          {formatDdMmYy(s.date)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">{s.reference_no}</div>
                      </td>
                      <td className="p-[10px]">
                        <Link
                          href={`/suppliers/${s.supplier_id}`}
                          className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          {s.supplier_name}
                        </Link>
                      </td>
                      <td className="p-[10px] text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.type === "FEED_EGG_CARRYOVER"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          }`}
                        >
                          {s.payment_method}
                        </span>
                      </td>
                      <td className="p-[10px] text-right font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatBdCurrency(s.amount)}
                      </td>
                      <td className="p-[10px] text-slate-700 dark:text-slate-300">{s.note || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Daily Egg Exchange Add / Edit Modal */}
      {isDeliveryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0f172a] rounded-[16px] shadow-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] max-h-[90vh] flex flex-col">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-white" />
                <div>
                  <h3 className="text-sm font-bold m-0 text-white">
                    {editingDelivery ? "দৈনিক ডিম বিনিময় সম্পাদনা" : "দৈনিক ডিম বিনিময় এন্ট্রি"}
                  </h3>
                  <p className="text-[11px] text-emerald-100 m-0">
                    পিস, হালি বা খাঁচায় ডিম দিয়ে ফিডের বিল শোধ করুন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsDeliveryModalOpen(false);
                  setEditingDelivery(null);
                }}
                className="w-[28px] h-[28px] rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
                {/* Supplier with + button */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    সরবরাহকারী নির্বাচন করুন <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <CustomSelect
                        options={suppliers.map((s) => ({
                          value: String(s.id),
                          label: s.name,
                          subLabel: `${s.company ? `${s.company} • ` : ""}${s.mobile}`,
                          badge:
                            s.net_remaining_due > 0
                              ? `বকেয়া: ${formatBdCurrency(s.net_remaining_due)}`
                              : s.available_excess_taka > 0
                              ? `অতিরিক্ত পাওনা: ${formatBdCurrency(s.available_excess_taka)}`
                              : undefined,
                        }))}
                        value={deliverySupplierId}
                        onChange={(v) => setDeliverySupplierId(String(v))}
                        placeholder="-- সরবরাহকারী বেছে নিন --"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsSupplierModalOpen(true)}
                      className="w-[42px] h-[42px] rounded-xl bg-[#166534] hover:bg-[#14532d] text-white flex items-center justify-center shrink-0 cursor-pointer"
                      title="নতুন সরবরাহকারী যোগ করুন"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>

                {/* Unit, Qty, Rate */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      একক <span className="text-red-500">*</span>
                    </label>
                    <CustomSelect
                      options={[
                        { value: "piece", label: "পিস (১)" },
                        { value: "hali", label: "হালি (৪ পিস)" },
                        { value: "khacha", label: `খাঁচা (${trayCapacity} পিস)` },
                      ]}
                      value={deliveryUnit}
                      onChange={(v) => handleUnitChangeInModal(v as "piece" | "hali" | "khacha")}
                      placeholder="একক"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পরিমাণ ({getUnitBangla(deliveryUnit)}) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      required
                      value={deliveryQty}
                      onChange={(e) => setDeliveryQty(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-black text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      দর / {getUnitBangla(deliveryUnit)} (৳) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      value={deliveryRate}
                      onChange={(e) => setDeliveryRate(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-black text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                </div>

                {/* Live Calculation Summary */}
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">মোট ডিম (পিস):</span>
                    <span className="font-black text-slate-900 dark:text-white">
                      {previewPieces.toLocaleString("en-US")} পিস{" "}
                      <span className="text-[10px] font-normal text-slate-500">
                        (বর্তমান স্টক: {availableEggPieces.toLocaleString("en-US")} পিস)
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1.5 border-t border-emerald-200 dark:border-emerald-800">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300">আজকের ডিমের মোট শোধ:</span>
                    <span className="text-base font-black text-[#166534] dark:text-emerald-400">
                      {formatBdCurrency(previewTotalTaka)}
                    </span>
                  </div>
                </div>

                {/* Date & Contract Month (Project-Standard Pickers) */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      প্রদানের তারিখ <span className="text-red-500">*</span>
                    </label>
                    <CustomDatePicker
                      value={deliveryDate}
                      onChange={(d) => {
                        setDeliveryDate(d);
                        if (d && d.length >= 7) setDeliveryMonth(d.slice(0, 7));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      চুক্তির মাস
                    </label>
                    <CustomMonthPicker
                      value={deliveryMonth}
                      onChange={setDeliveryMonth}
                      placeholder="মাস নির্বাচন করুন"
                    />
                  </div>
                </div>

                {/* Deduct from Egg Stock checkbox */}
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deductStock}
                    onChange={(e) => setDeductStock(e.target.checked)}
                    className="w-4 h-4 accent-[#166534]"
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    ডিমের স্টক থেকে স্বয়ংক্রিয়ভাবে {previewPieces.toLocaleString("en-US")} পিস বিয়োগ করুন
                  </span>
                </label>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মন্তব্য / নোট (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: সকালের ডেলিভারি"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsDeliveryModalOpen(false);
                    setEditingDelivery(null);
                  }}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingDelivery}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingDelivery ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{editingDelivery ? "পরিবর্তন সংরক্ষণ করুন" : "বিনিময় সংরক্ষণ করুন"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Feed Contract Modal */}
      {editingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0f172a] rounded-[16px] shadow-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] max-h-[90vh] flex flex-col">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2">
                <Boxes className="w-5 h-5 text-white" />
                <div>
                  <h3 className="text-sm font-bold m-0 text-white">ফিড ক্রয় / চুক্তি সম্পাদনা</h3>
                  <p className="text-[11px] text-emerald-100 m-0">{editingContract.purchase_id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingContract(null)}
                className="w-[28px] h-[28px] rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContractEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-3.5 text-xs">
                {editingContract.purchases_list && editingContract.purchases_list.length > 1 && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      এই মাসের কোন চালানটি সম্পাদনা করবেন? ({editingContract.purchases_list.length}টি চালান)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {editingContract.purchases_list.map((pi) => (
                        <button
                          key={pi.id}
                          type="button"
                          onClick={() => populateContractFormFromPurchase(pi, editingContract.supplier_id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                            selectedContractPurchaseId === pi.id
                              ? "bg-[#166534] text-white border-[#166534]"
                              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500"
                          }`}
                        >
                          {pi.purchase_id} • {pi.bags} বস্তা ({formatBdCurrency(pi.grand_subtotal)})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    সরবরাহকারী <span className="text-red-500">*</span>
                  </label>
                  <CustomSelect
                    options={suppliers.map((s) => ({
                      value: String(s.id),
                      label: s.name,
                      subLabel: `${s.company ? `${s.company} • ` : ""}${s.mobile}`,
                    }))}
                    value={contractForm.supplier_id}
                    onChange={(v) => setContractForm((f) => ({ ...f, supplier_id: String(v) }))}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পরিমাণ (বস্তা) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      required
                      value={contractForm.bags}
                      onChange={(e) => setContractForm((f) => ({ ...f, bags: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      বস্তার ওজন (কেজি)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={contractForm.bag_weight_kg}
                      onChange={(e) => setContractForm((f) => ({ ...f, bag_weight_kg: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      দর / বস্তা (৳)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={contractForm.cost_price}
                      onChange={(e) => setContractForm((f) => ({ ...f, cost_price: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-bold text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      নগদ পরিশোধ (৳)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={contractForm.paid_amount}
                      onChange={(e) => setContractForm((f) => ({ ...f, paid_amount: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      তারিখ
                    </label>
                    <CustomDatePicker
                      value={contractForm.date}
                      onChange={(d) => setContractForm((f) => ({ ...f, date: d }))}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between font-bold">
                  <span className="text-emerald-800 dark:text-emerald-300">নতুন মোট ফিড বিল:</span>
                  <span className="text-base text-[#166534] dark:text-emerald-400">
                    {formatBdCurrency(
                      (parseFloat(contractForm.bags) || 0) * (parseFloat(contractForm.cost_price) || 0)
                    )}
                  </span>
                </div>
              </div>

              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingContract(null)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingContract}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingContract ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>হালনাগাদ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Cash Settlement Modal for Excess Eggs */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0f172a] rounded-[16px] shadow-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] max-h-[90vh] flex flex-col">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2">
                <Banknote className="w-5 h-5 text-white" />
                <h3 className="text-sm font-bold m-0 text-white">অতিরিক্ত ডিমের পাওনা আদায়</h3>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="w-[28px] h-[28px] rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettlement} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
                  <div className="font-bold text-slate-800 dark:text-white">{settleTarget.supplier_name}</div>
                  <div className="flex justify-between">
                    <span className="text-amber-800 dark:text-amber-300">বর্তমান অতিরিক্ত পাওনা:</span>
                    <span className="font-black text-emerald-700 dark:text-emerald-400">
                      {formatBdCurrency(settleTarget.available_excess_taka)} ({settleTarget.available_excess_eggs} পিস)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    প্রাপ্ত টাকার পরিমাণ (৳) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={settleTarget.available_excess_taka}
                    step="any"
                    required
                    value={settleAmount}
                    onChange={(e) => setSettleAmount(e.target.value)}
                    className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] font-black text-emerald-700 dark:text-emerald-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">মাধ্যম</label>
                    <CustomSelect
                      options={[
                        { value: "Cash", label: "নগদ (Cash)" },
                        { value: "bKash", label: "বিকাশ (bKash)" },
                        { value: "Nagad", label: "নগদ (Nagad)" },
                        { value: "Bank", label: "ব্যাংক (Bank)" },
                      ]}
                      value={settleMethod}
                      onChange={(v) => setSettleMethod(String(v))}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">তারিখ</label>
                    <CustomDatePicker value={settleDate} onChange={setSettleDate} />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">মন্তব্য</label>
                  <input
                    type="text"
                    placeholder="যেমন: নগদে অতিরিক্ত ডিমের মূল্য শোধ"
                    value={settleNote}
                    onChange={(e) => setSettleNote(e.target.value)}
                    className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingSettle}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingSettle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>আদায় নিশ্চিত করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Supplier Modal */}
      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        onSupplierCreated={(created: SupplierData) => {
          setSuppliers((prev) => [
            {
              id: Number(created.id),
              supplier_id: created.supplier_id,
              name: created.name,
              company: created.company,
              mobile: created.mobile,
              purchase_payable_amount: created.purchase_payable_amount || 0,
              available_excess_taka: 0,
              available_excess_eggs: 0,
              net_remaining_due: 0,
            },
            ...prev.filter((s) => s.id !== Number(created.id)),
          ]);
          setDeliverySupplierId(String(created.id));
          toast.success(`সরবরাহকারী "${created.name}" যুক্ত হয়েছে!`, "সফল");
        }}
      />

      {/* Delete Delivery Confirmation */}
      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="ডিম বিনিময় এন্ট্রি বাতিল"
        warningMessage={
          deleteTarget
            ? `আপনি কি ${formatDdMmYy(deleteTarget.date)} তারিখের ${deleteTarget.supplier_name}-এর ${deleteTarget.pieces} পিস (${formatBdCurrency(deleteTarget.total_value)}) ডিম বিনিময় বাতিল করতে চান? বাতিল করলে ডিম স্টক ও সাপ্লায়ারের বকেয়া পূর্বের অবস্থায় ফিরে যাবে।`
            : ""
        }
        isLoading={deleting}
      />

      {/* Delete Feed Contract Confirmation */}
      <DeleteConfirmModal
        isOpen={!!deleteContractTarget}
        onClose={() => setDeleteContractTarget(null)}
        onConfirm={handleConfirmDeleteContract}
        title="ফিড ক্রয় / চুক্তি মুছে ফেলুন"
        warningMessage={
          deleteContractTarget
            ? `আপনি কি নিশ্চিতভাবে ${deleteContractTarget.supplier_name}-এর ${deleteContractTarget.purchase_id} (${deleteContractTarget.bags} বস্তা, ${formatBdCurrency(deleteContractTarget.grand_subtotal)}) ফিড চুক্তিটি মুছে ফেলতে চান?`
            : ""
        }
        isLoading={deletingContract}
      />
    </div>
  );
}
