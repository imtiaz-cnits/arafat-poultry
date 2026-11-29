"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Fish,
  X,
  Search,
  Loader2,
  Boxes,
  Scale,
  Activity,
  CheckCircle2,
  SlidersHorizontal,
  ShoppingCart,
} from "lucide-react";
import {
  useToast,
  Pagination,
  PageSkeleton,
  CustomSelect,
  CustomDatePicker,
} from "@/components/ui";

interface PondStockItem {
  id: number;
  batch_no: string;
  pond_id?: number;
  pond_name: string;
  species_id?: number;
  species_name: string;
  current_fish_count: number;
  fingerling_count: number;
  pona_fish?: number;
  medium_fish?: number;
  large_fish?: number;
  sold_medium_fish?: number;
  sold_large_fish?: number;
  sold_total_fish?: number;
  age_stage?: 1 | 2 | 3;
  age_stage_label?: string;
  age_display?: string;
  age_total_days?: number;
  latest_avg_weight_g: number;
  avg_weight_display?: string;
  estimated_biomass_kg: number;
  harvested_count?: number;
  harvested_kg: number;
  status: string;
  stocking_date: string;
  note?: string | null;
  clean_note?: string;
  init_weight_input?: string;
  manual_weight_input?: string;
}

export default function StockFishPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [batches, setBatches] = useState<PondStockItem[]>([]);
  const [ponds, setPonds] = useState<any[]>([]);
  const [speciesList, setSpeciesList] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Adjustment (সমন্বয়) Modal State
  const [adjustingItem, setAdjustingItem] = useState<PondStockItem | null>(null);
  const [savingAdjustment, setSavingAdjustment] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    pond_id: "",
    species_id: "",
    current_fish_count: "",
    fingerling_count: "",
    avg_weight_g: "",
    harvested_kg: "",
    stocking_date: "",
    note: "",
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/fish");
      const json = await res.json();
      if (json.status === "success" && json.data) {
        const allBatches: PondStockItem[] = json.data.batches || [];
        // Show Stage 2 (মাঝারি মাছ) & Stage 3 (বড় মাছ) per configured age stages
        const stageTwoAndThree = allBatches.filter((b) =>
          b.age_stage ? b.age_stage >= 2 : (b.age_total_days ?? 0) >= 45
        );
        setBatches(stageTwoAndThree);
        if (json.data.ponds) setPonds(json.data.ponds);
        if (json.data.species) setSpeciesList(json.data.species);
      }
    } catch (err: any) {
      console.error(err);
      toast.error("মাছের স্টক ডাটা লোড করতে ব্যর্থ হয়েছে", "ত্রুটি");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAdjustment = (item: PondStockItem) => {
    setAdjustingItem(item);
    setAdjustForm({
      pond_id: item.pond_id ? String(item.pond_id) : "",
      species_id: item.species_id ? String(item.species_id) : "",
      current_fish_count: String(item.current_fish_count ?? 0),
      fingerling_count: String(item.fingerling_count ?? 0),
      avg_weight_g: String(Math.round(item.latest_avg_weight_g || 0)),
      harvested_kg: String(item.harvested_kg ?? 0),
      stocking_date: item.stocking_date || new Date().toISOString().split("T")[0],
      note: item.clean_note !== undefined ? item.clean_note : (item.note || ""),
    });
  };

  const handleAdjustmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;

    try {
      setSavingAdjustment(true);
      const res = await fetch("/api/fish/batches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: adjustingItem.id,
          pond_id: adjustForm.pond_id ? Number(adjustForm.pond_id) : undefined,
          species_id: adjustForm.species_id ? Number(adjustForm.species_id) : undefined,
          current_fish_count: Math.max(0, Number(adjustForm.current_fish_count || 0)),
          fingerling_count: Math.max(0, Number(adjustForm.fingerling_count || 0)),
          avg_weight_g: adjustForm.avg_weight_g.trim(),
          harvested_kg: Math.max(0, Number(adjustForm.harvested_kg || 0)),
          stocking_date: adjustForm.stocking_date,
          note: adjustForm.note.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success("মাছের স্টক ও পুকুরের তথ্য সফলভাবে সমন্বয় করা হয়েছে!", "সফল");
        setAdjustingItem(null);
        await loadData();
      } else {
        toast.error(json.message || "সমন্বয় করা যায়নি", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setSavingAdjustment(false);
    }
  };

  const filtered = useMemo(() => {
    if (!searchTerm.trim()) return batches;
    const term = searchTerm.toLowerCase();
    return batches.filter(
      (b) =>
        b.pond_name.toLowerCase().includes(term) ||
        b.species_name.toLowerCase().includes(term) ||
        b.batch_no.toLowerCase().includes(term)
    );
  }, [batches, searchTerm]);

  const displayedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  // Aggregate stats (Stage 2 মাঝারি মাছ & Stage 3 বড় মাছ)
  let totalStockFish = 0;
  let mediumCount = 0;
  let largeCount = 0;
  let totalBiomassKg = 0;

  batches.forEach((b) => {
    const count = b.current_fish_count || 0;
    const stage = b.age_stage || ((b.age_total_days ?? 0) >= 120 ? 3 : (b.age_total_days ?? 0) >= 45 ? 2 : 1);
    totalStockFish += count;
    totalBiomassKg += Number(b.estimated_biomass_kg || 0);
    if (stage === 3) {
      largeCount += count;
    } else if (stage === 2) {
      mediumCount += count;
    }
  });

  if (loading && batches.length === 0) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
            <Fish className="w-6 h-6 text-[#166534]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white m-0 leading-tight">
              পুকুরভিত্তিক মাছের স্টক (Pond &amp; Fish Inventory)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
              মাছের হিসাব হতে প্রাপ্ত বিক্রয়যোগ্য মাঝারি ও বড় মাছের ডায়নামিক লাইভ স্টক, সমন্বয় ও সরাসরি বিক্রয়
            </p>
          </div>
        </div>
      </div>

      {/* 2. Four KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>সর্বমোট মাছের স্টক</span>
            <Fish className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-xl font-black text-[#166534] dark:text-emerald-400 mt-1">
            {totalStockFish.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">সকল পুকুরের মাঝারি ও বড় মাছের মোট সংখ্যা</div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>বড় মাছ</span>
            <Boxes className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-xl font-black text-orange-600 dark:text-orange-400 mt-1">
            {largeCount.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">৩য় ধাপ বিক্রয়যোগ্য বড় মাছ (১২০+ দিন)</div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>মাঝারি মাছ</span>
            <Scale className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-black text-sky-700 dark:text-sky-400 mt-1">
            {mediumCount.toLocaleString("en-US")} টি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">২য় ধাপ মাঝারি মাছ (৪৫ দিন - ১১৯ দিন)</div>
        </div>

        <div className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>সম্ভাব্য বায়োমাস</span>
            <Activity className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {totalBiomassKg.toLocaleString("en-US")} কেজি
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">পুকুরে বর্তমান মাছের সম্ভাব্য মোট ওজন</div>
        </div>
      </div>

      {/* 3. Search Bar */}
      <div className="bg-white dark:bg-[#0f172a] p-3 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="পুকুরের নাম, ব্যাচ বা মাছের জাত দিয়ে খুঁজুন..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          বিক্রয়যোগ্য পুকুর ব্যাচ:{" "}
          <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{filtered.length} টি</strong>
        </div>
      </div>

      {/* 4. Pond Fish Stock Table */}
      <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs overflow-hidden">
        {/* Desktop View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                <th className="text-center w-12 p-[10px]">ক্র: নং</th>
                <th className="p-[10px]">পুকুর ও মাছের জাত</th>
                <th className="text-center p-[10px]">মাঝারি মাছ</th>
                <th className="text-center p-[10px]">বড় মাছ</th>
                <th className="text-center p-[10px]">বর্তমান মাছ</th>
                <th className="text-center p-[10px]">বয়স</th>
                <th className="text-center p-[10px]">ওজন</th>
                <th className="text-center p-[10px]">সম্ভাব্য বায়োমাস</th>
                <th className="text-center p-[10px]">মোট আহরণ</th>
                <th className="text-center w-44 p-[10px]">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="text-center text-slate-400 p-[10px] py-10">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>মাছের স্টক ডাটা লোড হচ্ছে...</span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-slate-400 font-bold p-[10px] py-10">
                    বর্তমানে কোনো মাঝারি বা বড় মাছের পুকুর স্টকে নেই।
                  </td>
                </tr>
              ) : (
                displayedItems.map((item, idx) => {
                  const totalDays = item.age_total_days ?? 0;
                  const stage = item.age_stage || (totalDays >= 120 ? 3 : 2);
                  const liveFish = Number(item.current_fish_count ?? 0);
                  const mediumFish = item.medium_fish ?? (stage === 2 ? liveFish : 0);
                  const largeFish = item.large_fish ?? (stage === 3 ? liveFish : 0);
                  const soldMedium = Number(item.sold_medium_fish ?? 0);
                  const soldLarge = Number(item.sold_large_fish ?? 0);
                  const soldTotal = Number(item.sold_total_fish ?? soldMedium + soldLarge);
                  const stageLabel =
                    item.age_stage_label ||
                    (stage === 3 ? "৩য় ধাপ (বড় মাছ)" : "২য় ধাপ (মাঝারি)");
                  const weightDisplay =
                    item.avg_weight_display ||
                    (item.latest_avg_weight_g >= 1000
                      ? `${(item.latest_avg_weight_g / 1000).toFixed(2)} কেজি`
                      : `${Math.round(item.latest_avg_weight_g || 0)} গ্রাম`);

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
                          {item.pond_name}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-medium">
                            {item.batch_no}
                          </span>
                          <span className="text-[10px] text-slate-300 dark:text-slate-700">•</span>
                          <span className="whitespace-nowrap inline-flex items-center shrink-0 gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10.5px] font-bold shadow-2xs">
                            📅 মজুদ: {item.stocking_date}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span className="whitespace-nowrap inline-flex items-center shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold">
                            জাত: {item.species_name}
                          </span>
                        </div>
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-sky-700 dark:text-sky-400">
                          {mediumFish > 0 ? `${mediumFish.toLocaleString("en-US")} টি` : "0"}
                        </div>
                        {(soldMedium > 0 || mediumFish > 0) && (
                          <div className={`text-[10px] font-bold mt-0.5 ${soldMedium > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                            বিক্রি: {soldMedium.toLocaleString("en-US")} টি
                          </div>
                        )}
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-orange-600 dark:text-orange-400">
                          {largeFish > 0 ? `${largeFish.toLocaleString("en-US")} টি` : "0"}
                        </div>
                        {(soldLarge > 0 || largeFish > 0) && (
                          <div className={`text-[10px] font-bold mt-0.5 ${soldLarge > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                            বিক্রি: {soldLarge.toLocaleString("en-US")} টি
                          </div>
                        )}
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {liveFish.toLocaleString("en-US")} টি
                        </div>
                        <div className={`text-[10px] font-bold mt-0.5 ${soldTotal > 0 ? "text-sky-600 dark:text-sky-400" : "text-slate-400"}`}>
                          মোট বিক্রি: {soldTotal.toLocaleString("en-US")} টি
                        </div>
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {item.age_display || `${totalDays} দিন`}
                        </span>
                        <div className="text-[10px] text-slate-400 font-semibold">
                          {stageLabel}
                        </div>
                      </td>
                      <td className="text-center font-bold text-slate-700 dark:text-slate-300 p-[10px] whitespace-nowrap">
                        {weightDisplay}
                      </td>
                      <td className="text-center font-bold text-amber-700 dark:text-amber-400 p-[10px] whitespace-nowrap">
                        {item.estimated_biomass_kg.toLocaleString("en-US")} কেজি
                      </td>
                      <td className="text-center p-[10px] whitespace-nowrap">
                        <div className="font-bold text-sky-700 dark:text-sky-400">
                          {item.harvested_kg.toLocaleString("en-US")} কেজি
                        </div>
                        {Number(item.harvested_count || 0) > 0 && (
                          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            {Number(item.harvested_count).toLocaleString("en-US")} টি মাছ
                          </div>
                        )}
                      </td>
                      <td className="text-center p-[10px]">
                        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenAdjustment(item)}
                            className="h-[28px] px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                            title="স্টক সমন্বয় করুন"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>সমন্বয়</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push("/sales-portal?tab=FISH")}
                            className="h-[28px] px-2.5 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                            title="বিক্রয় পোর্টালে বিক্রি করুন"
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
              <span>মাছের স্টক ডাটা লোড হচ্ছে...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-400 font-bold">
              বর্তমানে কোনো মাঝারি বা বড় মাছের পুকুর স্টকে নেই।
            </div>
          ) : (
            displayedItems.map((item) => {
              const totalDays = item.age_total_days ?? 0;
              const stage = item.age_stage || (totalDays >= 120 ? 3 : 2);
              const liveFish = Number(item.current_fish_count ?? 0);
              const mediumFish = item.medium_fish ?? (stage === 2 ? liveFish : 0);
              const largeFish = item.large_fish ?? (stage === 3 ? liveFish : 0);

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {item.pond_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {item.batch_no} • জাত: {item.species_name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenAdjustment(item)}
                        className="h-7 px-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>সমন্বয়</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => router.push("/sales-portal?tab=FISH")}
                        className="h-7 px-2 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingCart className="w-3 h-3" />
                        <span>বিক্রি করুন</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">মাঝারি মাছ</span>
                      <span className="font-bold text-sky-700">
                        {mediumFish > 0 ? `${mediumFish} টি` : "0"}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">বড় মাছ</span>
                      <span className="font-bold text-orange-600">
                        {largeFish > 0 ? `${largeFish} টি` : "0"}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">ওজন</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {item.avg_weight_display || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span>
                      বর্তমান: <strong className="text-emerald-700">{liveFish} টি</strong> • বায়োমাস:{" "}
                      <strong className="text-amber-700">{item.estimated_biomass_kg} কেজি</strong>
                    </span>
                    <span>
                      আহরণ: <strong className="text-sky-700">{item.harvested_kg} কেজি</strong>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Controls */}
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
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-sm leading-tight text-white">
                    মাছের স্টক সমন্বয় (Adjust Fish Stock)
                  </h3>
                  <p className="text-[11px] text-emerald-100 font-normal">
                    এখানে সমন্বয় করলে মাছের হিসাব, স্টক ও বিক্রয় পোর্টাল সব জায়গায় আপডেট হবে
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

            <form onSubmit={handleAdjustmentSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পুকুর নির্বাচন
                    </label>
                    <CustomSelect
                      options={ponds.map((p) => ({
                        value: String(p.id),
                        label: p.pond_name,
                      }))}
                      value={adjustForm.pond_id}
                      onChange={(v) => setAdjustForm({ ...adjustForm, pond_id: String(v) })}
                      placeholder="পুকুর"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মাছের জাত
                    </label>
                    <CustomSelect
                      options={speciesList.map((s) => ({
                        value: String(s.id),
                        label: s.species_name,
                      }))}
                      value={adjustForm.species_id}
                      onChange={(v) => setAdjustForm({ ...adjustForm, species_id: String(v) })}
                      placeholder="মাছের জাত"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      বর্তমান মাছ (পিস) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={adjustForm.current_fish_count}
                      onChange={(e) => setAdjustForm({ ...adjustForm, current_fish_count: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 font-black"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পোনা এন্ট্রি (প্রারম্ভিক)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={adjustForm.fingerling_count}
                      onChange={(e) => setAdjustForm({ ...adjustForm, fingerling_count: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      গড় ওজন (গ্রাম)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={adjustForm.avg_weight_g}
                      onChange={(e) => setAdjustForm({ ...adjustForm, avg_weight_g: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মোট আহরণ (কেজি)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={adjustForm.harvested_kg}
                      onChange={(e) => setAdjustForm({ ...adjustForm, harvested_kg: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-sky-400 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মজুদের তারিখ
                    </label>
                    <CustomDatePicker
                      value={adjustForm.stocking_date}
                      onChange={(v) => setAdjustForm({ ...adjustForm, stocking_date: v })}
                      placeholder="তারিখ"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মন্তব্য / সমন্বয়ের কারণ
                  </label>
                  <input
                    type="text"
                    value={adjustForm.note}
                    onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                    placeholder="ঐচ্ছিক মন্তব্য লিখুন..."
                    className="w-full h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/80 px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAdjustingItem(null)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingAdjustment}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-60"
                >
                  {savingAdjustment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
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
