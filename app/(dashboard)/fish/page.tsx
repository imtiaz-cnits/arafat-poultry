"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Fish,
  Search,
  Scale,
  DollarSign,
  Eye,
  Trash2,
  Pencil,
  Printer,
  X,
  Loader2,
  ShoppingCart,
  Calendar,
  Hash,
  FileText,
  Layers,
  AlertTriangle,
  Wallet,
} from "lucide-react";
import { formatBdCurrency } from "@/lib/utils";
import {
  CustomDatePicker,
  CustomSelect,
  useToast,
  Pagination,
  PageSkeleton,
} from "@/components/ui";

interface FishRecord {
  id: number;
  harvest_no: string;
  order_id?: number | null;
  order_no?: string | null;
  customer_id?: number | null;
  customer_name: string;
  customer_mobile?: string;
  due_amount?: number;
  customer_total_due?: number;
  date: string;
  fish_name: string;
  pond_name: string;
  age: string;
  weight: string;
  qty: number;
  unit: string;
  kg_equivalent: number;
  mon_equivalent: number;
  fish_count: number;
  rate: number;
  total_amount: number;
  note: string;
  is_manual_sale?: boolean;
}

const UNIT_OPTIONS = [
  { value: "Kg", label: "কেজি (Kg)" },
  { value: "Mon", label: "মণ (৪০ কেজি)" },
  { value: "Gram", label: "গ্রাম (Gram)" },
  { value: "Piece", label: "পিস (Piece)" },
];

function getUnitBangla(unit?: string): string {
  const u = (unit || "Kg").toLowerCase();
  if (u === "mon" || u === "মণ") return "মণ";
  if (u === "kg" || u === "কেজি") return "কেজি";
  if (u === "gram" || u === "গ্রাম") return "গ্রাম";
  if (u === "piece" || u === "pcs" || u === "পিস") return "পিস";
  return unit || "কেজি";
}

function normalizeUnitValue(unit?: string): string {
  const u = (unit || "Kg").toLowerCase();
  if (u === "mon" || u === "মণ") return "Mon";
  if (u === "kg" || u === "কেজি") return "Kg";
  if (u === "gram" || u === "গ্রাম") return "Gram";
  if (u === "piece" || u === "pcs" || u === "পিস") return "Piece";
  return "Kg";
}

export default function FishPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<FishRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Modals state
  const [viewRecord, setViewRecord] = useState<FishRecord | null>(null);
  const [editRecord, setEditRecord] = useState<FishRecord | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<FishRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  // Due Collection Modal state
  const [dueTarget, setDueTarget] = useState<FishRecord | null>(null);
  const [duePaidAmount, setDuePaidAmount] = useState("");
  const [dueDiscount, setDueDiscount] = useState("0");
  const [dueMethod, setDueMethod] = useState("Cash");
  const [dueTrxId, setDueTrxId] = useState("");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [dueNote, setDueNote] = useState("");
  const [collectingDue, setCollectingDue] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    fish_name: "",
    pond_name: "",
    age: "",
    weight: "",
    qty: "",
    unit: "Kg",
    rate: "",
    date: "",
    note: "",
  });

  const fetchFishData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fish", { cache: "no-store" });
      const json = await res.json();
      if (json.status === "success" && json.data) {
        setRecords(Array.isArray(json.data.fish_records) ? json.data.fish_records : []);
      } else {
        showToast(json.message || "মাছের হিসাব লোড করা যায়নি", "error");
      }
    } catch {
      showToast("সার্ভারের সাথে সংযোগ করতে ব্যর্থ হয়েছে", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchFishData();
    });
    return () => {
      active = false;
    };
  }, [fetchFishData]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (unitFilter !== "ALL" && normalizeUnitValue(r.unit) !== unitFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.fish_name.toLowerCase().includes(q) ||
        r.pond_name.toLowerCase().includes(q) ||
        r.harvest_no.toLowerCase().includes(q) ||
        r.customer_name.toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q) ||
        (r.note || "").toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, unitFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setPage(1);
    });
    return () => {
      active = false;
    };
  }, [searchQuery, unitFilter]);

  const paginatedRecords = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, page]);

  // Summary KPIs
  const kpis = useMemo(() => {
    const totalRecords = filteredRecords.length;
    const totalKg = filteredRecords.reduce((sum, r) => sum + Number(r.kg_equivalent || 0), 0);
    const totalMon = totalKg / 40;
    const totalPcs = filteredRecords.reduce((sum, r) => sum + Number(r.fish_count || 0), 0);
    const totalAmount = filteredRecords.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);
    return {
      totalRecords,
      totalKg: Number(totalKg.toFixed(2)),
      totalMon: Number(totalMon.toFixed(2)),
      totalPcs,
      totalAmount: Number(totalAmount.toFixed(2)),
    };
  }, [filteredRecords]);

  const openEditModal = (rec: FishRecord) => {
    setEditRecord(rec);
    setEditForm({
      fish_name: rec.fish_name,
      pond_name: rec.pond_name,
      age: rec.age === "—" ? "" : rec.age,
      weight: rec.weight === "—" ? "" : rec.weight,
      qty: String(rec.qty || ""),
      unit: normalizeUnitValue(rec.unit),
      rate: String(rec.rate || ""),
      date: rec.date || new Date().toISOString().split("T")[0],
      note: rec.note || "",
    });
  };

  const editPreview = useMemo(() => {
    const qtyNum = parseFloat(editForm.qty) || 0;
    const rateNum = parseFloat(editForm.rate) || 0;
    let kg = 0;
    if (editForm.unit === "Mon") kg = qtyNum * 40;
    else if (editForm.unit === "Kg") kg = qtyNum;
    else if (editForm.unit === "Gram") kg = qtyNum / 1000;
    const mon = kg / 40;
    const total = qtyNum * rateNum;
    return {
      kg: Number(kg.toFixed(3)),
      mon: Number(mon.toFixed(3)),
      total: Number(total.toFixed(2)),
    };
  }, [editForm.qty, editForm.rate, editForm.unit]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRecord) return;
    if (!editForm.fish_name.trim()) {
      showToast("মাছের নাম প্রদান করুন", "error");
      return;
    }
    const qtyNum = parseFloat(editForm.qty);
    if (!qtyNum || qtyNum <= 0) {
      showToast("সঠিক পরিমাণ প্রদান করুন", "error");
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/fish/harvest", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editRecord.id,
          fish_name: editForm.fish_name.trim(),
          pond_name: editForm.pond_name.trim() || "সাধারণ পুকুর",
          age: editForm.age.trim() || "—",
          weight: editForm.weight.trim() || "—",
          qty: qtyNum,
          unit: editForm.unit,
          rate: parseFloat(editForm.rate) || 0,
          date: editForm.date,
          note: editForm.note.trim(),
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "মাছের হিসাব হালনাগাদ হয়েছে!", "success");
        setEditRecord(null);
        setPage(1);
        await fetchFishData();
      } else {
        showToast(json.message || "হালনাগাদ করা যায়নি", "error");
      }
    } catch {
      showToast("সার্ভার ত্রুটি ঘটেছে", "error");
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteRecord || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/fish/harvest?id=${deleteRecord.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!", "success");
        setDeleteRecord(null);
        setPage(1);
        await fetchFishData();
      } else {
        showToast(json.message || "মুছে ফেলা যায়নি", "error");
      }
    } catch {
      showToast("সার্ভার ত্রুটি ঘটেছে", "error");
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handlePrintRecord = () => {
    window.print();
  };

  const openDueModal = (rec: FishRecord) => {
    setDueTarget(rec);
    setDuePaidAmount(String(rec.due_amount || 0));
    setDueDiscount("0");
    setDueMethod("Cash");
    setDueTrxId("");
    setDueDate(new Date().toISOString().split("T")[0]);
    setDueNote("");
  };

  const handleCollectDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueTarget || !dueTarget.customer_id) return;
    const paidNum = parseFloat(duePaidAmount || "0");
    const discNum = parseFloat(dueDiscount || "0") || 0;
    if (!paidNum || paidNum <= 0) {
      showToast("সঠিক জমার পরিমাণ লিখুন", "error");
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setCollectingDue(true);
    try {
      const res = await fetch("/api/customers/due-collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: dueTarget.customer_id,
          order_id: dueTarget.order_id || undefined,
          paid_amount: paidNum,
          discount_amount: discNum,
          payment_method: dueMethod,
          transaction_id: dueTrxId.trim() || undefined,
          due_collection_date: dueDate,
          note: dueNote.trim() || `মাছের হিসাব মেমো #${dueTarget.harvest_no} বকেয়া আদায়`,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast("বকেয়া সফলভাবে আদায় এবং কাস্টমার লেজারে সমন্বয় হয়েছে!", "success");
        setDueTarget(null);
        await fetchFishData();
      } else {
        showToast(json.message || "বকেয়া আদায় করা যায়নি", "error");
      }
    } catch {
      showToast("সার্ভার ত্রুটি ঘটেছে", "error");
    } finally {
      submitInFlightRef.current = false;
      setCollectingDue(false);
    }
  };

  if (loading && records.length === 0) {
    return <PageSkeleton />;
  }

  return (
    <>
    <div className="space-y-5 print:hidden">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-100 dark:border-slate-800 flex items-center justify-center shrink-0">
            <Fish className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white leading-tight">
              মাছের হিসাব
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              বিক্রয় পোর্টাল থেকে বিক্রিত মাছের তালিকা, মণ ও কেজি হিসাব এবং সম্পাদনা
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/sales-portal?tab=FISH"
            className="h-[38px] px-4 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>বিক্রয় পোর্টালে মাছ বিক্রি</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              মোট মাছের এন্ট্রি
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.totalRecords}
            <span className="text-xs font-medium text-slate-500 ml-1">টি</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              মোট ওজন (মণ ও কেজি)
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.totalMon.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            <span className="text-sm font-semibold text-sky-600 dark:text-sky-400 ml-1">মণ</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {kpis.totalKg.toLocaleString("en-IN", { maximumFractionDigits: 2 })} কেজি (৪০ কেজি = ১ মণ)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              মোট পিস হিসাব
            </span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Fish className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.totalPcs.toLocaleString("en-IN")}
            <span className="text-xs font-medium text-slate-500 ml-1">পিস</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              মোট বিক্রয় মূল্য
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatBdCurrency(kpis.totalAmount)}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="মাছের নাম, পুকুর, মেমো নং বা কাস্টমার খুঁজুন..."
            className="w-full h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {[
            { key: "ALL", label: "সব একক" },
            { key: "Mon", label: "মণ" },
            { key: "Kg", label: "কেজি" },
            { key: "Gram", label: "গ্রাম" },
            { key: "Piece", label: "পিস" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setUnitFilter(tab.key)}
              className={`h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                unitFilter === tab.key
                  ? "bg-[#166534] text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Fish Records Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="bg-[#166534] text-white text-xs font-semibold">
                <th className="py-3 px-3 w-12 text-center">ক্র:</th>
                <th className="py-3 px-3">তারিখ ও মেমো</th>
                <th className="py-3 px-3">কাস্টমারের নাম</th>
                <th className="py-3 px-3">মাছের নাম</th>
                <th className="py-3 px-3">পুকুরের নাম</th>
                <th className="py-3 px-3">বয়স</th>
                <th className="py-3 px-3">ওজন</th>
                <th className="py-3 px-3 text-right">পরিমাণ ও একক</th>
                <th className="py-3 px-3 text-right">দর (৳)</th>
                <th className="py-3 px-3 text-right">মোট মূল্য</th>
                <th className="py-3 px-3 text-center w-44">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Fish className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      কোনো মাছের হিসাব পাওয়া যায়নি
                    </p>
                    <p className="text-xs mt-1">
                      বিক্রয় পোর্টাল থেকে মাছ বিক্রি করলে তা স্বয়ংক্রিয়ভাবে এই টেবিলে যুক্ত হবে।
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((rec, idx) => {
                  const serial = (page - 1) * pageSize + idx + 1;
                  const unitBn = getUnitBangla(rec.unit);
                  const showWeightEq = rec.kg_equivalent > 0;
                  const hasDue = Boolean(rec.customer_id && Number(rec.due_amount || 0) > 0);
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3 text-center font-medium text-slate-500 dark:text-slate-400">
                        {serial}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {rec.date}
                        </div>
                        {rec.order_id ? (
                          <Link
                            href={`/invoices/${rec.order_id}`}
                            className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline font-bold inline-block"
                            title="মেমো / ইনভয়েস দেখুন"
                          >
                            #{rec.order_no || rec.harvest_no}
                          </Link>
                        ) : (
                          <div className="text-[11px] text-slate-400 font-medium">
                            #{rec.harvest_no}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {rec.customer_id ? (
                          <Link
                            href={`/customers/${rec.customer_id}`}
                            className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline block"
                            title="কাস্টমারের প্রোফাইল ও লেজার দেখুন"
                          >
                            {rec.customer_name}
                          </Link>
                        ) : (
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            {rec.customer_name || "নগদ কাস্টমার"}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          {rec.customer_mobile && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {rec.customer_mobile}
                            </span>
                          )}
                          {hasDue && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                              বকেয়া: {formatBdCurrency(rec.due_amount || 0)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {rec.fish_name}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                          {rec.pond_name}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        {rec.age || "—"}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        {rec.weight || "—"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {Number(rec.qty).toLocaleString("en-IN", { maximumFractionDigits: 3 })}{" "}
                          <span className="text-emerald-700 dark:text-emerald-400">{unitBn}</span>
                        </div>
                        {showWeightEq && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {rec.kg_equivalent} কেজি • {rec.mon_equivalent} মণ
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-700 dark:text-slate-300">
                        {formatBdCurrency(rec.rate)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatBdCurrency(rec.total_amount)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                          {hasDue && (
                            <button
                              type="button"
                              onClick={() => openDueModal(rec)}
                              title="বকেয়া আদায় করুন"
                              className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 transition-colors shadow-xs cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>বকেয়া</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewRecord(rec)}
                            title="কুইক ভিউ"
                            className="w-8 h-8 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 text-sky-600 dark:text-sky-400 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            title="সম্পাদনা"
                            className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteRecord(rec)}
                            title="মুছে ফেলুন"
                            className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/60 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {paginatedRecords.length === 0 ? (
            <div className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
              <Fish className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
              <p className="font-semibold text-sm">কোনো মাছের হিসাব পাওয়া যায়নি</p>
            </div>
          ) : (
            paginatedRecords.map((rec) => (
              <div key={rec.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-base">
                      {rec.fish_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                      <span>{rec.date}</span>
                      <span>•</span>
                      {rec.order_id ? (
                        <Link
                          href={`/invoices/${rec.order_id}`}
                          className="text-sky-600 dark:text-sky-400 hover:underline font-bold"
                        >
                          #{rec.order_no || rec.harvest_no}
                        </Link>
                      ) : (
                        <span className="text-slate-400 font-medium">#{rec.harvest_no}</span>
                      )}
                      <span>•</span>
                      {rec.customer_id ? (
                        <Link
                          href={`/customers/${rec.customer_id}`}
                          className="text-emerald-700 dark:text-emerald-400 hover:underline font-bold"
                        >
                          {rec.customer_name}
                        </Link>
                      ) : (
                        <span>{rec.customer_name}</span>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                    {rec.pond_name}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl">
                  <div>
                    <span className="text-slate-500">বয়স:</span>{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rec.age || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">ওজন:</span>{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rec.weight || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">পরিমাণ:</span>{" "}
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {rec.qty} {getUnitBangla(rec.unit)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">মোট:</span>{" "}
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {formatBdCurrency(rec.total_amount)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                  {rec.customer_id && Number(rec.due_amount || 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => openDueModal(rec)}
                      className="h-8 px-3 rounded-lg bg-amber-500 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Wallet className="w-3.5 h-3.5" /> বকেয়া আদায়
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewRecord(rec)}
                    className="h-8 px-3 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 text-xs font-semibold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> ভিউ
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rec)}
                    className="h-8 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" /> এডিট
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteRecord(rec)}
                    className="h-8 px-3 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> ডিলিট
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {filteredRecords.length > pageSize && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800">
            <Pagination
              currentPage={page}
              totalItems={filteredRecords.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Quick View Modal (Screen) */}
      {viewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#166534] to-[#15803d] px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-white">
                <Fish className="w-5 h-5" />
                <div>
                  <h2 className="text-base font-bold leading-tight">মাছের হিসাব বিবরণী</h2>
                  <p className="text-xs text-emerald-100">মেমো #{viewRecord.harvest_no}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="w-8 h-8 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    মাছের নাম
                  </span>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.fish_name}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    পুকুরের নাম
                  </span>
                  <div className="text-sm font-bold text-sky-700 dark:text-sky-400 mt-0.5">
                    {viewRecord.pond_name}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    বয়স
                  </span>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {viewRecord.age || "—"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    ওজন (গড়/সাইজ)
                  </span>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {viewRecord.weight || "—"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> তারিখ
                  </span>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {viewRecord.date}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Hash className="w-3 h-3" /> ক্রেতা
                  </span>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {viewRecord.customer_name || "নগদ কাস্টমার"}
                  </div>
                </div>
              </div>

              {/* Quantity & Financial Summary */}
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">পরিমাণ ও একক:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {viewRecord.qty} {getUnitBangla(viewRecord.unit)}
                  </span>
                </div>
                {viewRecord.kg_equivalent > 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>ওজন সমতুল্য:</span>
                    <span className="font-semibold text-sky-700 dark:text-sky-400">
                      {viewRecord.kg_equivalent} কেজি = {viewRecord.mon_equivalent} মণ
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">একক দর:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatBdCurrency(viewRecord.rate)} / {getUnitBangla(viewRecord.unit)}
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-white">মোট বিক্রয় মূল্য:</span>
                  <span className="text-lg font-extrabold text-[#166534] dark:text-emerald-400">
                    {formatBdCurrency(viewRecord.total_amount)}
                  </span>
                </div>
              </div>

              {viewRecord.note && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                    <FileText className="w-3 h-3" /> মন্তব্য
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{viewRecord.note}</p>
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-sm font-semibold transition-colors"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={handlePrintRecord}
                className="h-[38px] px-4 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-4 h-4" /> প্রিন্ট
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#166534] to-[#15803d] px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-white">
                <Pencil className="w-5 h-5" />
                <div>
                  <h2 className="text-base font-bold leading-tight">মাছের হিসাব সম্পাদনা</h2>
                  <p className="text-xs text-emerald-100">মেমো #{editRecord.harvest_no}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditRecord(null)}
                className="w-8 h-8 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      মাছের নাম <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.fish_name}
                      onChange={(e) => setEditForm((f) => ({ ...f, fish_name: e.target.value }))}
                      placeholder="যেমন: রুই, পাঙ্গাশ, তেলাপিয়া"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      পুকুরের নাম
                    </label>
                    <input
                      type="text"
                      value={editForm.pond_name}
                      onChange={(e) => setEditForm((f) => ({ ...f, pond_name: e.target.value }))}
                      placeholder="যেমন: পুকুর ১"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      বয়স
                    </label>
                    <input
                      type="text"
                      value={editForm.age}
                      onChange={(e) => setEditForm((f) => ({ ...f, age: e.target.value }))}
                      placeholder="যেমন: ৪ মাস ১৫ দিন"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      ওজন (গড়/সাইজ)
                    </label>
                    <input
                      type="text"
                      value={editForm.weight}
                      onChange={(e) => setEditForm((f) => ({ ...f, weight: e.target.value }))}
                      placeholder="যেমন: ১.২ কেজি / ৮০০ গ্রাম"
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      পরিমাণ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.001"
                      required
                      value={editForm.qty}
                      onChange={(e) => setEditForm((f) => ({ ...f, qty: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      একক <span className="text-red-500">*</span>
                    </label>
                    <CustomSelect
                      value={editForm.unit}
                      onChange={(val) => setEditForm((f) => ({ ...f, unit: String(val) }))}
                      options={UNIT_OPTIONS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      দর (৳ / {getUnitBangla(editForm.unit)})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={editForm.rate}
                      onChange={(e) => setEditForm((f) => ({ ...f, rate: e.target.value }))}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      তারিখ
                    </label>
                    <CustomDatePicker
                      value={editForm.date}
                      onChange={(val) => setEditForm((f) => ({ ...f, date: val }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    মন্তব্য
                  </label>
                  <input
                    type="text"
                    value={editForm.note}
                    onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))}
                    placeholder="অতিরিক্ত মন্তব্য (ঐচ্ছিক)"
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                {/* Live Calculation Summary */}
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-700 dark:text-slate-300">
                    {editForm.unit !== "Piece" ? (
                      <>
                        সমতুল্য ওজন:{" "}
                        <span className="font-bold text-sky-700 dark:text-sky-400">
                          {editPreview.kg} কেজি
                        </span>{" "}
                        /{" "}
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {editPreview.mon} মণ
                        </span>
                      </>
                    ) : (
                      <span>একক: পিস</span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-[#166534] dark:text-emerald-400">
                    মোট: {formatBdCurrency(editPreview.total)}
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditRecord(null)}
                  disabled={submitting}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Due Collection Modal */}
      {dueTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:hidden">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="bg-gradient-to-r from-[#166534] to-[#15803d] px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-white">
                <Wallet className="w-5 h-5" />
                <div>
                  <h2 className="text-base font-bold leading-tight">বকেয়া আদায় (Due Collect)</h2>
                  <p className="text-xs text-emerald-100">
                    {dueTarget.customer_name} • মেমো #{dueTarget.order_no || dueTarget.harvest_no}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDueTarget(null)}
                className="w-8 h-8 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCollectDue} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">এই মেমোর বকেয়া:</span>
                    <span className="font-black text-rose-600 dark:text-rose-400 text-sm">
                      {formatBdCurrency(dueTarget.due_amount || 0)}
                    </span>
                  </div>
                  {(dueTarget.customer_total_due || 0) > 0 && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">কাস্টমারের সর্বমোট বকেয়া:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {formatBdCurrency(dueTarget.customer_total_due || 0)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      জমার পরিমাণ (৳) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      required
                      value={duePaidAmount}
                      onChange={(e) => setDuePaidAmount(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-black text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      ছাড় / ডিসকাউন্ট (৳)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={dueDiscount}
                      onChange={(e) => setDueDiscount(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পেমেন্ট মাধ্যম
                    </label>
                    <CustomSelect
                      value={dueMethod}
                      onChange={(val) => setDueMethod(String(val))}
                      options={[
                        { value: "Cash", label: "নগদ (Cash)" },
                        { value: "bKash", label: "বিকাশ (bKash)" },
                        { value: "Nagad", label: "নগদ (Nagad)" },
                        { value: "Bank", label: "ব্যাংক (Bank)" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      তারিখ
                    </label>
                    <CustomDatePicker value={dueDate} onChange={setDueDate} />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ট্রানজেকশন আইডি / মন্তব্য (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={dueNote}
                    onChange={(e) => setDueNote(e.target.value)}
                    placeholder="মন্তব্য বা রেফারেন্স লিখুন..."
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setDueTarget(null)}
                  disabled={collectingDue}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={collectingDue}
                  className="h-[38px] px-5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {collectingDue && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>বকেয়া আদায় সংরক্ষণ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="bg-gradient-to-r from-[#166534] to-[#15803d] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-bold">
                <AlertTriangle className="w-5 h-5 text-amber-300" />
                <span>রেকর্ড মুছে ফেলার নিশ্চিতকরণ</span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteRecord(null)}
                className="w-8 h-8 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              <p>
                আপনি কি নিশ্চিতভাবে{" "}
                <span className="font-bold text-slate-900 dark:text-white">
                  {deleteRecord.fish_name} ({deleteRecord.pond_name})
                </span>{" "}
                এর হিসাব রেকর্ডটি (মেমো #{deleteRecord.harvest_no}) মুছে ফেলতে চান?
              </p>
              <p className="text-xs text-red-600 dark:text-red-400">
                এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteRecord(null)}
                disabled={submitting}
                className="h-[38px] px-4 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>হ্যাঁ, মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

      {/* Dedicated Full-Page Print Voucher for Fish Record (Matches Project Standard Print Design) */}
      {viewRecord && (
        <div id="fishPrintVoucher" className="hidden print:flex flex-col justify-between min-h-[268mm] w-full bg-white text-black p-2">
          <div className="space-y-5">
            {/* Company / Project Title Header */}
            <div className="text-center pb-3 border-b-2 border-slate-800">
              <div className="flex justify-center mb-1.5">
                <Image
                  src="/logo1.png"
                  alt="Arafat Poultry & Fisheries"
                  width={48}
                  height={48}
                  className="w-12 h-12 object-contain"
                />
              </div>
              <h1 className="text-2xl font-black tracking-wider uppercase text-emerald-900">
                ARAFAT POULTRY &amp; FISHERIES
              </h1>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                গুণগত মানসম্মত পণ্য ও বিশ্বস্ত সেবা
              </p>
              <p className="text-[11px] text-slate-500">
                Poultry Feed, Egg Sales &amp; Fish Farming | Mobile: 01975-703216, 01715-842083
              </p>
              <div className="inline-block mt-2 px-3.5 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs uppercase tracking-wider rounded">
                মাছের হিসাব বিবরণী / বিক্রয় ভাউচার
              </div>
            </div>

            {/* Voucher Meta Details */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <div className="text-slate-600">
                  মেমো / রেফারেন্স নং:{" "}
                  <strong className="text-slate-900 font-mono">#{viewRecord.harvest_no}</strong>
                </div>
                <div className="text-slate-600">
                  তারিখ:{" "}
                  <strong className="text-slate-900">{viewRecord.date}</strong>
                </div>
              </div>
              <div className="text-right space-y-1">
                <div className="text-slate-600">
                  ক্রেতার নাম:{" "}
                  <strong className="text-slate-900">
                    {viewRecord.customer_name || "নগদ কাস্টমার"}
                  </strong>
                </div>
                <div className="text-slate-600">
                  পুকুরের নাম:{" "}
                  <strong className="text-slate-900">{viewRecord.pond_name}</strong>
                </div>
              </div>
            </div>

            {/* Structured Data Table */}
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800">
                    <th className="text-center p-2.5 border-r border-slate-200 w-10">ক্র:</th>
                    <th className="p-2.5 border-r border-slate-200">মাছের নাম</th>
                    <th className="p-2.5 border-r border-slate-200">পুকুরের নাম</th>
                    <th className="text-center p-2.5 border-r border-slate-200">বয়স</th>
                    <th className="text-center p-2.5 border-r border-slate-200">ওজন</th>
                    <th className="text-center p-2.5 border-r border-slate-200">পরিমাণ ও একক</th>
                    <th className="text-right p-2.5 border-r border-slate-200">দর (৳)</th>
                    <th className="text-right p-2.5">মোট মূল্য (৳)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="text-center p-2.5 border-r border-slate-200">1</td>
                    <td className="p-2.5 font-bold text-slate-900 border-r border-slate-200">
                      {viewRecord.fish_name}
                    </td>
                    <td className="p-2.5 border-r border-slate-200">{viewRecord.pond_name}</td>
                    <td className="text-center p-2.5 border-r border-slate-200">
                      {viewRecord.age || "—"}
                    </td>
                    <td className="text-center p-2.5 border-r border-slate-200">
                      {viewRecord.weight || "—"}
                    </td>
                    <td className="text-center p-2.5 border-r border-slate-200">
                      <div className="font-bold">
                        {viewRecord.qty} {getUnitBangla(viewRecord.unit)}
                      </div>
                      {viewRecord.kg_equivalent > 0 && (
                        <div className="text-[10px] text-slate-500">
                          ({viewRecord.kg_equivalent} কেজি / {viewRecord.mon_equivalent} মণ)
                        </div>
                      )}
                    </td>
                    <td className="text-right p-2.5 border-r border-slate-200">
                      {formatBdCurrency(viewRecord.rate)}
                    </td>
                    <td className="text-right p-2.5 font-bold text-emerald-900">
                      {formatBdCurrency(viewRecord.total_amount)}
                    </td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50 font-bold border-t-2 border-slate-300">
                  <tr>
                    <td colSpan={5} className="p-2.5 text-right text-slate-700">
                      সর্বমোট হিসাব:
                    </td>
                    <td className="p-2.5 text-center text-slate-900">
                      {viewRecord.qty} {getUnitBangla(viewRecord.unit)}
                    </td>
                    <td className="p-2.5 text-right text-slate-700">মোট টাকা:</td>
                    <td className="p-2.5 text-right text-emerald-900 font-black">
                      {formatBdCurrency(viewRecord.total_amount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {viewRecord.note && (
              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 text-xs">
                <span className="font-bold text-slate-700">মন্তব্য: </span>
                <span className="text-slate-700">{viewRecord.note}</span>
              </div>
            )}
          </div>

          {/* Bottom-Pinned Signatures & Footer */}
          <div className="mt-auto pt-8 break-inside-avoid">
            <div className="flex justify-between items-end text-[11px] font-semibold text-black gap-4 mb-3 px-4">
              <div className="w-40 text-center border-t border-dotted border-black pt-1">
                ক্রেতার স্বাক্ষর
              </div>
              <div className="w-40 text-center border-t border-dotted border-black pt-1">
                প্রস্তুতকারীর স্বাক্ষর
              </div>
              <div className="w-40 text-center border-t border-dotted border-black pt-1">
                অনুমোদনকারীর স্বাক্ষর
              </div>
            </div>
            <div className="text-center text-[9px] text-slate-500 pt-1 border-t border-slate-300">
              © {new Date().getFullYear()} ARAFAT POULTRY &amp; FISHERIES | Software By: CodeNext IT
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10px !important;
          }
          header, aside, nav, footer, .dashboard-header, [data-sidebar], .no-print {
            display: none !important;
          }
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
          }
          #fishPrintVoucher {
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            min-height: calc(297mm - 20mm) !important;
            width: 100% !important;
          }
          #fishPrintVoucher table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          #fishPrintVoucher tr {
            page-break-inside: avoid !important;
          }
        }
      `}</style>
    </>
  );
}
