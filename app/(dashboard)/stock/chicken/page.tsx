"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Egg,
  X,
  Search,
  Home,
  Boxes,
  TrendingUp,
  Loader2,
  CheckCircle2,
  SlidersHorizontal,
  ShoppingCart,
} from "lucide-react";
import {
  useToast,
  Pagination,
  PageSkeleton,
  CustomDatePicker,
} from "@/components/ui";

interface ShedStockItem {
  id: number;
  flock_code: string;
  shed_name: string;
  breed: string;
  current_birds: number;
  current_birds_count?: number;
  initial_chicks_count?: number;
  chick_birds?: number;
  medium_birds?: number;
  adult_birds?: number;
  sold_medium_birds?: number;
  sold_large_birds?: number;
  sold_total_birds?: number;
  age_stage?: 1 | 2 | 3;
  age_stage_label?: string;
  avg_weight_display?: string;
  avg_weight_g?: number;
  mortality_count?: number;
  age_days?: number;
  age_total_days?: number;
  age_display?: string;
  daily_feed_rate_g?: number;
  status: string;
  housing_date?: string;
  note?: string | null;
  clean_note?: string;
  init_weight_input?: string;
  unit_price_input?: string;
  payment_method_input?: string;
  supplier_id_input?: string;
}

export default function StockChickenPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [flocks, setFlocks] = useState<ShedStockItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  // Adjustment (সমন্বয়) Modal State
  const [adjustingItem, setAdjustingItem] = useState<ShedStockItem | null>(null);
  const [savingAdjust, setSavingAdjust] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    shed_name: "",
    breed: "",
    current_birds: "",
    initial_chicks_count: "",
    housing_date: "",
    init_weight_g: "",
    note: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/egg/flocks", { cache: "no-store" });
      const json = await res.json();
      if (json.status === "success" && Array.isArray(json.data)) {
        const normalized: ShedStockItem[] = json.data
          .map((f: any) => ({
            ...f,
            current_birds: Number(f.current_birds ?? f.current_birds_count ?? 0),
            initial_chicks_count: Number(f.initial_chicks_count ?? 0),
          }))
          // Strict Rule: বাচ্চা মুরগি থাকবে না — Only Stage 2 (মাঝারি) & Stage 3 (বড় মুরগি) per configured age stages
          .filter((f: ShedStockItem) => (f.age_stage ? f.age_stage >= 2 : (f.age_total_days ?? 0) >= 45));

        setFlocks(normalized);
      }
    } catch (err: any) {
      console.error(err);
      toast.error("মুরগির স্টক ডাটা লোড করতে ব্যর্থ হয়েছে", "ত্রুটি");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAdjustModal = (item: ShedStockItem) => {
    setAdjustingItem(item);
    setAdjustForm({
      shed_name: item.shed_name || "",
      breed: item.breed || "",
      current_birds: String(item.current_birds ?? item.current_birds_count ?? 0),
      initial_chicks_count: String(item.initial_chicks_count ?? item.current_birds ?? 0),
      housing_date: item.housing_date || new Date().toISOString().split("T")[0],
      init_weight_g: item.init_weight_input || "",
      note: item.clean_note !== undefined ? item.clean_note : (item.note || ""),
    });
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;

    const nextCurrent = Math.max(0, Number(adjustForm.current_birds || 0));
    const nextInit = Math.max(0, Number(adjustForm.initial_chicks_count || 0));

    const composedNote = [
      adjustForm.note ? adjustForm.note.trim() : "",
      adjustForm.init_weight_g ? `ওজন: ${String(adjustForm.init_weight_g).replace(/g$/i, "").trim()}g` : "",
      adjustingItem.daily_feed_rate_g ? `খাবার: ${adjustingItem.daily_feed_rate_g}g/দিন` : "",
      adjustingItem.unit_price_input ? `দর: ${adjustingItem.unit_price_input}` : "",
      adjustingItem.payment_method_input ? `মাধ্যম: ${adjustingItem.payment_method_input}` : "",
      adjustingItem.supplier_id_input ? `সাপ্লায়ার: ${adjustingItem.supplier_id_input}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    try {
      setSavingAdjust(true);
      const res = await fetch(`/api/egg/flocks/${adjustingItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shed_name: adjustForm.shed_name.trim(),
          breed: adjustForm.breed.trim(),
          current_birds: nextCurrent,
          initial_chicks_count: nextInit,
          housing_date: adjustForm.housing_date,
          note: composedNote,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success("মুরগির স্টক ও শেডের হিসাব সফলভাবে সমন্বয় করা হয়েছে!", "সফল");
        setAdjustingItem(null);
        await loadData();
      } else {
        toast.error(json.message || "সমন্বয় করতে ব্যর্থ হয়েছে", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setSavingAdjust(false);
    }
  };

  const filtered = useMemo(() => {
    if (!searchTerm.trim()) return flocks;
    const term = searchTerm.toLowerCase();
    return flocks.filter(
      (f) =>
        f.shed_name.toLowerCase().includes(term) ||
        f.flock_code.toLowerCase().includes(term) ||
        f.breed.toLowerCase().includes(term)
    );
  }, [flocks, searchTerm]);

  const displayedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  // Aggregate stats (Strictly Adult & Medium only — No Chicks)
  let totalStockBirds = 0;
  let adultCount = 0;
  let growerCount = 0;

  flocks.forEach((f) => {
    const count = f.current_birds || 0;
    const stage = f.age_stage || ((f.age_total_days ?? 0) >= 120 ? 3 : (f.age_total_days ?? 0) >= 45 ? 2 : 1);
    if (stage === 3) {
      adultCount += count;
      totalStockBirds += count;
    } else if (stage === 2) {
      growerCount += count;
      totalStockBirds += count;
    }
  });

  if (loading && flocks.length === 0) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
            <Home className="w-6 h-6 text-[#166534]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white m-0 leading-tight">
              শেডভিত্তিক মুরগির স্টক (Shed-wise Poultry Stock)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
              মুরগির হিসাব হতে প্রাপ্ত মাঝারি মুরগি ও বড় মুরগির শেডভিত্তিক লাইভ স্টক, সমন্বয় ও সরাসরি বিক্রয়
            </p>
          </div>
        </div>
      </div>

      {/* 2. Three KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>সর্বমোট মুরগি স্টক</span>
            <Boxes className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-xl font-black text-[#166534] dark:text-emerald-400 mt-1">
            {totalStockBirds.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">সকল শেডের মাঝারি ও বড় মুরগির মোট সংখ্যা</div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>বড় মুরগি (Adult Layers)</span>
            <Egg className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-xl font-black text-orange-600 dark:text-orange-400 mt-1">
            {adultCount.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">প্রাপ্তবয়স্ক বড় মুরগি (১২০+ দিন / ৪+ মাস)</div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>মাঝারি মুরগি (Growers)</span>
            <TrendingUp className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-black text-sky-700 dark:text-sky-400 mt-1">
            {growerCount.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">বর্ধনশীল মাঝারি মুরগি (৪৫ দিন - ১১৯ দিন)</div>
        </div>
      </div>

      {/* 3. Search Bar */}
      <div className="bg-white dark:bg-[#0f172a] p-3 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="শেডের নাম, ব্যাচ কোড বা জাত দিয়ে খুঁজুন..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          বিক্রয়যোগ্য শেড সংখ্যা:{" "}
          <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{filtered.length} টি</strong>
        </div>
      </div>

      {/* 4. Shed Stock Table */}
      <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                <th className="text-center w-12 p-[10px]">ক্র: নং</th>
                <th className="p-[10px]">শেডের নাম ও ব্যাচ কোড</th>
                <th className="text-center p-[10px]">মাঝারি মুরগি</th>
                <th className="text-center p-[10px]">বড় মুরগি</th>
                <th className="text-center p-[10px]">বর্তমান মুরগি</th>
                <th className="text-center p-[10px]">বয়স</th>
                <th className="text-center p-[10px]">ওজন</th>
                <th className="text-center w-48 p-[10px]">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center text-slate-400 p-[10px] py-10">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>শেডের স্টক ডাটা লোড হচ্ছে...</span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-slate-400 font-bold p-[10px] py-10">
                    বর্তমানে কোনো মাঝারি বা বড় মুরগির শেড স্টকে নেই।
                  </td>
                </tr>
              ) : (
                displayedItems.map((item, idx) => {
                  const totalDays = item.age_total_days ?? 0;
                  const stage = item.age_stage || (totalDays >= 120 ? 3 : 2);
                  const mediumBirds = item.medium_birds ?? (stage === 2 ? item.current_birds : 0);
                  const adultBirds = item.adult_birds ?? (stage === 3 ? item.current_birds : 0);
                  const soldMedium = Number(item.sold_medium_birds ?? 0);
                  const soldLarge = Number(item.sold_large_birds ?? 0);
                  const soldTotal = Number(item.sold_total_birds ?? soldMedium + soldLarge);
                  const stageLabel =
                    item.age_stage_label ||
                    (stage === 3 ? "৩য় ধাপ (বড় মুরগি)" : "২য় ধাপ (মাঝারি)");
                  const weightDisplay = item.avg_weight_display || "—";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="text-center font-bold text-slate-400 p-[10px]">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="p-[10px]">
                        <div className="font-bold text-slate-900 dark:text-slate-100 text-xs break-words">
                          {item.shed_name}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-medium">
                            {item.flock_code}
                          </span>
                          <span className="text-[10px] text-slate-300 dark:text-slate-700">•</span>
                          <span className="whitespace-nowrap inline-flex items-center shrink-0 gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10.5px] font-bold shadow-2xs">
                            📅 আগমন: {item.housing_date || "—"}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span className="whitespace-nowrap inline-flex items-center shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold">
                            জাত: {item.breed}
                          </span>
                        </div>
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-sky-700 dark:text-sky-400">
                          {mediumBirds > 0 ? `${mediumBirds.toLocaleString("en-US")} টি` : "0"}
                        </div>
                        {(soldMedium > 0 || mediumBirds > 0) && (
                          <div className={`text-[10px] font-bold mt-0.5 ${soldMedium > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                            বিক্রি: {soldMedium.toLocaleString("en-US")} টি
                          </div>
                        )}
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-orange-600 dark:text-orange-400">
                          {adultBirds > 0 ? `${adultBirds.toLocaleString("en-US")} টি` : "0"}
                        </div>
                        {(soldLarge > 0 || adultBirds > 0) && (
                          <div className={`text-[10px] font-bold mt-0.5 ${soldLarge > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                            বিক্রি: {soldLarge.toLocaleString("en-US")} টি
                          </div>
                        )}
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {Number(item.current_birds ?? item.current_birds_count ?? 0).toLocaleString("en-US")} টি
                        </div>
                        <div className={`text-[10px] font-bold mt-0.5 ${soldTotal > 0 ? "text-sky-600 dark:text-sky-400" : "text-slate-400"}`}>
                          মোট বিক্রি: {soldTotal.toLocaleString("en-US")} টি
                        </div>
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {item.age_display || `${totalDays} দিন`}
                        </div>
                        <div className="text-[10px] text-slate-400 font-semibold">
                          {stageLabel}
                        </div>
                      </td>
                      <td className="text-center font-bold text-slate-700 dark:text-slate-300 p-[10px] whitespace-nowrap">
                        {weightDisplay}
                      </td>
                      <td className="text-center p-[10px]">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenAdjustModal(item)}
                            className="h-[28px] px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            title="স্টক সমন্বয় করুন"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>সমন্বয়</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => router.push("/sales-portal?tab=POULTRY")}
                            className="h-[28px] px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                            title="বিক্রয় পোর্টালে মুরগি বিক্রি করুন"
                          >
                            <ShoppingCart className="w-3 h-3" />
                            <span>বিক্রি করুন</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="md:hidden space-y-2.5 p-3">
          {loading ? (
            <div className="p-8 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
              <span>শেডের স্টক ডাটা লোড হচ্ছে...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-bold">
              বর্তমানে কোনো মাঝারি বা বড় মুরগির শেড স্টকে নেই।
            </div>
          ) : (
            displayedItems.map((item) => {
              const totalDays = item.age_total_days ?? 0;
              const stage = item.age_stage || (totalDays >= 120 ? 3 : 2);
              const mediumBirds = item.medium_birds ?? (stage === 2 ? item.current_birds : 0);
              const adultBirds = item.adult_birds ?? (stage === 3 ? item.current_birds : 0);
              const weightDisplay = item.avg_weight_display || "—";

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs flex items-center gap-1.5">
                        <Home className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>{item.shed_name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {item.flock_code} • জাত: {item.breed}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenAdjustModal(item)}
                        className="h-7 px-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>সমন্বয়</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => router.push("/sales-portal?tab=POULTRY")}
                        className="h-7 px-2 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingCart className="w-3 h-3" />
                        <span>বিক্রি করুন</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">মাঝারি মুরগি</span>
                      <span className="font-bold text-sky-700">
                        {mediumBirds > 0 ? `${mediumBirds} টি` : "0"}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">বড় মুরগি</span>
                      <span className="font-bold text-orange-600">
                        {adultBirds > 0 ? `${adultBirds} টি` : "0"}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">ওজন</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {weightDisplay}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span>
                      বর্তমান মুরগি: <strong className="text-emerald-700">{item.current_birds} টি</strong>
                    </span>
                    <span>
                      বয়স: <strong>{item.age_display}</strong>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <Pagination
          currentPage={currentPage}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          pageSizeOptions={[20, 50, 100, 200, 500]}
        />
      </div>

      {/* ADJUSTMENT (সমন্বয়) MODAL */}
      {adjustingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl border border-[#cbd5e1] dark:border-[#334155] w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-sm leading-tight text-white m-0">
                    মুরগির স্টক সমন্বয় (Adjust Poultry Stock)
                  </h3>
                  <p className="text-[11px] text-emerald-100 font-normal m-0">
                    সমন্বয় করলে মুরগির হিসাব, স্টক ও বিক্রয় পোর্টালে একসাথে আপডেট হবে
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingItem(null)}
                className="w-7 h-7 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      শেডের নাম <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={adjustForm.shed_name}
                      onChange={(e) => setAdjustForm({ ...adjustForm, shed_name: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মুরগির জাত <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={adjustForm.breed}
                      onChange={(e) => setAdjustForm({ ...adjustForm, breed: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      বর্তমান মুরগি (পিস) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={adjustForm.current_birds}
                      onChange={(e) => setAdjustForm({ ...adjustForm, current_birds: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs font-black text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      বাচ্চা এন্ট্রি (প্রারম্ভিক পিস) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={adjustForm.initial_chicks_count}
                      onChange={(e) => setAdjustForm({ ...adjustForm, initial_chicks_count: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      আগমনের তারিখ <span className="text-red-500">*</span>
                    </label>
                    <CustomDatePicker
                      value={adjustForm.housing_date}
                      onChange={(v) => setAdjustForm({ ...adjustForm, housing_date: v })}
                      placeholder="আগমনের তারিখ"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      প্রারম্ভিক গড় ওজন (গ্রাম)
                    </label>
                    <input
                      type="text"
                      value={adjustForm.init_weight_g}
                      onChange={(e) => setAdjustForm({ ...adjustForm, init_weight_g: e.target.value })}
                      placeholder="যেমন: 45"
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মন্তব্য / নোট
                  </label>
                  <input
                    type="text"
                    value={adjustForm.note}
                    onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                    placeholder="সমন্বয়ের কারণ বা নোট (ঐচ্ছিক)..."
                    className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-[#cbd5e1] dark:border-[#334155] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAdjustingItem(null)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingAdjust}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {savingAdjust ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>সমন্বয় সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
