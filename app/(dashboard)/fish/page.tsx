"use client";

import { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Fish,
  Plus,
  Search,
  Calendar,
  Layers,
  TrendingUp,
  AlertCircle,
  X,
  Loader2,
  CheckCircle2,
  Scale,
  Activity,
  DollarSign,
  Droplets,
  PackageCheck,
  ShieldAlert,
  Eye,
  Trash2,
  Pencil,
  Printer,
  MoreVertical,
} from "lucide-react";
import { formatBdCurrency } from "@/lib/utils";
import { CustomDatePicker, CustomSelect, useToast, Pagination , PageSkeleton } from "@/components/ui";
import { StageAgeDropdown } from "@/components/stage-age-dropdown";

interface PondExpenseItem {
  id: string;
  date: string;
  category: string;
  batch_no: string;
  amount: number;
  payment_method: string;
  details: string;
  creator: string;
}

interface Pond {
  id: number;
  pond_code: string;
  pond_name: string;
  location?: string;
  area_decimal: number;
  water_depth_feet: number;
  status: string;
  note?: string;
  active_batches_count: number;
  total_other_expenses?: number;
  expenses_list?: PondExpenseItem[];
}

interface FishSpecies {
  id: number;
  species_name: string;
  default_culture_days: number;
}

interface FishBatch {
  id: number;
  batch_no: string;
  pond_id?: number;
  pond_name: string;
  species_id?: number;
  species_name: string;
  stocking_date: string;
  fingerling_count: number;
  fingerling_unit_cost?: number;
  current_fish_count: number;
  pona_fish?: number;
  medium_fish?: number;
  large_fish?: number;
  sold_medium_fish?: number;
  sold_large_fish?: number;
  sold_total_fish?: number;
  sold_total_kg?: number;
  age_stage?: 1 | 2 | 3;
  age_stage_label?: string;
  age_display?: string;
  age_total_days?: number;
  mortality_count: number;
  mortality_rate_percent?: number;
  latest_avg_weight_g: number;
  avg_weight_display?: string;
  estimated_biomass_kg: number;
  harvested_count?: number;
  harvested_kg: number;
  status: string;
  total_cost: number;
  note?: string | null;
  clean_note?: string;
  init_weight_input?: string;
  manual_weight_input?: string;
}

interface FishHarvest {
  id: number;
  harvest_no: string;
  pond_name: string;
  species_name: string;
  product_name: string;
  harvest_type: string;
  fish_count: number;
  total_weight_kg: number;
  avg_weight_kg: number;
  cost_per_kg: number;
  cost_allocated: number;
  date: string;
  note?: string | null;
  is_legacy_sale?: boolean;
}

interface SaleableProduct {
  id: number;
  product_name: string;
  stock_kg: number;
  cost_price: number;
  sell_price: number;
}

interface FishDashboardData {
  summary: {
    total_ponds: number;
    total_batches: number;
    active_batches: number;
    total_fingerlings_stocked: number;
    total_current_live_fish: number;
    total_mortality: number;
    mortality_rate_percent: number;
    total_estimated_biomass_kg: number;
    total_harvested_kg: number;
    total_harvested_cost: number;
    total_batch_expenses: number;
  };
  ponds: Pond[];
  species: FishSpecies[];
  batches: FishBatch[];
  recent_harvests: FishHarvest[];
  saleable_fish_products: SaleableProduct[];
}

function cleanPondName(name: string | null | undefined): string {
  if (!name) return "";
  if (name.includes("à¦") || name.includes("à§") || /[\u00C0-\u00FF]/.test(name)) {
    if (name.includes("১") || name.includes("উত্তর") || name.includes("1") || name.includes("à§§")) {
      return "পুকুর ১ (উত্তর বাণিজ্যিক লেক)";
    }
    if (name.includes("২") || name.includes("দক্ষিণ") || name.includes("2") || name.includes("à§¨")) {
      return "পুকুর ২ (দক্ষিণ তেলাপিয়া গ্রোথ পুকুর)";
    }
  }
  return name;
}

export default function FishFarmingPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<FishDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<"batches" | "harvests" | "ponds">("batches");
  const [searchTerm, setSearchTerm] = useState("");
  const [batchPage, setBatchPage] = useState(1);
  const [batchPageSize, setBatchPageSize] = useState(20);
  const [harvestPage, setHarvestPage] = useState(1);
  const [harvestPageSize, setHarvestPageSize] = useState(20);

  useEffect(() => {
    setBatchPage(1);
    setHarvestPage(1);
  }, [searchTerm]);

  // Modals state
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isHarvestModalOpen, setIsHarvestModalOpen] = useState(false);
  const [isSamplingModalOpen, setIsSamplingModalOpen] = useState(false);
  const [isMortalityModalOpen, setIsMortalityModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isPondModalOpen, setIsPondModalOpen] = useState(false);
  const [isSpeciesModalOpen, setIsSpeciesModalOpen] = useState(false);
  const [savingSpecies, setSavingSpecies] = useState(false);
  const [newSpeciesName, setNewSpeciesName] = useState("");
  const [newSpeciesScientific, setNewSpeciesScientific] = useState("");
  const [newSpeciesCultureDays, setNewSpeciesCultureDays] = useState("180");
  const [submitting, setSubmitting] = useState(false);

  // Quick Action & Detail Modals State
  const [openMenuBatch, setOpenMenuBatch] = useState<{
    batch: FishBatch;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openMenuBatch) return;
    const closeMenu = () => setOpenMenuBatch(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuBatch(null);
    };
    window.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuBatch]);

  const handleToggleActionMenu = (e: React.MouseEvent<HTMLButtonElement>, batch: FishBatch) => {
    e.stopPropagation();
    if (openMenuBatch?.batch.id === batch.id) {
      setOpenMenuBatch(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 132;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + 16;
    setOpenMenuBatch({
      batch,
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: Math.max(12, rect.right - 156),
      openUp,
    });
  };

  const [viewBatch, setViewBatch] = useState<FishBatch | null>(null);
  const [viewHarvest, setViewHarvest] = useState<FishHarvest | null>(null);
  const [deleteHarvest, setDeleteHarvest] = useState<FishHarvest | null>(null);
  const [deletingHarvest, setDeletingHarvest] = useState(false);
  const [deleteBatch, setDeleteBatch] = useState<FishBatch | null>(null);
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [editingBatch, setEditingBatch] = useState<FishBatch | null>(null);
  const [editBatchFormData, setEditBatchFormData] = useState({
    pond_id: "",
    species_id: "",
    current_fish_count: "",
    fingerling_count: "",
    init_weight_g: "",
    avg_weight_g: "",
    stocking_date: "",
    status: "ACTIVE",
    note: "",
  });
  const [editingBatchSaving, setEditingBatchSaving] = useState(false);

  const handleOpenEditBatch = (b: FishBatch) => {
    setEditingBatch(b);
    setEditBatchFormData({
      pond_id: b.pond_id ? String(b.pond_id) : "",
      species_id: b.species_id ? String(b.species_id) : "",
      current_fish_count: String(b.current_fish_count ?? 0),
      fingerling_count: String(b.fingerling_count ?? 0),
      init_weight_g: b.init_weight_input || "",
      avg_weight_g: b.manual_weight_input || "",
      stocking_date: b.stocking_date || new Date().toISOString().split("T")[0],
      status: b.status || "ACTIVE",
      note: b.clean_note !== undefined ? b.clean_note : (b.note || ""),
    });
  };

  const handleSaveEditBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch) return;
    try {
      setEditingBatchSaving(true);
      const res = await fetch("/api/fish/batches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBatch.id,
          pond_id: editBatchFormData.pond_id ? Number(editBatchFormData.pond_id) : undefined,
          species_id: editBatchFormData.species_id ? Number(editBatchFormData.species_id) : undefined,
          current_fish_count: Number(editBatchFormData.current_fish_count),
          fingerling_count: Number(editBatchFormData.fingerling_count),
          init_weight_g: editBatchFormData.init_weight_g.trim(),
          avg_weight_g: editBatchFormData.avg_weight_g.trim(),
          stocking_date: editBatchFormData.stocking_date,
          status: editBatchFormData.status,
          note: editBatchFormData.note.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success("মাছের ব্যাচ সফলভাবে আপডেট হয়েছে!", "সফল");
        setEditingBatch(null);
        fetchData();
      } else {
        toast.error(json.message || "আপডেট করা যায়নি", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setEditingBatchSaving(false);
    }
  };

  const handleDeleteBatch = async () => {
    if (!deleteBatch) return;
    try {
      setDeletingBatch(true);
      const res = await fetch(`/api/fish/batches?id=${deleteBatch.id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        toast.success(json.message || "মাছের ব্যাচ সফলভাবে মুছে ফেলা হয়েছে!", "সফল");
        setDeleteBatch(null);
        fetchData();
      } else {
        toast.error(json.message || "মুছে ফেলা যায়নি", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setDeletingBatch(false);
    }
  };

  // Batch Form State
  const [batchPondId, setBatchPondId] = useState<number | "">("");
  const [batchSpeciesId, setBatchSpeciesId] = useState<number | "">("");
  const [batchProductId, setBatchProductId] = useState<number | "">("");
  const [fingerlingCount, setFingerlingCount] = useState<string>("5000");
  const [fingerlingUnitCost, setFingerlingUnitCost] = useState<string>("2.50");
  const [fingerlingInitWeightG, setFingerlingInitWeightG] = useState<string>("20");
  const [stockingDate, setStockingDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [batchNote, setBatchNote] = useState("");

  // Harvest Form State
  const [harvestBatchId, setHarvestBatchId] = useState<number | "">("");
  const [harvestProductId, setHarvestProductId] = useState<number | "">("");
  const [harvestType, setHarvestType] = useState<"PARTIAL" | "FINAL">("PARTIAL");
  const [harvestFishCount, setHarvestFishCount] = useState<string>("1000");
  const [harvestTotalWeightKg, setHarvestTotalWeightKg] = useState<string>("850");
  const [harvestDate, setHarvestDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [harvestNote, setHarvestNote] = useState("");

  // Sampling Form State
  const [samplingBatchId, setSamplingBatchId] = useState<number | "">("");
  const [sampleCount, setSampleCount] = useState<string>("50");
  const [sampleWeightKg, setSampleWeightKg] = useState<string>("40");
  const [samplingDate, setSamplingDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [samplingNote, setSamplingNote] = useState("");

  // Mortality Form State
  const [mortalityBatchId, setMortalityBatchId] = useState<number | "">("");
  const [mortalityCount, setMortalityCount] = useState<string>("10");
  const [mortalityReason, setMortalityReason] = useState<string>("স্বাভাবিক মৃত্যু / আবহাওয়া পরিবর্তন");
  const [mortalityDate, setMortalityDate] = useState<string>(new Date().toISOString().split("T")[0]);

  // Expense Form State
  const DEFAULT_FISH_EXPENSE_TYPES = [
    "চুন ও পুকুর পরিচর্যা",
    "ওষুধ ও রাসায়নিক",
    "বিদ্যুৎ ও জ্বালানি",
    "শ্রমিক মজুরি",
    "পুকুর ইজারা/ভাড়া",
    "অন্যান্য বিবিধ ব্যয়",
  ];
  const [expenseTypesList, setExpenseTypesList] = useState<string[]>(DEFAULT_FISH_EXPENSE_TYPES);
  const [isExpenseTypeModalOpen, setIsExpenseTypeModalOpen] = useState(false);
  const [newExpenseTypeName, setNewExpenseTypeName] = useState("");
  const [savingExpenseType, setSavingExpenseType] = useState(false);
  const [expenseBatchId, setExpenseBatchId] = useState<number | "">("");
  const [expenseAmount, setExpenseAmount] = useState<string>("1500");
  const [expenseCategory, setExpenseCategory] = useState<string>("চুন ও পুকুর পরিচর্যা");
  const [expensePaymentMethod, setExpensePaymentMethod] = useState<string>("Cash");
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [expenseNote, setExpenseNote] = useState("");

  // Pond Form State (Create & Edit) & Quick View
  const [editingPond, setEditingPond] = useState<Pond | null>(null);
  const [viewPond, setViewPond] = useState<Pond | null>(null);
  const [pondCode, setPondCode] = useState<string>("");
  const [pondName, setPondName] = useState<string>("");
  const [pondLocation, setPondLocation] = useState<string>("");
  const [pondAreaDecimal, setPondAreaDecimal] = useState<string>("40");
  const [pondDepthFeet, setPondDepthFeet] = useState<string>("6");
  const [pondStatus, setPondStatus] = useState<string>("ACTIVE");
  const [pondNote, setPondNote] = useState("");

  const handleOpenCreatePond = () => {
    setEditingPond(null);
    setPondCode("");
    setPondName("");
    setPondLocation("");
    setPondAreaDecimal("40");
    setPondDepthFeet("6");
    setPondStatus("ACTIVE");
    setPondNote("");
    setIsPondModalOpen(true);
  };

  const handleOpenEditPond = (p: Pond) => {
    setEditingPond(p);
    setPondCode(p.pond_code || "");
    setPondName(p.pond_name || "");
    setPondLocation(p.location || "");
    setPondAreaDecimal(String(p.area_decimal ?? 0));
    setPondDepthFeet(String(p.water_depth_feet ?? 5));
    setPondStatus(p.status || "ACTIVE");
    setPondNote(p.note || "");
    setIsPondModalOpen(true);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/fish");
      const json = await res.json();
      if (json.status === "success" && json.data) {
        setData(json.data);
      } else {
        toast.error(json.message || "ডাটা লোড করা যায়নি");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setLoading(false);
    }
  };

  const fetchExpenseTypes = async () => {
    try {
      const res = await fetch("/api/expense-types");
      const json = await res.json();
      if (res.ok && json.status === "success" && Array.isArray(json.data)) {
        const dbNames = json.data
          .map((t: any) => String(t.type_name || "").trim())
          .filter(Boolean);
        const merged = Array.from(new Set([...dbNames, ...DEFAULT_FISH_EXPENSE_TYPES]));
        setExpenseTypesList(merged);
      }
    } catch {}
  };

  const handleCreateExpenseType = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newExpenseTypeName.trim();
    if (!trimmed) {
      toast.error("খরচের খাতের নাম লিখুন", "সতর্কতা");
      return;
    }
    try {
      setSavingExpenseType(true);
      const res = await fetch("/api/expense-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type_name: trimmed, status: "active" }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        const createdName = json.data?.type_name || trimmed;
        setExpenseTypesList((prev) =>
          prev.includes(createdName) ? prev : [createdName, ...prev]
        );
        setExpenseCategory(createdName);
        setNewExpenseTypeName("");
        setIsExpenseTypeModalOpen(false);
        toast.success(`"${createdName}" খরচের খাত সফলভাবে যুক্ত হয়েছে!`, "সফল");
      } else {
        toast.error(json.message || "খরচের খাত যুক্ত করা যায়নি", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setSavingExpenseType(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchExpenseTypes();
  }, []);

  const handleQuickHarvest = (b: FishBatch) => {
    setHarvestBatchId(b.id);
    if (!harvestProductId && data?.saleable_fish_products?.length) {
      setHarvestProductId(data.saleable_fish_products[0].id);
    }
    setIsHarvestModalOpen(true);
  };

  const handleQuickSampling = (b: FishBatch) => {
    setSamplingBatchId(b.id);
    setIsSamplingModalOpen(true);
  };

  const handleQuickMortality = (b: FishBatch) => {
    setMortalityBatchId(b.id);
    setIsMortalityModalOpen(true);
  };

  const handleQuickExpense = (b: FishBatch) => {
    setExpenseBatchId(b.id);
    setIsExpenseModalOpen(true);
  };

  const handleQuickStockPond = (p: Pond) => {
    setBatchPondId(p.id);
    setIsBatchModalOpen(true);
  };

  const handleDeleteHarvest = async () => {
    if (!deleteHarvest) return;
    try {
      setDeletingHarvest(true);
      const res = await fetch(`/api/fish/harvest?id=${deleteHarvest.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "আহরণ রেকর্ড বাতিল করা হয়েছে", "সফল");
        setDeleteHarvest(null);
        fetchData();
      } else {
        toast.error(json.message || "বাতিল করতে ব্যর্থ হয়েছে", "ত্রুটি");
      }
    } catch (err: any) {
      toast.error(err.message || "নেটওয়ার্ক সমস্যা", "ত্রুটি");
    } finally {
      setDeletingHarvest(false);
    }
  };

  // Filtered Batches
  const filteredBatches = useMemo(() => {
    if (!data?.batches) return [];
    if (!searchTerm) return data.batches;
    const term = searchTerm.toLowerCase();
    return data.batches.filter(
      (b) =>
        b.batch_no.toLowerCase().includes(term) ||
        b.pond_name.toLowerCase().includes(term) ||
        b.species_name.toLowerCase().includes(term)
    );
  }, [data?.batches, searchTerm]);

  // Filtered Harvests
  const filteredHarvests = useMemo(() => {
    if (!data?.recent_harvests) return [];
    if (!searchTerm) return data.recent_harvests;
    const term = searchTerm.toLowerCase();
    return data.recent_harvests.filter(
      (h) =>
        h.harvest_no.toLowerCase().includes(term) ||
        h.pond_name.toLowerCase().includes(term) ||
        h.species_name.toLowerCase().includes(term) ||
        h.product_name.toLowerCase().includes(term)
    );
  }, [data?.recent_harvests, searchTerm]);

  const displayedBatches = useMemo(() => {
    const start = (batchPage - 1) * batchPageSize;
    return filteredBatches.slice(start, start + batchPageSize);
  }, [filteredBatches, batchPage, batchPageSize]);

  const displayedHarvests = useMemo(() => {
    const start = (harvestPage - 1) * harvestPageSize;
    return filteredHarvests.slice(start, start + harvestPageSize);
  }, [filteredHarvests, harvestPage, harvestPageSize]);

  // Handlers for Form Submissions
  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchPondId || !batchSpeciesId || !fingerlingCount || Number(fingerlingCount) <= 0) {
      toast.error("পুকুর, প্রজাতি এবং সঠিক পোনার সংখ্যা দিন");
      return;
    }
    const composedBatchNote = [
      batchNote.trim(),
      fingerlingInitWeightG.trim()
        ? `ওজন: ${fingerlingInitWeightG.replace(/g$/i, "").trim()}g`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    try {
      setSubmitting(true);
      const res = await fetch("/api/fish/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pond_id: batchPondId,
          species_id: batchSpeciesId,
          product_id: batchProductId || null,
          fingerling_count: Number(fingerlingCount),
          fingerling_unit_cost: Number(fingerlingUnitCost),
          stocking_date: stockingDate,
          note: composedBatchNote,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "নতুন ব্যাচ সফলভাবে যুক্ত হয়েছে");
        setIsBatchModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "ব্যাচ তৈরিতে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestBatchId || !harvestProductId || !harvestFishCount || !harvestTotalWeightKg) {
      toast.error("ব্যাচ, বিক্রয়যোগ্য পণ্য, মাছের সংখ্যা ও ওজন দিন");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/fish/harvest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: harvestBatchId,
          product_id: harvestProductId,
          harvest_type: harvestType,
          fish_count: Number(harvestFishCount),
          total_weight_kg: Number(harvestTotalWeightKg),
          date: harvestDate,
          note: harvestNote,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "মাছ আহরণ সফলভাবে সম্পন্ন হয়েছে");
        setIsHarvestModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "আহরণে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSampling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplingBatchId || !sampleCount || !sampleWeightKg) {
      toast.error("ব্যাচ, স্যাম্পল সংখ্যা ও মোট ওজন দিন");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/fish/sampling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: samplingBatchId,
          sample_count: Number(sampleCount),
          sample_weight_kg: Number(sampleWeightKg),
          date: samplingDate,
          note: samplingNote,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "বৃদ্ধির নমুনা সংরক্ষিত হয়েছে");
        setIsSamplingModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "নমুনা সংরক্ষণে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMortality = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mortalityBatchId || !mortalityCount || Number(mortalityCount) <= 0) {
      toast.error("ব্যাচ ও সঠিক মৃত মাছের সংখ্যা দিন");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/fish/mortality", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: mortalityBatchId,
          mortality_count: Number(mortalityCount),
          reason: mortalityReason,
          date: mortalityDate,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "মৃত মাছের হিসাব সংরক্ষিত হয়েছে");
        setIsMortalityModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "হিসাব সংরক্ষণে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseBatchId || !expenseAmount || Number(expenseAmount) <= 0) {
      toast.error("ব্যাচ ও খরচের টাকার পরিমাণ দিন");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/fish/expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: expenseBatchId,
          amount: Number(expenseAmount),
          expense_category: expenseCategory,
          payment_method: expensePaymentMethod,
          date: expenseDate,
          note: expenseNote,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(json.message || "খরচ সফলভাবে যুক্ত হয়েছে");
        setIsExpenseModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "খরচ সংরক্ষণে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pondCode || !pondName) {
      toast.error("পুকুর কোড ও নাম দিন");
      return;
    }
    try {
      setSubmitting(true);
      const isEdit = !!editingPond;
      const res = await fetch("/api/fish/ponds", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingPond!.id, status: pondStatus } : {}),
          pond_code: pondCode,
          pond_name: pondName,
          location: pondLocation,
          area_decimal: Number(pondAreaDecimal),
          water_depth_feet: Number(pondDepthFeet),
          note: pondNote,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        toast.success(
          json.message || (isEdit ? "পুকুরের তথ্য সফলভাবে হালনাগাদ হয়েছে" : "পুকুর সফলভাবে তৈরি হয়েছে")
        );
        if (!isEdit && json.data?.id) {
          setBatchPondId(Number(json.data.id));
        }
        setIsPondModalOpen(false);
        setEditingPond(null);
        fetchData();
      } else {
        toast.error(json.message || (isEdit ? "পুকুর আপডেটে সমস্যা হয়েছে" : "পুকুর তৈরিতে সমস্যা হয়েছে"));
      }
    } catch (err: any) {
      toast.error(err.message || "সার্ভার এরর");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSpecies = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpeciesName.trim()) {
      toast.error("মাছের প্রজাতির নাম লিখুন");
      return;
    }
    try {
      setSavingSpecies(true);
      const res = await fetch("/api/fish/species", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          species_name: newSpeciesName.trim(),
          scientific_name: newSpeciesScientific.trim() || null,
          default_culture_days: Number(newSpeciesCultureDays) || 180,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        toast.success(json.message || "মাছের প্রজাতি সফলভাবে যুক্ত হয়েছে!");
        setBatchSpeciesId(Number(json.data.id));
        setNewSpeciesName("");
        setNewSpeciesScientific("");
        setNewSpeciesCultureDays("180");
        setIsSpeciesModalOpen(false);
        fetchData();
      } else {
        toast.error(json.message || "মাছের প্রজাতি যোগ করতে সমস্যা হয়েছে");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর");
    } finally {
      setSavingSpecies(false);
    }
  };

  if (loading && !data) {

    return <PageSkeleton />;

  }

  return (
    <div className="no-print space-y-6">
      {/* 1. Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-100 dark:border-slate-800 flex items-center justify-center shrink-0">
            <Fish className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-white leading-tight">
              মাছ চাষ ও বিক্রয় ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              পুকুর ব্যবস্থাপনা, পোনা মজুদ, বৃদ্ধি পর্যবেক্ষণ, মাছ আহরণ ও বাণিজ্যিক বিক্রয়
            </p>
          </div>
        </div>

        {/* Action Buttons (Harvest, Sampling, Mortality moved strictly to table row actions) */}
        <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-end">
          <button
            onClick={() => setIsBatchModalOpen(true)}
            className="h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            পোনা মজুদকরণ
          </button>
          <button
            onClick={() => setIsExpenseModalOpen(true)}
            className="h-[38px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <DollarSign className="w-3.5 h-3.5" />
            অন্যান্য খরচ
          </button>
          <button
            onClick={handleOpenCreatePond}
            className="h-[38px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Droplets className="w-3.5 h-3.5 text-sky-500" />
            নতুন পুকুর
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        {/* Card 1 */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>পুকুর ও সক্রিয় ব্যাচ</span>
            <Droplets className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-bold text-slate-800 dark:text-white">
              {data?.summary.active_batches || 0}
            </span>
            <span className="text-xs text-slate-400 ml-1.5">
              / {data?.summary.total_ponds || 0} পুকুর
            </span>
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">
            মোট ব্যাচ: {data?.summary.total_batches || 0} টি
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>জীবন্ত মাছের সংখ্যা</span>
            <Fish className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {Number(data?.summary.total_current_live_fish || 0).toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 ml-1.5">পিস</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            মোট মজুদ: {Number(data?.summary.total_fingerlings_stocked || 0).toLocaleString()}
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>সম্ভাব্য লাইভ বায়োমাস</span>
            <Activity className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-bold text-slate-800 dark:text-white">
              {Number(data?.summary.total_estimated_biomass_kg || 0).toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 ml-1.5">কেজি</span>
          </div>
          <div className="text-[11px] text-amber-600 font-medium mt-1">
            পুকুরে জীবন্ত মজুদ ওজন
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>মোট আহরিত মাছ</span>
            <PackageCheck className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-bold text-sky-700 dark:text-sky-400">
              {Number(data?.summary.total_harvested_kg || 0).toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 ml-1.5">কেজি</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            আহরণ ব্যয়: {formatBdCurrency(data?.summary.total_harvested_cost || 0)}
          </div>
        </div>

        {/* Card 5 */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>মাছের মৃত্যু হার</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {data?.summary.mortality_rate_percent || 0}%
            </span>
            <span className="text-xs text-slate-400 ml-1.5">
              ({Number(data?.summary.total_mortality || 0).toLocaleString()} পিস)
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            মোট খরচ: {formatBdCurrency(data?.summary.total_batch_expenses || 0)}
          </div>
        </div>
      </div>

      {/* 3. Tab Navigation & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1.5 scrollbar-thin select-none">
          <button
            onClick={() => setActiveTab("batches")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${activeTab === "batches"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 bg-slate-50 dark:bg-slate-800/40"
              }`}
          >
            ব্যাচ ও পুকুর স্টক ({data?.batches.length || 0})
          </button>
          <button
            onClick={() => setActiveTab("harvests")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${activeTab === "harvests"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 bg-slate-50 dark:bg-slate-800/40"
              }`}
          >
            আহরণ ইতিহাস ({data?.recent_harvests.length || 0})
          </button>
          <button
            onClick={() => setActiveTab("ponds")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${activeTab === "ponds"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 bg-slate-50 dark:bg-slate-800/40"
              }`}
          >
            পুকুরসমূহ ({data?.ponds.length || 0})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <StageAgeDropdown
            domain="FISH"
            onUpdated={fetchData}
            triggerClassName="h-[34px]"
          />
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="খুঁজুন (ব্যাচ, পুকুর, প্রজাতি)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-[34px] pl-9 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* 4. Tab Contents */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          <p className="text-xs text-slate-500 mt-2">ডাটা লোড হচ্ছে...</p>
        </div>
      ) : activeTab === "batches" ? (
        /* Batches Table (Unified 3-Stage Layout matching মুরগির হিসাব) */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          {/* Desktop View: Full Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                  <th className="p-[10px] text-center w-12">ক্র: নং</th>
                  <th className="p-[10px]">পুকুর ও ব্যাচ কোড</th>
                  <th className="p-[10px] text-center">পোনা এন্ট্রি</th>
                  <th className="p-[10px] text-center">পোনা মাছ</th>
                  <th className="p-[10px] text-center">মাঝারি মাছ</th>
                  <th className="p-[10px] text-center">বড় মাছ</th>
                  <th className="p-[10px] text-center">বর্তমান মাছ</th>
                  <th className="p-[10px] text-center">বয়স</th>
                  <th className="p-[10px] text-center">সম্ভাব্য বায়োমাস</th>
                  <th className="p-[10px] text-center">মোট আহরণ</th>
                  <th className="p-[10px] text-center">মারা গেছে</th>
                  <th className="p-[10px] text-center">স্ট্যাটাস</th>
                  <th className="p-[10px] text-center w-14">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="p-8 text-center text-slate-400 font-bold">
                      কোনো পুকুর বা মাছের ব্যাচ তথ্য পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  displayedBatches.map((b, idx) => {
                    const actualIdx = (batchPage - 1) * batchPageSize + idx;
                    const totalDays =
                      b.age_total_days ??
                      Math.max(0, Math.floor((new Date().getTime() - new Date(b.stocking_date).getTime()) / 86400000));
                    const stage = b.age_stage || (totalDays >= 120 ? 3 : totalDays >= 45 ? 2 : 1);
                    const liveFish = Number(b.current_fish_count || 0);
                    const ponaFish = b.pona_fish ?? (stage === 1 ? liveFish : 0);
                    const mediumFish = b.medium_fish ?? (stage === 2 ? liveFish : 0);
                    const largeFish = b.large_fish ?? (stage === 3 ? liveFish : 0);
                    const soldMedium = Number(b.sold_medium_fish ?? 0);
                    const soldLarge = Number(b.sold_large_fish ?? 0);
                    const soldTotal = Number(b.sold_total_fish ?? soldMedium + soldLarge);
                    const stageLabel =
                      b.age_stage_label ||
                      (stage === 3 ? "৩য় ধাপ (বড় মাছ)" : stage === 2 ? "২য় ধাপ (মাঝারি)" : "১ম ধাপ (পোনা)");
                    const weightDisplay =
                      b.avg_weight_display ||
                      (b.latest_avg_weight_g >= 1000
                        ? `${(b.latest_avg_weight_g / 1000).toFixed(2)} কেজি`
                        : `${Math.round(b.latest_avg_weight_g || 20)} গ্রাম`);
                    const rawInitW = (b.init_weight_input || "").trim();
                    const initialWeightDisplay = (() => {
                      if (!rawInitW) return "20 গ্রাম";
                      if (/^\d+(\.\d+)?$/.test(rawInitW)) {
                        const n = parseFloat(rawInitW);
                        return n >= 1000 ? `${(n / 1000).toFixed(2)} কেজি` : `${n} গ্রাম`;
                      }
                      return rawInitW;
                    })();
                    const mortPercent =
                      b.mortality_rate_percent ??
                      (b.fingerling_count > 0 ? (b.mortality_count / b.fingerling_count) * 100 : 0);

                    return (
                      <tr
                        key={b.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="p-[10px] text-center font-bold text-slate-400">
                          {actualIdx + 1}
                        </td>
                        <td className="p-[10px]">
                          <div className="font-bold text-slate-900 dark:text-slate-100 text-xs break-words">
                            {cleanPondName(b.pond_name)}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-medium">
                              {b.batch_no}
                            </span>
                            <span className="text-[10px] text-slate-300 dark:text-slate-700">•</span>
                            <span className="whitespace-nowrap inline-flex items-center shrink-0 gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10.5px] font-bold shadow-2xs">
                              📅 মজুদ: {b.stocking_date}
                            </span>
                          </div>
                          <div className="mt-1">
                            <span className="whitespace-nowrap inline-flex items-center shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold">
                              জাত: {b.species_name}
                            </span>
                          </div>
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-semibold text-slate-700 dark:text-slate-200">
                            {b.fingerling_count.toLocaleString("en-US")} পিস
                          </div>
                          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            গড় ওজন: {initialWeightDisplay}
                          </div>
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-bold text-amber-600 dark:text-amber-400">
                            {ponaFish > 0 ? `${ponaFish.toLocaleString("en-US")} টি` : "0"}
                          </div>
                          {ponaFish > 0 && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              গড় ওজন: {weightDisplay}
                            </div>
                          )}
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-bold text-sky-700 dark:text-sky-400">
                            {mediumFish > 0 ? `${mediumFish.toLocaleString("en-US")} টি` : "0"}
                          </div>
                          {mediumFish > 0 && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              গড় ওজন: {weightDisplay}
                            </div>
                          )}
                          {(soldMedium > 0 || mediumFish > 0) && (
                            <div className={`text-[10px] font-bold mt-0.5 ${soldMedium > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                              বিক্রি: {soldMedium.toLocaleString("en-US")} টি
                            </div>
                          )}
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-bold text-orange-600 dark:text-orange-400">
                            {largeFish > 0 ? `${largeFish.toLocaleString("en-US")} টি` : "0"}
                          </div>
                          {largeFish > 0 && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              গড় ওজন: {weightDisplay}
                            </div>
                          )}
                          {(soldLarge > 0 || largeFish > 0) && (
                            <div className={`text-[10px] font-bold mt-0.5 ${soldLarge > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                              বিক্রি: {soldLarge.toLocaleString("en-US")} টি
                            </div>
                          )}
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
                            {liveFish.toLocaleString("en-US")}
                          </div>
                          <div className={`text-[10px] font-bold mt-0.5 ${soldTotal > 0 ? "text-sky-600 dark:text-sky-400" : "text-slate-400"}`}>
                            মোট বিক্রি: {soldTotal.toLocaleString("en-US")} টি
                          </div>
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {b.age_display || `${totalDays} দিন`}
                          </span>
                          <div className="text-[10px] text-slate-400 font-semibold">
                            {stageLabel}
                          </div>
                        </td>
                        <td className="p-[10px] text-center font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {b.estimated_biomass_kg.toLocaleString("en-US")} কেজি
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <div className="text-sky-700 dark:text-sky-400 font-bold">
                            {b.harvested_kg.toLocaleString("en-US")} কেজি
                          </div>
                          {Number(b.harvested_count || 0) > 0 && (
                            <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                              {Number(b.harvested_count).toLocaleString("en-US")} টি মাছ
                            </div>
                          )}
                        </td>
                        <td className="p-[10px] text-center whitespace-nowrap">
                          <span className="font-bold text-rose-600 dark:text-rose-400">
                            {(b.mortality_count || 0).toLocaleString("en-US")} টি
                          </span>
                          <div className="text-[10px] text-slate-400">
                            {mortPercent.toFixed(1)}%
                          </div>
                        </td>
                        <td className="p-[10px] text-center">
                          <span
                            className={`whitespace-nowrap inline-flex items-center shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                              b.status === "ACTIVE"
                                ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                : b.status === "PARTIALLY_HARVESTED"
                                ? "bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-800"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                            }`}
                          >
                            {b.status || "ACTIVE"}
                          </span>
                        </td>
                        <td className="p-[10px] text-center">
                          <button
                            type="button"
                            onClick={(e) => handleToggleActionMenu(e, b)}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center mx-auto transition-all cursor-pointer ${
                              openMenuBatch?.batch.id === b.id
                                ? "bg-[#166534] text-white border-[#166534] shadow-xs"
                                : "bg-slate-50 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-[#166534] dark:text-slate-300 border-slate-200 dark:border-slate-700"
                            }`}
                            title="অ্যাকশন মেনু"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile View: Compact Box Cards */}
          <div className="md:hidden space-y-2.5 p-3">
            {filteredBatches.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                কোন ব্যাচ তথ্য পাওয়া যায়নি
              </div>
            ) : (
              displayedBatches.map((b) => {
                const days =
                  b.age_total_days ??
                  Math.max(0, Math.floor((new Date().getTime() - new Date(b.stocking_date).getTime()) / 86400000));
                return (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                          {cleanPondName(b.pond_name)}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {b.batch_no} • মজুদ: {b.stocking_date} ({b.age_display || `${days} দিন`})
                        </div>
                        <div className="mt-1">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                            জাত: {b.species_name}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleActionMenu(e, b)}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                            openMenuBatch?.batch.id === b.id
                              ? "bg-[#166534] text-white border-[#166534]"
                              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                          title="অ্যাকশন মেনু"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/70">
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block font-bold">বর্তমান মাছ ({b.age_stage_label})</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-400 text-sm whitespace-nowrap">
                          {b.current_fish_count.toLocaleString()} টি
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          পোনা এন্ট্রি: {b.fingerling_count.toLocaleString()} • ওজন: {b.avg_weight_display}
                        </span>
                      </div>

                      <div className="p-2 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/70">
                        <span className="text-[10px] text-amber-700 dark:text-amber-400 block font-bold">সম্ভাব্য বায়োমাস ও আহরণ</span>
                        <span className="font-black text-amber-700 dark:text-amber-400 text-sm whitespace-nowrap">
                          {b.estimated_biomass_kg.toLocaleString()} কেজি
                        </span>
                        <span className="text-[10px] text-sky-600 dark:text-sky-400 block mt-0.5 font-semibold">
                          মোট আহরণ: {b.harvested_kg.toLocaleString()} কেজি
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <Pagination
            currentPage={batchPage}
            totalItems={filteredBatches.length}
            pageSize={batchPageSize}
            onPageChange={setBatchPage}
            onPageSizeChange={setBatchPageSize}
            pageSizeOptions={[20, 50, 100, 200, 500]}
          />
        </div>
      ) : activeTab === "harvests" ? (
        /* Harvests Table */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          {/* Desktop View: Full Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                  <th className="p-[10px]">আহরণ নং ও তারিখ</th>
                  <th className="p-[10px]">পুকুর ও মাছ</th>
                  <th className="p-[10px]">ইনভেন্টরি প্রোডাক্ট</th>
                  <th className="p-[10px] text-center">আহরণের ধরণ</th>
                  <th className="p-[10px] text-right">মাছের সংখ্যা</th>
                  <th className="p-[10px] text-right">মোট ওজন</th>
                  <th className="p-[10px] text-right">গড় ওজন</th>
                  <th className="p-[10px] text-right">খরচ/কেজি</th>
                  <th className="p-[10px] text-right">মোট বরাদ্দকৃত ব্যয়</th>
                  <th className="p-[10px] text-center w-24">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredHarvests.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-400">
                      কোনো বিক্রয়কৃত মাছের আহরণ রেকর্ড নেই
                    </td>
                  </tr>
                ) : (
                  displayedHarvests.map((h) => (
                    <tr
                      key={h.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="p-[10px] font-medium text-slate-800 dark:text-slate-200">
                        <div className="font-semibold text-sky-800 dark:text-sky-400">{h.harvest_no}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{h.date}</div>
                      </td>
                      <td className="p-[10px]">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{h.pond_name}</div>
                        <div className="text-[11px] text-slate-400">{h.species_name}</div>
                      </td>
                      <td className="p-[10px] font-medium text-slate-700 dark:text-slate-300">
                        {h.product_name}
                      </td>
                      <td className="p-[10px] text-center">
                        <span
                          className={`whitespace-nowrap inline-flex items-center shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${h.harvest_type === "FINAL"
                              ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                              : "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                            }`}
                        >
                          {h.harvest_type === "FINAL" ? "চূড়ান্ত আহরণ" : "আংশিক আহরণ"}
                        </span>
                      </td>
                      <td className="p-[10px] text-right text-slate-600 dark:text-slate-300">
                        {h.fish_count.toLocaleString()}
                      </td>
                      <td className="p-[10px] text-right font-bold text-sky-700 dark:text-sky-400">
                        {h.total_weight_kg.toLocaleString()} kg
                      </td>
                      <td className="p-[10px] text-right text-slate-600 dark:text-slate-400">
                        {h.avg_weight_kg} kg/pc
                      </td>
                      <td className="p-[10px] text-right font-medium text-slate-800 dark:text-slate-200">
                        {formatBdCurrency(h.cost_per_kg)}
                      </td>
                      <td className="p-[10px] text-right font-bold text-slate-900 dark:text-white">
                        {formatBdCurrency(h.cost_allocated)}
                      </td>
                      <td className="p-[10px] text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewHarvest(h)}
                            className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 flex items-center justify-center hover:bg-sky-100 transition-colors cursor-pointer"
                            title="আহরণ ভাউচার দেখুন"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {!h.is_legacy_sale && (
                            <button
                              type="button"
                              onClick={() => setDeleteHarvest(h)}
                              className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center hover:bg-rose-100 transition-colors cursor-pointer"
                              title="আহরণ রেকর্ড বাতিল করুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile View: Compact Box Cards */}
          <div className="md:hidden space-y-2.5 p-3">
            {filteredHarvests.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                কোনো বিক্রয়কৃত মাছের আহরণ রেকর্ড নেই
              </div>
            ) : (
              displayedHarvests.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sky-800 dark:text-sky-400 text-xs">
                        {h.harvest_no}
                      </div>
                      <div className="font-medium text-slate-800 dark:text-slate-100 text-[11px] truncate mt-0.5">
                        {h.pond_name} • {h.species_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        তারিখ: {h.date} • {h.harvest_type === "FINAL" ? "চূড়ান্ত আহরণ" : "আংশিক আহরণ"}
                      </div>
                    </div>

                    {/* Action buttons: Icon Only */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewHarvest(h)}
                        className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 flex items-center justify-center hover:bg-sky-100 transition-colors cursor-pointer"
                        title="আহরণ ভাউচার দেখুন"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {!h.is_legacy_sale && (
                        <button
                          type="button"
                          onClick={() => setDeleteHarvest(h)}
                          className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center hover:bg-rose-100 transition-colors cursor-pointer"
                          title="আহরণ রেকর্ড বাতিল করুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-lg bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/70">
                      <span className="text-[10px] text-sky-700 dark:text-sky-400 block font-bold">মোট ওজন</span>
                      <span className="font-black text-sky-800 dark:text-sky-300 text-sm whitespace-nowrap">
                        {h.total_weight_kg.toLocaleString()} কেজি
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        মাছ: {h.fish_count.toLocaleString()} টি
                      </span>
                    </div>

                    <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] text-slate-400 block">খরচ / কেজি</span>
                      <span className="font-black text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
                        {formatBdCurrency(h.cost_per_kg)}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        মোট: {formatBdCurrency(h.cost_allocated)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <Pagination
            currentPage={harvestPage}
            totalItems={filteredHarvests.length}
            pageSize={harvestPageSize}
            onPageChange={setHarvestPage}
            onPageSizeChange={setHarvestPageSize}
            pageSizeOptions={[20, 50, 100, 200, 500]}
          />
        </div>
      ) : (
        /* Ponds Cards */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data?.ponds.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {p.pond_code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 mr-1">{p.status}</span>
                    <button
                      type="button"
                      onClick={() => setViewPond(p)}
                      className="w-7 h-7 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 flex items-center justify-center transition-colors cursor-pointer"
                      title="পুকুরের বিবরণ ও খরচ দেখুন (Quick View)"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditPond(p)}
                      className="w-7 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center transition-colors cursor-pointer"
                      title="পুকুর সম্পাদনা করুন"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-white mt-2">
                  {p.pond_name}
                </h3>
                <div className="text-xs text-slate-500 mt-2 space-y-1">
                  <div>আয়তন: <span className="font-semibold text-slate-700 dark:text-slate-200">{p.area_decimal} শতাংশ</span></div>
                  <div>পানির গভীরতা: <span className="font-semibold text-slate-700 dark:text-slate-200">{p.water_depth_feet} ফুট</span></div>
                  {p.location && (
                    <div>অবস্থান: <span className="font-semibold text-slate-700 dark:text-slate-200">{p.location}</span></div>
                  )}
                  <div>
                    অন্যান্য উৎপাদন খরচ:{" "}
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      {formatBdCurrency(p.total_other_expenses || 0)}
                    </span>
                    {p.expenses_list && p.expenses_list.length > 0 && (
                      <span className="text-[10px] text-slate-400 ml-1">({p.expenses_list.length} টি এন্ট্রি)</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="text-slate-500">চলমান ব্যাচ: </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {p.active_batches_count} টি
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickStockPond(p)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 font-semibold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-3 h-3" />
                  <span>পোনা মজুত</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact Custom 3-Dot Action Dropdown Portal */}
      {openMenuBatch &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: openMenuBatch.top,
              left: openMenuBatch.left,
              transform: openMenuBatch.openUp ? "translateY(-100%)" : "none",
            }}
            className="w-[156px] p-1 rounded-xl bg-white dark:bg-[#0f172a] border border-[#cbd5e1] dark:border-[#334155] shadow-xl z-[9999] space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
          >
            <button
              type="button"
              onClick={() => {
                const target = openMenuBatch.batch;
                setOpenMenuBatch(null);
                handleQuickSampling(target);
              }}
              className="w-full h-[27px] px-2.5 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-700 dark:hover:text-amber-300 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>নমুনা ওজন</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = openMenuBatch.batch;
                setOpenMenuBatch(null);
                handleQuickMortality(target);
              }}
              className="w-full h-[27px] px-2.5 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>মৃত মাছ</span>
            </button>

            <div className="my-0.5 border-t border-slate-100 dark:border-slate-800" />

            <button
              type="button"
              onClick={() => {
                const target = openMenuBatch.batch;
                setOpenMenuBatch(null);
                handleOpenEditBatch(target);
              }}
              className="w-full h-[27px] px-2.5 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/50 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>সম্পাদনা করুন</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = openMenuBatch.batch;
                setOpenMenuBatch(null);
                setDeleteBatch(target);
              }}
              className="w-full h-[27px] px-2.5 rounded-lg text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>মুছে ফেলুন</span>
            </button>
          </div>,
          document.body
        )}

      {/* ========================================================
          MODAL 1: NEW BATCH / FINGERLING STOCKING
      ======================================================== */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-800 to-green-700 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Fish className="w-5 h-5" />
                <h3 className="font-bold text-sm">নতুন মাছের ব্যাচ ও পোনা মজুদকরণ</h3>
              </div>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleCreateBatch} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  পুকুর নির্বাচন করুন <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      options={
                        data?.ponds.map((p) => ({
                          value: p.id,
                          label: p.pond_name,
                          subLabel: `${p.pond_code} - ${p.area_decimal} শতাংশ`,
                        })) || []
                      }
                      value={batchPondId || ""}
                      onChange={(v) => setBatchPondId(Number(v))}
                      placeholder="-- পুকুর সিলেক্ট করুন --"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreatePond}
                    className="h-[42px] w-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition-colors"
                    title="নতুন পুকুর যোগ করুন"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  মাছের প্রজাতি <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      options={
                        data?.species.map((s) => ({
                          value: s.id,
                          label: s.species_name,
                        })) || []
                      }
                      value={batchSpeciesId || ""}
                      onChange={(v) => setBatchSpeciesId(Number(v))}
                      placeholder="-- প্রজাতি সিলেক্ট করুন --"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSpeciesModalOpen(true)}
                    className="h-[42px] w-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition-colors"
                    title="নতুন মাছের প্রজাতি যোগ করুন"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>



              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    পোনা মাছের সংখ্যা <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={fingerlingCount}
                    onChange={(e) => setFingerlingCount(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    প্রতি পিস পোনা ক্রয়মূল্য (৳)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={fingerlingUnitCost}
                    onChange={(e) => setFingerlingUnitCost(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-medium">মোট পোনা ক্রয় ব্যয়:</span>
                <span className="font-bold text-emerald-800 dark:text-emerald-400 text-sm">
                  {formatBdCurrency((Number(fingerlingCount) || 0) * (Number(fingerlingUnitCost) || 0))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    পোনার গড় ওজন (গ্রাম)
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: ২০ গ্রাম"
                    value={fingerlingInitWeightG}
                    onChange={(e) => setFingerlingInitWeightG(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    মজুদের তারিখ
                  </label>
                  <CustomDatePicker
                    value={stockingDate}
                    onChange={setStockingDate}
                    placeholder="মজুদের তারিখ নির্বাচন করুন"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">মন্তব্য</label>
                <input
                  type="text"
                  placeholder="পোনা সরবরাহকারী, সাইজ বা কোনো নোট..."
                  value={batchNote}
                  onChange={(e) => setBatchNote(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>ব্যাচ সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: HARVEST RECORDING (PARTIAL / FINAL)
      ======================================================== */}
      {isHarvestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            <div className="bg-gradient-to-r from-emerald-800 to-green-700 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-5 h-5" />
                <h3 className="font-bold text-sm">মাছ আহরণ ও ইনভেন্টরি মজুদ</h3>
              </div>
              <button
                onClick={() => setIsHarvestModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleHarvest} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ব্যাচ নির্বাচন করুন <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={
                    data?.batches
                      .filter((b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED")
                      .map((b) => ({
                        value: b.id,
                        label: `${b.batch_no} - ${b.pond_name}`,
                        subLabel: `${b.species_name} | মাছ: ${b.current_fish_count}`,
                      })) || []
                  }
                  value={harvestBatchId || ""}
                  onChange={(v) => setHarvestBatchId(Number(v))}
                  placeholder="-- ব্যাচ সিলেক্ট করুন --"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ইনভেন্টরি প্রোডাক্ট (যেখানে স্টক যুক্ত হবে) <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={
                    data?.saleable_fish_products.map((p) => ({
                      value: p.id,
                      label: p.product_name,
                      subLabel: `স্টক: ${p.stock_kg} kg`,
                    })) || []
                  }
                  value={harvestProductId || ""}
                  onChange={(v) => setHarvestProductId(Number(v))}
                  placeholder="-- বিক্রয়যোগ্য প্রোডাক্ট নির্বাচন করুন --"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  আহরণের ধরণ <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHarvestType("PARTIAL")}
                    className={`h-[42px] rounded-xl font-semibold border transition-all ${harvestType === "PARTIAL"
                        ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                        : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                  >
                    আংশিক আহরণ (Partial)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHarvestType("FINAL")}
                    className={`h-[42px] rounded-xl font-semibold border transition-all ${harvestType === "FINAL"
                        ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                        : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                  >
                    চূড়ান্ত আহরণ (Final/Close)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    আহরণকৃত মাছের সংখ্যা (পিস) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={harvestFishCount}
                    onChange={(e) => setHarvestFishCount(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    মোট আহরণ ওজন (কেজি) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    value={harvestTotalWeightKg}
                    onChange={(e) => setHarvestTotalWeightKg(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold text-sky-700"
                  />
                </div>
              </div>

              {Number(harvestFishCount) > 0 && Number(harvestTotalWeightKg) > 0 && (
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/40 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">আহরণে গড় ওজন:</span>
                  <span className="font-bold text-sky-800 dark:text-sky-400">
                    {(Number(harvestTotalWeightKg) / Number(harvestFishCount)).toFixed(3)} কেজি / পিস
                  </span>
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  আহরণের তারিখ
                </label>
                <CustomDatePicker
                  value={harvestDate}
                  onChange={setHarvestDate}
                  placeholder="আহরণের তারিখ নির্বাচন করুন"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">মন্তব্য</label>
                <input
                  type="text"
                  placeholder="আহরণের বিবরণ বা পাইকার তথ্য..."
                  value={harvestNote}
                  onChange={(e) => setHarvestNote(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => setIsHarvestModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  আহরণ সম্পন্ন করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 3: GROWTH SAMPLING & BIOMASS
      ======================================================== */}
      {isSamplingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            <div className="bg-gradient-to-r from-emerald-800 to-green-700 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5" />
                <h3 className="font-bold text-sm">মাছের বৃদ্ধির নমুনা ওজন ও বায়োমাস</h3>
              </div>
              <button
                onClick={() => setIsSamplingModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSampling} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ব্যাচ নির্বাচন করুন <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={
                    data?.batches
                      .filter((b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED")
                      .map((b) => ({
                        value: b.id,
                        label: `${b.batch_no} - ${b.pond_name}`,
                        subLabel: b.species_name,
                      })) || []
                  }
                  value={samplingBatchId || ""}
                  onChange={(v) => setSamplingBatchId(Number(v))}
                  placeholder="-- ব্যাচ সিলেক্ট করুন --"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    স্যাম্পল মাছ সংখ্যা (পিস) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={sampleCount}
                    onChange={(e) => setSampleCount(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    স্যাম্পলের মোট ওজন <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={sampleWeightKg}
                    onChange={(e) => setSampleWeightKg(e.target.value)}
                    required
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                  />
                </div>
              </div>

              {Number(sampleCount) > 0 && Number(sampleWeightKg) > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">হিসাবকৃত গড় ওজন:</span>
                  <span className="font-bold text-amber-800 dark:text-amber-400">
                    {((Number(sampleWeightKg) / Number(sampleCount)) * 1000).toFixed(1)} গ্রাম / পিস
                  </span>
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  নমুনার তারিখ
                </label>
                <CustomDatePicker
                  value={samplingDate}
                  onChange={setSamplingDate}
                  placeholder="নমুনার তারিখ নির্বাচন করুন"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">মন্তব্য</label>
                <input
                  type="text"
                  placeholder="মাছের স্বাস্থ্য ও বৃদ্ধির লক্ষণ..."
                  value={samplingNote}
                  onChange={(e) => setSamplingNote(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => setIsSamplingModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  নমুনা সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 4: MORTALITY RECORDING
      ======================================================== */}
      {isMortalityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            <div className="bg-gradient-to-r from-rose-800 to-rose-700 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="font-bold text-sm">মৃত মাছের সংখ্যা অন্তর্ভুক্তি</h3>
              </div>
              <button
                onClick={() => setIsMortalityModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMortality} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ব্যাচ নির্বাচন করুন <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={
                    data?.batches
                      .filter((b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED")
                      .map((b) => ({
                        value: b.id,
                        label: `${b.batch_no} - ${b.pond_name}`,
                        subLabel: `${b.species_name} | বর্তমান মাছ: ${b.current_fish_count}`,
                      })) || []
                  }
                  value={mortalityBatchId || ""}
                  onChange={(v) => setMortalityBatchId(Number(v))}
                  placeholder="-- ব্যাচ সিলেক্ট করুন --"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  মৃত মাছের সংখ্যা (পিস) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={mortalityCount}
                  onChange={(e) => setMortalityCount(e.target.value)}
                  required
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold text-rose-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  মৃত্যুর কারণ
                </label>
                <input
                  type="text"
                  value={mortalityReason}
                  onChange={(e) => setMortalityReason(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">তারিখ</label>
                <CustomDatePicker
                  value={mortalityDate}
                  onChange={setMortalityDate}
                  placeholder="তারিখ নির্বাচন করুন"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => setIsMortalityModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 5: BATCH EXPENSE RECORDING
      ======================================================== */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            <div className="bg-gradient-to-r from-emerald-800 to-green-700 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5" />
                <h3 className="font-bold text-sm">ব্যাচের অন্যান্য উৎপাদন খরচ সংযোজন</h3>
              </div>
              <button
                onClick={() => setIsExpenseModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExpense} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ব্যাচ নির্বাচন করুন <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={
                    data?.batches
                      .filter((b) => b.status === "ACTIVE" || b.status === "PARTIALLY_HARVESTED")
                      .map((b) => ({
                        value: b.id,
                        label: `${b.batch_no} - ${b.pond_name}`,
                        subLabel: b.species_name,
                      })) || []
                  }
                  value={expenseBatchId || ""}
                  onChange={(v) => setExpenseBatchId(Number(v))}
                  placeholder="-- ব্যাচ সিলেক্ট করুন --"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  খরচের খাত <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      options={expenseTypesList}
                      value={expenseCategory}
                      onChange={(v) => setExpenseCategory(String(v))}
                      placeholder="-- খরচের খাত নির্বাচন করুন --"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewExpenseTypeName("");
                      setIsExpenseTypeModalOpen(true);
                    }}
                    title="নতুন খরচের খাত তৈরি করুন"
                    className="w-[42px] h-[42px] shrink-0 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  টাকার পরিমাণ (৳) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  required
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  পরিশোধ মাধ্যম
                </label>
                <CustomSelect
                  options={[
                    { value: "Cash", label: "Cash (নগদ)" },
                    { value: "Bkash", label: "Bkash" },
                    { value: "Nagad", label: "Nagad" },
                    { value: "Bank", label: "Bank Transfer" },
                  ]}
                  value={expensePaymentMethod}
                  onChange={(v) => setExpensePaymentMethod(String(v))}
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">তারিখ</label>
                <CustomDatePicker
                  value={expenseDate}
                  onChange={setExpenseDate}
                  placeholder="তারিখ নির্বাচন করুন"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">বিবরণ</label>
                <input
                  type="text"
                  placeholder="খরচের বিবরণ..."
                  value={expenseNote}
                  onChange={(e) => setExpenseNote(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  খরচ সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK CREATE EXPENSE TYPE MODAL */}
      {isExpenseTypeModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <h3 className="font-bold text-sm">নতুন খরচের খাত যোগ করুন</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsExpenseTypeModalOpen(false)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateExpenseType}>
              <div className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                    খরচের খাতের নাম <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="যেমন: জাল ও নেট ক্রয়, মাছ পাহারাদার বেতন..."
                    value={newExpenseTypeName}
                    onChange={(e) => setNewExpenseTypeName(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    এখানে যুক্ত করলে খরচের খাতটি সরাসরি খরচসমূহ (Expenses) পেজেও যোগ হয়ে যাবে।
                  </p>
                </div>
              </div>
              <div className="bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsExpenseTypeModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingExpenseType}
                  className="h-[38px] px-5 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingExpenseType && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 6: CREATE / EDIT POND MODAL
      ======================================================== */}
      {isPondModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col justify-between">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-sky-300" />
                <h3 className="font-bold text-sm">
                  {editingPond ? "পুকুর তথ্য সম্পাদনা (Edit Pond)" : "নতুন পুকুর রেজিস্ট্রেশন"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPondModalOpen(false);
                  setEditingPond(null);
                }}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePond} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  পুকুর কোড (Pond Code) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="উদাহরণ: POND-02"
                  value={pondCode}
                  onChange={(e) => setPondCode(e.target.value.toUpperCase())}
                  required
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white uppercase font-semibold"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  পুকুরের নাম <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="উদাহরণ: দক্ষিণ পুকুর - রুই চাষ"
                  value={pondName}
                  onChange={(e) => setPondName(e.target.value)}
                  required
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    আয়তন (শতাংশ)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={pondAreaDecimal}
                    onChange={(e) => setPondAreaDecimal(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    পানির গভীরতা (ফুট)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={pondDepthFeet}
                    onChange={(e) => setPondDepthFeet(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-semibold"
                  />
                </div>
              </div>

              {editingPond && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">স্ট্যাটাস</label>
                  <CustomSelect
                    options={[
                      { value: "ACTIVE", label: "ACTIVE (সক্রিয়)" },
                      { value: "FALLOW", label: "FALLOW (খালি)" },
                      { value: "MAINTENANCE", label: "MAINTENANCE (পরিচর্যাধীন)" },
                    ]}
                    value={pondStatus}
                    onChange={(v) => setPondStatus(String(v))}
                    searchThreshold={99}
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">অবস্থান</label>
                <input
                  type="text"
                  placeholder="খামার ব্লক / দাগ নম্বর..."
                  value={pondLocation}
                  onChange={(e) => setPondLocation(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">নোট</label>
                <input
                  type="text"
                  placeholder="অতিরিক্ত কোনো তথ্য..."
                  value={pondNote}
                  onChange={(e) => setPondNote(e.target.value)}
                  className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>

              </div>

              {/* Sticky Flush Footer */}
              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  onClick={() => {
                    setIsPondModalOpen(false);
                    setEditingPond(null);
                  }}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-semibold transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingPond ? "পরিবর্তন সংরক্ষণ করুন" : "পুকুর সেভ করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 6B: POND QUICK VIEW & EXPENSES LIST
      ======================================================== */}
      {viewPond && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Droplets className="w-5 h-5 text-sky-300" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">{viewPond.pond_name}</h3>
                  <p className="text-[11px] text-emerald-100 font-mono mt-0.5">
                    {viewPond.pond_code} • {viewPond.area_decimal} শতাংশ • গভীরতা {viewPond.water_depth_feet} ফুট
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewPond(null)}
                className="w-7 h-7 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1 min-h-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-500 block font-semibold">স্ট্যাটাস</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{viewPond.status}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-500 block font-semibold">চলমান ব্যাচ</span>
                  <span className="font-bold text-slate-800 dark:text-white">{viewPond.active_batches_count} টি</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-500 block font-semibold">অবস্থান</span>
                  <span className="font-bold text-slate-800 dark:text-white truncate block">{viewPond.location || "—"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                  <span className="text-[10px] text-indigo-700 dark:text-indigo-300 block font-bold">মোট অন্যান্য খরচ</span>
                  <span className="font-black text-indigo-700 dark:text-indigo-300">
                    {formatBdCurrency(viewPond.total_other_expenses || 0)}
                  </span>
                </div>
              </div>

              {viewPond.note && (
                <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 text-amber-900 dark:text-amber-200">
                  <span className="font-bold">পুকুর নোট: </span>
                  {viewPond.note}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-indigo-600" />
                    <span>এই পুকুরের ব্যাচভিত্তিক উৎপাদন খরচের তালিকা ({viewPond.expenses_list?.length || 0} টি)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const firstPondBatch = data?.batches.find((b) => b.pond_id === viewPond.id);
                      setViewPond(null);
                      if (firstPondBatch) setExpenseBatchId(firstPondBatch.id);
                      setIsExpenseModalOpen(true);
                    }}
                    className="h-[28px] px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>নতুন খরচ যোগ</span>
                  </button>
                </div>

                {!viewPond.expenses_list || viewPond.expenses_list.length === 0 ? (
                  <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400">
                    এই পুকুরে এখনো কোনো অন্যান্য উৎপাদন খরচ যুক্ত করা হয়নি।
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                          <th className="p-2.5">তারিখ ও ব্যাচ</th>
                          <th className="p-2.5">খরচের খাত</th>
                          <th className="p-2.5">বিবরণ</th>
                          <th className="p-2.5 text-right">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {viewPond.expenses_list.map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 whitespace-nowrap">
                              <div className="font-bold text-slate-800 dark:text-slate-200">{exp.date}</div>
                              <div className="text-[10px] font-mono text-slate-400">{exp.batch_no}</div>
                            </td>
                            <td className="p-2.5">
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold text-[10.5px]">
                                {exp.category}
                              </span>
                              <div className="text-[10px] text-slate-400 mt-0.5">{exp.payment_method}</div>
                            </td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 max-w-[220px] break-words">
                              {exp.details}
                            </td>
                            <td className="p-2.5 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                              {formatBdCurrency(exp.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewPond;
                  setViewPond(null);
                  handleOpenEditPond(target);
                }}
                className="h-[38px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>পুকুর সম্পাদনা</span>
              </button>
              <button
                type="button"
                onClick={() => setViewPond(null)}
                className="h-[38px] px-5 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ========================================================
          MODAL 6C: ADD NEW FISH SPECIES MODAL
      ======================================================== */}
      {isSpeciesModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] p-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Fish className="w-5 h-5 text-emerald-200" />
                <h3 className="font-bold text-sm">নতুন মাছের প্রজাতি যোগ (Add Fish Species)</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSpeciesModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSpecies} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    মাছের প্রজাতির নাম <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: রুই (Labeo rohita), পাবদা, শিং"
                    value={newSpeciesName}
                    onChange={(e) => setNewSpeciesName(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    বৈজ্ঞানিক নাম (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: Labeo rohita"
                    value={newSpeciesScientific}
                    onChange={(e) => setNewSpeciesScientific(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    গড় চাষের মেয়াদ (দিন)
                  </label>
                  <input
                    type="number"
                    min="30"
                    max="730"
                    value={newSpeciesCultureDays}
                    onChange={(e) => setNewSpeciesCultureDays(e.target.value)}
                    className="h-[42px] w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="shrink-0 bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 z-10">
                <button
                  type="button"
                  disabled={savingSpecies}
                  onClick={() => setIsSpeciesModalOpen(false)}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingSpecies}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  {savingSpecies && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>প্রজাতি সেভ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Batch Details Modal */}
      {viewBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Fish className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">মাছের ব্যাচ খতিয়ান ও বিবরণ</h3>
                  <p className="text-[11px] text-emerald-100 font-mono mt-0.5">{viewBatch.batch_no}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewBatch(null)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">পুকুর:</span>
                  <span className="font-bold text-slate-800 dark:text-white">{viewBatch.pond_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মাছের প্রজাতি:</span>
                  <span className="font-bold text-sky-600 dark:text-sky-400">{viewBatch.species_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">পোনা ছাড়ার তারিখ:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{viewBatch.stocking_date}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">বর্তমান স্ট্যাটাস:</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {viewBatch.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 block text-[10px]">মজুদ পোনা</span>
                  <span className="text-base font-black text-slate-800 dark:text-white">{viewBatch.fingerling_count.toLocaleString()} টি</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <span className="text-emerald-700 dark:text-emerald-400 block text-[10px] font-bold">বর্তমান জীবন্ত মাছ</span>
                  <span className="text-base font-black text-emerald-700 dark:text-emerald-400">{viewBatch.current_fish_count.toLocaleString()} টি</span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <span className="text-amber-700 dark:text-amber-400 block text-[10px] font-bold">সম্ভাব্য বায়োমাস</span>
                  <span className="text-base font-black text-amber-700 dark:text-amber-400">{viewBatch.estimated_biomass_kg.toLocaleString()} kg</span>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                  <span className="text-sky-700 dark:text-sky-400 block text-[10px] font-bold">মোট আহরণ</span>
                  <span className="text-base font-black text-sky-700 dark:text-sky-400">{viewBatch.harvested_kg.toLocaleString()} kg</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex justify-between items-center">
                <span className="text-emerald-800 dark:text-emerald-300 font-bold">মোট উৎপাদন ব্যয়:</span>
                <span className="text-lg font-black text-emerald-800 dark:text-emerald-300">
                  {formatBdCurrency(viewBatch.total_cost)}
                </span>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewBatch(null);
                    handleQuickSampling(viewBatch);
                  }}
                  className="flex-1 h-[36px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>নমুনা ওজন</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewBatch(null);
                    handleQuickExpense(viewBatch);
                  }}
                  className="flex-1 h-[36px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>অন্যান্য খরচ</span>
                </button>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setViewBatch(null)}
                className="h-[38px] px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Harvest Voucher Modal */}
      {viewHarvest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">মাছ আহরণ ভাউচার ও চালান</h3>
                  <p className="text-[11px] text-emerald-100 font-mono mt-0.5">{viewHarvest.harvest_no}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewHarvest(null)}
                className="w-7 h-7 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">পুকুর ও মাছের প্রজাতি:</span>
                  <span className="font-bold text-slate-800 dark:text-white">{viewHarvest.pond_name} ({viewHarvest.species_name})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ইনভেন্টরি প্রোডাক্ট:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{viewHarvest.product_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">আহরণের তারিখ:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{viewHarvest.date}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">আহরণের ধরণ:</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                    {viewHarvest.harvest_type === "FINAL" ? "চূড়ান্ত আহরণ" : "আংশিক আহরণ"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 block text-[10px]">মাছের সংখ্যা</span>
                  <span className="text-base font-black text-slate-800 dark:text-white">{viewHarvest.fish_count.toLocaleString()} টি</span>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                  <span className="text-sky-700 dark:text-sky-400 block text-[10px] font-bold">মোট ওজন</span>
                  <span className="text-base font-black text-sky-700 dark:text-sky-400">{viewHarvest.total_weight_kg.toLocaleString()} kg</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <span className="text-emerald-700 dark:text-emerald-400 block text-[10px] font-bold">গড় ওজন</span>
                  <span className="text-base font-black text-emerald-700 dark:text-emerald-400">{viewHarvest.avg_weight_kg} kg/pc</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-emerald-800 dark:text-emerald-300 font-bold">উৎপাদন ব্যয় / কেজি:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                    {formatBdCurrency(viewHarvest.cost_per_kg)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm pt-1 border-t border-emerald-200 dark:border-emerald-800">
                  <span className="text-emerald-900 dark:text-emerald-200 font-black">মোট বরাদ্দকৃত ব্যয়:</span>
                  <span className="font-black text-emerald-900 dark:text-emerald-200">
                    {formatBdCurrency(viewHarvest.cost_allocated)}
                  </span>
                </div>
              </div>

              {viewHarvest.note && (
                <div className="p-3 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-200 font-medium">
                  <span className="font-bold">বিক্রয় বিবরণ: </span>
                  {viewHarvest.note
                    .replace(/\|?\s*\[STAGE:(MEDIUM|LARGE)\]/g, "")
                    .replace(/\|?\s*\[SOLD_PCS:\d+\]/g, "")
                    .replace(/\|\s*\|/g, "|")
                    .trim()}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-[38px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>প্রিন্ট ভাউচার</span>
              </button>
              <button
                type="button"
                onClick={() => setViewHarvest(null)}
                className="h-[38px] px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Harvest Confirmation Modal */}
      {deleteHarvest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-rose-600 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-sm">আহরণ রেকর্ড বাতিল ও ইনভেন্টরি রিভার্স</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteHarvest(null)}
                className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 text-xs text-slate-700 dark:text-slate-300 space-y-3">
              <p>
                আপনি কি নিশ্চিত যে ভাউচার নম্বর <strong className="font-mono text-rose-600">{deleteHarvest.harvest_no}</strong>-এর আহরণ বাতিল করতে চান?
              </p>
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 font-medium">
                বাতিল করলে ইনভেন্টরি থেকে <strong>{deleteHarvest.total_weight_kg} কেজি মাছ</strong> বিয়োগ হবে এবং সংশ্লিষ্ট ব্যাচে <strong>{deleteHarvest.fish_count} টি জীবন্ত মাছ</strong> ফেরত যুক্ত হবে।
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDeleteHarvest(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-semibold text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deletingHarvest}
                onClick={handleDeleteHarvest}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deletingHarvest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>হ্যাঁ, বাতিল নিশ্চিত করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Batch Modal */}
      {editingBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-emerald-800 to-green-700 px-6 py-4 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <Pencil className="w-5 h-5 text-emerald-200" />
                <h3 className="font-bold text-base">মাছের ব্যাচ সম্পাদনা (Edit Fish Batch)</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBatch(null)}
                className="w-8 h-8 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditBatch} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 space-y-3.5 text-xs overflow-y-auto max-h-[70vh]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পুকুর নির্বাচন
                    </label>
                    <CustomSelect
                      options={
                        data?.ponds.map((p) => ({
                          value: String(p.id),
                          label: p.pond_name,
                        })) || []
                      }
                      value={editBatchFormData.pond_id}
                      onChange={(v) => setEditBatchFormData({ ...editBatchFormData, pond_id: String(v) })}
                      placeholder="পুকুর"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মাছের প্রজাতি
                    </label>
                    <CustomSelect
                      options={
                        data?.species.map((s) => ({
                          value: String(s.id),
                          label: s.species_name,
                        })) || []
                      }
                      value={editBatchFormData.species_id}
                      onChange={(v) => setEditBatchFormData({ ...editBatchFormData, species_id: String(v) })}
                      placeholder="প্রজাতি"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পোনা এন্ট্রি সংখ্যা <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editBatchFormData.fingerling_count}
                      onChange={(e) => setEditBatchFormData({ ...editBatchFormData, fingerling_count: e.target.value })}
                      className="w-full h-[42px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-bold focus:outline-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      বর্তমান জীবন্ত মাছ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={editBatchFormData.current_fish_count}
                      onChange={(e) => setEditBatchFormData({ ...editBatchFormData, current_fish_count: e.target.value })}
                      className="w-full h-[42px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-bold focus:outline-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      পোনার প্রারম্ভিক ওজন (গ্রাম)
                    </label>
                    <input
                      type="text"
                      placeholder="যেমন: ২০"
                      value={editBatchFormData.init_weight_g}
                      onChange={(e) => setEditBatchFormData({ ...editBatchFormData, init_weight_g: e.target.value })}
                      className="w-full h-[42px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:outline-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      মজুদের তারিখ
                    </label>
                    <CustomDatePicker
                      value={editBatchFormData.stocking_date}
                      onChange={(v) => setEditBatchFormData({ ...editBatchFormData, stocking_date: v })}
                      placeholder="তারিখ"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    স্ট্যাটাস
                  </label>
                  <CustomSelect
                    options={[
                      { value: "ACTIVE", label: "ACTIVE" },
                      { value: "PARTIALLY_HARVESTED", label: "PARTIALLY_HARVESTED" },
                      { value: "COMPLETED", label: "COMPLETED" },
                    ]}
                    value={editBatchFormData.status}
                    onChange={(v) => setEditBatchFormData({ ...editBatchFormData, status: String(v) })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মন্তব্য
                  </label>
                  <input
                    type="text"
                    value={editBatchFormData.note}
                    onChange={(e) => setEditBatchFormData({ ...editBatchFormData, note: e.target.value })}
                    placeholder="মন্তব্য (ঐচ্ছিক)"
                    className="w-full h-[42px] px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:outline-emerald-600"
                  />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingBatch(null)}
                  className="h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={editingBatchSaving}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-emerald-800 to-green-700 hover:from-emerald-900 hover:to-green-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {editingBatchSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>পরিবর্তন সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Batch Confirmation Modal */}
      {deleteBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden flex flex-col">
            <div className="bg-rose-600 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-sm">মাছের ব্যাচ মুছে ফেলার নিশ্চিতকরণ</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteBatch(null)}
                className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                আপনি কি নিশ্চিত যে ব্যাচ <strong className="font-mono text-rose-600">{deleteBatch.batch_no}</strong> ({deleteBatch.species_name}) মুছে ফেলতে চান?
              </p>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-[11px]">
                সতর্কতা: এই ব্যাচে কোনো আহরণ (Harvest) থাকলে তা মুছে ফেলা যাবে না।
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDeleteBatch(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-semibold text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deletingBatch}
                onClick={handleDeleteBatch}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deletingBatch ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>হ্যাঁ, মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Print-Only Harvest Voucher */}
      {viewHarvest && (
        <div className="print-only text-black bg-white">
          <div className="border-b-2 border-slate-900 pb-2 mb-3">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-lg font-black tracking-tight text-slate-900 m-0">ARAFAT POULTRY &amp; FISHERIES</h1>
                <p className="text-[11px] text-slate-600 font-medium m-0">Quality Products. Trusted Service.</p>
                <h2 className="text-xs font-bold text-slate-800 mt-1 uppercase tracking-wider">
                  মাছ আহরণ ও বিক্রি ভাউচার (FISH HARVEST VOUCHER)
                </h2>
              </div>
              <div className="text-right text-[10px] text-slate-600">
                <p>পুকুর: <strong className="text-slate-900">{viewHarvest.pond_name}</strong></p>
                <p>তারিখ: <strong>{viewHarvest.date}</strong></p>
              </div>
            </div>
          </div>

          <table className="w-full text-left border-collapse text-xs mb-4">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-900 text-slate-900 font-bold">
                <th className="p-2 border border-slate-300">প্রজাতি ও পণ্য</th>
                <th className="p-2 border border-slate-300 text-center">ধরণ</th>
                <th className="p-2 border border-slate-300 text-center">মাছের সংখ্যা</th>
                <th className="p-2 border border-slate-300 text-center">মোট ওজন</th>
                <th className="p-2 border border-slate-300 text-center">গড় ওজন</th>
                <th className="p-2 border border-slate-300 text-right">উৎপাদন ব্যয়/কেজি</th>
                <th className="p-2 border border-slate-300 text-right">মোট ব্যয়</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-2 border border-slate-300 font-bold">{viewHarvest.species_name} ({viewHarvest.product_name})</td>
                <td className="p-2 border border-slate-300 text-center">{viewHarvest.harvest_type === 'FINAL' ? 'চূড়ান্ত' : 'আংশিক'}</td>
                <td className="p-2 border border-slate-300 text-center font-mono">{viewHarvest.fish_count} টি</td>
                <td className="p-2 border border-slate-300 text-center font-bold font-mono">{viewHarvest.total_weight_kg} kg</td>
                <td className="p-2 border border-slate-300 text-center font-mono">{viewHarvest.avg_weight_kg} kg/pc</td>
                <td className="p-2 border border-slate-300 text-right">{formatBdCurrency(viewHarvest.cost_per_kg)}</td>
                <td className="p-2 border border-slate-300 text-right font-bold">{formatBdCurrency(viewHarvest.cost_allocated)}</td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-3 gap-8 pt-10 text-center text-xs text-slate-700">
            <div className="border-t border-slate-400 pt-1">আহরণকারী</div>
            <div className="border-t border-slate-400 pt-1">ওজনকারী</div>
            <div className="border-t border-slate-400 pt-1">খামার ইনচার্জ</div>
          </div>
        </div>
      )}
    </div>
  );
}