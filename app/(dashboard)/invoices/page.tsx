"use client";

import { useEffect, useState } from "react";
import {
  Receipt,
  Search,
  Printer,
  Eye,
  Wallet,
  X,
  Loader2,
  Calendar,
  CheckCircle,
  AlertCircle,
  Clock,
  UserCheck,
  FileText,
  DollarSign,
  ArrowRight,
  Truck,
  RotateCcw,
  Trash2,
  Pencil,
} from "lucide-react";
import Link from "next/link";
import { formatBdCurrency } from "@/lib/utils";
import { formatBoxAndPcs, formatTileOrItemQty, formatOrderQty } from "@/lib/tiles-calculator";
import { ThermalReceiptModal } from "@/components/pos/thermal-receipt";

import { CustomSelect, Pagination, TableSkeleton, PageSkeleton, DeleteConfirmModal } from "@/components/ui";
import { useToast } from "@/components/ui/toast";

interface Invoice {
  id: number;
  order_no: string;
  invoice_date: string | null;
  customer_id: number;
  customer_name: string;
  customer_mobile: string;
  customer_address: string;
  customer_prev_due: number;
  cashier: string;
  sub_total: number;
  delivery_charge: number;
  discount_amount: number;
  return_adjustment_amount: number;
  net_payable: number;
  paid_amount: number;
  due_amount: number;
  payment_method: string;
  payment_status: string;
  total_items: number;
  order_note?: string | null;
  challan_status?: string;
  has_pending_tiles?: boolean;
  has_tiles?: boolean;
  has_challan?: boolean;
  challan_id?: number | null;
  challan_no?: string | null;
  details: Array<{
    id: number;
    product_name: string;
    tile_size?: string | null;
    sqft_per_box?: number | null;
    pcs_per_box?: number | null;
    grade?: string | null;
    surface_finish?: string | null;
    category?: string | null;
    category_id?: number | null;
    quantity: number;
    selling_price: number;
    unit: string;
    line_total: number;
  }>;
  payments: Array<{
    id: number;
    paid_amount: number;
    payment_method: string;
    payment_status: string;
    transaction_id?: string | null;
  }>;
}

export default function InvoicesPage() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Challan Modal State
  const [isChallanModalOpen, setIsChallanModalOpen] = useState(false);
  const [challanOrderId, setChallanOrderId] = useState<number | null>(null);

  // Modals
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isCollectDueOpen, setIsCollectDueOpen] = useState(false);
  const [thermalReceiptData, setThermalReceiptData] = useState<any | null>(null);

  // Due collection state
  const [dueCollectData, setDueCollectData] = useState({
    paid_amount: "",
    discount_amount: "0",
    payment_method: "Cash",
    transaction_id: "",
    note: "",
  });
  const [submittingDue, setSubmittingDue] = useState(false);

  // Delete Invoice state
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);

  const handleDeleteInvoice = (inv: Invoice) => {
    if (Number(inv.paid_amount || 0) > 0) {
      toast.error("এই চালানে লেনদেন/টাকা পরিশোধ বিদ্যমান থাকায় চালানটি মুছে ফেলা সম্ভব নয়!", "মুছে ফেলা অসম্ভব");
      return;
    }
    setInvoiceToDelete(inv);
  };

  const confirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;
    try {
      setIsDeletingInvoice(true);
      const res = await fetch(`/api/invoices/${invoiceToDelete.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.status === "success") {
        toast.success(data.message || "চালান সফলভাবে মুছে ফেলা হয়েছে!", "সফল");
        setInvoiceToDelete(null);
        loadInvoices();
      } else {
        toast.error(data.message || "চালান মুছে ফেলা যায়নি", "ব্যর্থ");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setIsDeletingInvoice(false);
    }
  };

  const loadInvoices = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/invoices?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data.status === "success") {
        setInvoices(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, [search]);

  // Handle Due Collection Submission
  const handleCollectDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !dueCollectData.paid_amount) return;

    try {
      setSubmittingDue(true);
      const res = await fetch("/api/customers/due-collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: selectedInvoice.customer_id,
          order_id: selectedInvoice.id,
          paid_amount: dueCollectData.paid_amount,
          discount_amount: dueCollectData.discount_amount,
          payment_method: dueCollectData.payment_method,
          transaction_id: dueCollectData.transaction_id,
          note: dueCollectData.note,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setIsCollectDueOpen(false);
        setSelectedInvoice(null);
        setCurrentPage(1);
        loadInvoices();
      } else {
        toast.error(data.message || "বকেয়া আদায় ব্যর্থ হয়েছে");
      }
    } catch (err) {
      toast.error("সার্ভার যোগাযোগ ত্রুটি");
    } finally {
      setSubmittingDue(false);
    }
  };

  // Trigger 80mm receipt
  const triggerThermalReceipt = (inv: Invoice) => {
    setThermalReceiptData({
      id: inv.id,
      order_no: inv.order_no,
      has_tiles: Boolean(
        inv.has_tiles ||
        inv.has_pending_tiles ||
        inv.has_challan ||
        (inv.challan_status && inv.challan_status !== "NOT_REQUIRED")
      ),
      challan_status: inv.challan_status,
      invoice_date: inv.invoice_date || new Date().toISOString().split("T")[0],
      customer: {
        customer_name: inv.customer_name,
        mobile: inv.customer_mobile,
        address_details: inv.customer_address,
      },
      cashier: inv.cashier,
      sub_total: inv.sub_total,
      discount_amount: inv.discount_amount,
      delivery_charge: inv.delivery_charge,
      return_adjustment_amount: inv.return_adjustment_amount,
      paid_amount: inv.paid_amount,
      due_amount: inv.due_amount,
      previous_due_amount: inv.customer_prev_due,
      payment_method: inv.payment_method,
      order_note: inv.order_note,
      details: inv.details.map((d) => ({
        product_name: d.product_name,
        tile_size: d.tile_size,
        sqft_per_box: d.sqft_per_box,
        grade: d.grade,
        quantity: d.quantity,
        price: d.selling_price,
        total: d.line_total,
      })),
    });
  };

  // Category matcher for Poultry / Fish / Eggs invoice filter
  const matchesInvoiceCategory = (inv: Invoice, filter: string): boolean => {
    if (filter === "all") return true;
    return (inv.details || []).some((d) => {
      const sf = (d.surface_finish || "").toUpperCase();
      const cat = (d.category || "").toLowerCase();
      const name = (d.product_name || "").toLowerCase();
      const isFeed =
        cat.includes("feed") ||
        cat.includes("ফিড") ||
        name.includes("feed") ||
        name.includes("ফিড") ||
        name.includes("বস্তা") ||
        name.includes("খাবার");
      if (isFeed) return false;

      if (filter === "EGGS") {
        return (
          sf === "EGG_BROKEN" ||
          cat.includes("egg") ||
          cat.includes("ডিম") ||
          name.includes("ডিম") ||
          name.includes("egg")
        );
      }
      if (filter === "FISH") {
        return (
          sf.startsWith("FISH_BATCH:") ||
          cat.includes("fish") ||
          cat.includes("মাছ") ||
          cat.includes("aqua") ||
          name.includes("মাছ") ||
          name.includes("fish") ||
          name.includes("রুই") ||
          name.includes("কাতলা") ||
          name.includes("পাঙ্গাস") ||
          name.includes("পাঙ্গাশ") ||
          name.includes("তেলাপিয়া") ||
          name.includes("তেলাপিয়া") ||
          name.includes("মৃগেল") ||
          name.includes("পোনা") ||
          name.includes("কার্প")
        );
      }
      if (filter === "POULTRY") {
        if (name.includes("ডিম") || name.includes("egg") || cat.includes("ডিম") || cat.includes("egg")) {
          return false;
        }
        return (
          sf.startsWith("FLOCK:") ||
          cat.includes("poultry") ||
          cat.includes("chicken") ||
          cat.includes("মুরগি") ||
          name.includes("মুরগি") ||
          name.includes("chicken") ||
          name.includes("broiler") ||
          name.includes("ব্রয়লার") ||
          name.includes("লেয়ার") ||
          name.includes("layer") ||
          name.includes("সোনালী") ||
          name.includes("sonali") ||
          name.includes("ফাউমি") ||
          name.includes("বাচ্চা")
        );
      }
      return true;
    });
  };

  // Filtered invoices
  const filteredInvoices = invoices.filter((inv) => {
    if (!matchesInvoiceCategory(inv, categoryFilter)) return false;
    if (statusFilter === "paid" && inv.payment_status !== "Paid") return false;
    if (statusFilter === "due" && inv.due_amount <= 0) return false;
    if (statusFilter === "partial" && inv.payment_status !== "Partial Paid") return false;
    return true;
  });

  const startIndex = (currentPage - 1) * pageSize;
  const displayedInvoices = filteredInvoices.slice(startIndex, startIndex + pageSize);

  const totalSalesRevenue = invoices.reduce((sum, inv) => sum + inv.net_payable, 0);
  const totalSalesDue = invoices.reduce((sum, inv) => sum + inv.due_amount, 0);

  if (loading && invoices.length === 0) {

    return <PageSkeleton />;

  }

  return (
    <div className="space-y-4">
      {/* 1. Header & Summary Statistics (Strict Marss Corp Rule) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0f172a] p-4 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-100 dark:border-rose-900/40 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white m-0 leading-tight">
              বিক্রয় মেমো রেজিস্টার (Sales Invoices)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
              কাস্টমার বিক্রয় মেমো, পেমেন্ট, চালান প্রিন্ট ও বকেয়া আদায়ের সমন্বিত হিসাব
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Revenue */}
          <div className="h-[38px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 flex items-center gap-2">
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
              মোট বিক্রয়:
            </span>
            <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">
              {formatBdCurrency(totalSalesRevenue)}
            </span>
          </div>

          {/* Sales Due */}
          <div className="h-[38px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 flex items-center gap-2">
            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase">
              মোট বকেয়া:
            </span>
            <span className="text-xs font-black text-rose-800 dark:text-rose-300">
              {formatBdCurrency(totalSalesDue)}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Search & Status Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0f172a] p-3 rounded-2xl border border-[#cbd5e1] dark:border-[#334155]">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by Invoice #, Customer name, or mobile..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        {/* Category Filter Dropdown + Status Filter Tabs */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="w-[175px] shrink-0">
            <CustomSelect
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(String(val));
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "সব ইনভয়েস (All)" },
                { value: "POULTRY", label: "মুরগির ইনভয়েস" },
                { value: "FISH", label: "মাছের ইনভয়েস" },
                { value: "EGGS", label: "ডিমের ইনভয়েস" },
              ]}
              placeholder="ইনভয়েস ফিল্টার..."
              searchThreshold={99}
              triggerClassName="h-[34px] min-h-[34px] px-3 rounded-lg text-xs font-bold"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { label: "All Invoices", value: "all" },
              { label: "Paid", value: "paid" },
              { label: "Partial Paid", value: "partial" },
              { label: "Due", value: "due" },
            ].map((tab) => (
              <button
                key={tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setCurrentPage(1);
                }}
                className={`h-[32px] px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${statusFilter === tab.value
                  ? "bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white shadow-xs"
                  : "bg-slate-100 dark:bg-[#1e293b] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Desktop Table (Strict Marss Corp Rule: Solid Emerald Header #15803d) */}
      <div className="hidden md:block bg-white dark:bg-[#0f172a] rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="table-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white font-bold whitespace-nowrap">
                <th className="text-center w-[50px] p-[10px]">ক্র: নং</th>
                <th className="p-[10px]">মেমো নং ও তারিখ</th>
                <th className="p-[10px]">কাস্টমার</th>
                <th className="text-center p-[10px]">আইটেম</th>
                <th className="text-right p-[10px]">পরিশোধযোগ্য</th>
                <th className="text-right p-[10px]">পরিশোধিত</th>
                <th className="text-right p-[10px]">বকেয়া</th>
                <th className="text-center p-[10px]">স্ট্যাটাস</th>
                <th className="text-center w-36 p-[10px]">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center text-slate-400 p-[10px]">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-rose-600" />
                    <span>Loading invoices...</span>
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-slate-400 font-bold p-[10px]">
                    No invoices matching the search criteria.
                  </td>
                </tr>
              ) : (
                displayedInvoices.map((inv, idx) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="text-center font-bold text-slate-500 p-[10px]">
                      {startIndex + idx + 1}
                    </td>
                    <td className="p-[10px]">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:text-[#166534] dark:hover:text-emerald-400 hover:underline font-mono text-xs inline-block transition-colors"
                        title="মেমো বিস্তারিত দেখুন"
                      >
                        {inv.order_no}
                      </Link>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{inv.invoice_date || "N/A"}</span>
                      </div>
                    </td>
                    <td className="p-[10px]">
                      {inv.customer_id ? (
                        <Link
                          href={`/customers/${inv.customer_id}`}
                          className="font-bold text-slate-800 dark:text-slate-200 hover:text-[#166534] dark:hover:text-emerald-400 hover:underline inline-block transition-colors"
                          title="কাস্টমার প্রোফাইল দেখুন"
                        >
                          {inv.customer_name}
                        </Link>
                      ) : (
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {inv.customer_name}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">{inv.customer_mobile}</div>
                    </td>
                    <td className="text-center p-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatOrderQty(inv.details, inv.total_items, inv.has_tiles)}
                      </span>
                    </td>
                    <td className="text-right font-black text-slate-900 dark:text-white p-[10px]">
                      {formatBdCurrency(inv.net_payable)}
                    </td>
                    <td className="text-right font-bold text-emerald-600 dark:text-emerald-400 p-[10px]">
                      {formatBdCurrency(inv.paid_amount)}
                    </td>
                    <td className="text-right p-[10px]">
                      <span
                        className={`font-black ${inv.due_amount > 0 ? "text-rose-600" : "text-emerald-600"
                          }`}
                      >
                        {formatBdCurrency(inv.due_amount)}
                      </span>
                    </td>
                    <td className="text-center p-[10px]">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${inv.payment_status === "Paid"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : inv.payment_status === "Partial Paid"
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          }`}
                      >
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="text-center p-[10px]">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* View Invoice Bill */}
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                          title="View Invoice Bill"
                        >
                          <Eye className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        </Link>

                        {/* Thermal Print */}
                        <button
                          type="button"
                          onClick={() => triggerThermalReceipt(inv)}
                          className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
                          title="Print 80mm Cash Receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {/* Delivery Challan Action - Strictly only if invoice has Tiles */}
                        {Boolean(inv.has_tiles || inv.has_pending_tiles || inv.has_challan || (inv.challan_status && inv.challan_status !== "NOT_REQUIRED")) && (
                          <button
                            type="button"
                            onClick={() => {
                              setChallanOrderId(inv.id);
                              setIsChallanModalOpen(true);
                            }}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${inv.has_challan
                              ? "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                              : inv.has_pending_tiles
                                ? "bg-amber-100 hover:bg-amber-200 dark:bg-amber-950 text-amber-800 dark:text-amber-300 animate-pulse"
                                : "bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                              }`}
                            title={
                              inv.has_challan
                                ? `View Challan (${inv.challan_no})`
                                : inv.has_pending_tiles
                                  ? "Generate Delivery Challan for Tiles"
                                  : "View Challan"
                            }
                          >
                            <Truck className="w-3.5 h-3.5" />
                          </button>
                        )}



                        {/* Delete Invoice */}
                        <button
                          type="button"
                          onClick={() => handleDeleteInvoice(inv)}
                          className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 flex items-center justify-center transition-colors cursor-pointer"
                          title="চালান মুছে ফেলুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Collect Due */}
                        {inv.due_amount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedInvoice(inv);
                              setDueCollectData({
                                paid_amount: String(inv.due_amount),
                                discount_amount: "0",
                                payment_method: "Cash",
                                transaction_id: "",
                                note: `Due collection for ${inv.order_no}`,
                              });
                              setIsCollectDueOpen(true);
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] flex items-center gap-1 transition-colors cursor-pointer"
                            title="Collect Due Payment"
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Collect</span>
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

        {/* Pagination Controls Desktop */}
        <Pagination
          currentPage={currentPage}
          totalItems={filteredInvoices.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          pageSizeOptions={[20, 50, 100, 200, 500]}
        />
      </div>

      {/* 4. Mobile Card View */}
      <div className="block md:hidden space-y-2.5">
        {displayedInvoices.map((inv) => (
          <div
            key={inv.id}
            className="bg-white dark:bg-[#0f172a] p-3.5 rounded-2xl border border-[#cbd5e1] dark:border-[#334155] shadow-xs space-y-2"
          >
            <div className="flex items-start justify-between">
              <div>
                <Link
                  href={`/invoices/${inv.id}`}
                  className="font-mono font-bold text-xs text-slate-900 dark:text-white hover:text-[#166534] hover:underline block"
                >
                  {inv.order_no}
                </Link>
                {inv.customer_id ? (
                  <Link
                    href={`/customers/${inv.customer_id}`}
                    className="text-[11px] font-semibold text-emerald-600 hover:underline block"
                  >
                    {inv.customer_name} ({inv.customer_mobile})
                  </Link>
                ) : (
                  <p className="text-[11px] font-semibold text-emerald-600">
                    {inv.customer_name} ({inv.customer_mobile})
                  </p>
                )}
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${inv.payment_status === "Paid"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-rose-100 text-rose-700"
                  }`}
              >
                {inv.payment_status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-[#1e293b] p-2 rounded-xl">
              <div>
                <span className="text-[10px] text-slate-400 block">Net Payable:</span>
                <span className="font-bold">{formatBdCurrency(inv.net_payable)}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">
                  Due Amount:
                </span>
                <span
                  className={`font-black ${inv.due_amount > 0
                    ? "text-rose-600"
                    : "text-emerald-600"
                    }`}
                >
                  {formatBdCurrency(inv.due_amount)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {/* Print Button */}
              <button
                type="button"
                onClick={() => triggerThermalReceipt(inv)}
                className="h-[30px] w-full px-3 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>



              {/* Delete Button */}
              <button
                type="button"
                onClick={() => handleDeleteInvoice(inv)}
                className="h-[30px] w-full px-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              {/* View Button */}
              <Link
                href={`/invoices/${inv.id}`}
                className="h-[30px] w-full px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center"
              >
                View
              </Link>
            </div>
          </div>
        ))}

        {/* Pagination Controls Mobile */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-[#cbd5e1] dark:border-[#334155] overflow-hidden">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredInvoices.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={[20, 50, 100, 200, 500]}
          />
        </div>
      </div>

      {/* 5. VIEW INVOICE DETAILS MODAL */}
      {isDetailModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0f172a] rounded-[16px] shadow-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] max-h-[90vh] flex flex-col">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-white" />
                <h3 className="text-sm font-bold tracking-wide uppercase m-0 text-white">
                  Invoice Details: {selectedInvoice.order_no}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                
                <button
                  type="button"
                  onClick={() => triggerThermalReceipt(selectedInvoice)}
                  className="h-[30px] p-3 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="w-[28px] h-[28px] rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer transition-colors shadow-xs"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Customer & Invoice Meta */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-[#1e293b] p-3 rounded-xl border border-[#cbd5e1] dark:border-[#334155] text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Customer:</span>
                  <strong className="text-slate-800 dark:text-white font-bold">
                    {selectedInvoice.customer_name}
                  </strong>
                  <div className="text-slate-500">{selectedInvoice.customer_mobile}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {selectedInvoice.customer_address}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Date / Cashier:</span>
                  <strong>{selectedInvoice.invoice_date}</strong>
                  <div className="text-slate-500">Cashier: {selectedInvoice.cashier}</div>
                  <div className="text-slate-500">Method: {selectedInvoice.payment_method}</div>
                </div>
              </div>

              {/* Line Items */}
              <div className="rounded-xl border border-[#cbd5e1] dark:border-[#334155] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#1e293b] font-bold">
                    <tr>
                      <th className="p-[10px]">আইটেম</th>
                      <th className="text-center w-16 p-[10px]">পরিমাণ</th>
                      <th className="text-right w-24 p-[10px]">দর (৳)</th>
                      <th className="text-right w-28 p-[10px]">মোট (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedInvoice.details.map((d) => (
                      <tr key={d.id}>
                        <td className="font-medium p-[10px]">
                          <div>{d.product_name}</div>
                          {(d.tile_size || d.sqft_per_box) && (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              {d.tile_size && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                  📐 {d.tile_size}
                                </span>
                              )}
                              {d.sqft_per_box && (
                                <span className="text-[9px] font-medium text-slate-500">
                                  ({(d.quantity * d.sqft_per_box).toFixed(1)} Sft)
                                </span>
                              )}
                              {d.grade && (
                                <span className="text-[9px] font-bold text-emerald-600">
                                  ★ {d.grade}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="text-center font-bold whitespace-nowrap p-[10px]">
                          {formatTileOrItemQty(d.quantity, d)}
                        </td>
                        <td className="text-right p-[10px]">{d.selling_price.toFixed(2)}</td>
                        <td className="text-right font-bold p-[10px]">{d.line_total.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Breakdown */}
              <div className="bg-slate-50 dark:bg-[#1e293b] p-3.5 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <strong>{formatBdCurrency(selectedInvoice.sub_total)}</strong>
                </div>
                {selectedInvoice.delivery_charge > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Delivery Charge:</span>
                    <span>+{formatBdCurrency(selectedInvoice.delivery_charge)}</span>
                  </div>
                )}
                {selectedInvoice.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Discount:</span>
                    <span>-{formatBdCurrency(selectedInvoice.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black pt-1 border-t border-slate-200 dark:border-slate-800 text-sm">
                  <span>Net Payable:</span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {formatBdCurrency(selectedInvoice.net_payable)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Paid ({selectedInvoice.payment_method}):</span>
                  <span>{formatBdCurrency(selectedInvoice.paid_amount)}</span>
                </div>
                <div className="flex justify-between text-rose-600 font-black">
                  <span>Due Balance:</span>
                  <span>{formatBdCurrency(selectedInvoice.due_amount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. COLLECT DUE MODAL */}
      {isCollectDueOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-[#0f172a] rounded-[16px] shadow-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] max-h-[90vh] flex flex-col">
            <div className="modal-header-brand bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-white" />
                <h3 className="text-sm font-bold tracking-wide uppercase m-0 text-white">
                  Collect Customer Due
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCollectDueOpen(false)}
                className="w-[28px] h-[28px] rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer transition-colors shadow-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCollectDue} className="p-5 space-y-3.5 flex-1 overflow-y-auto custom-scrollbar">
              <div className="bg-slate-50 dark:bg-[#1e293b] p-3 rounded-xl border border-[#cbd5e1] dark:border-[#334155] space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice:</span>
                  <strong className="font-mono">{selectedInvoice.order_no}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <strong className="font-bold">{selectedInvoice.customer_name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice Due:</span>
                  <strong className="font-black text-rose-600">
                    {formatBdCurrency(selectedInvoice.due_amount)}
                  </strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Collected Amount (৳) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={dueCollectData.paid_amount}
                  onChange={(e) =>
                    setDueCollectData({ ...dueCollectData, paid_amount: e.target.value })
                  }
                  className="w-full h-[42px] px-3 text-xs bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] rounded-xl text-slate-900 dark:text-slate-100 font-black text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Discount / Concession (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={dueCollectData.discount_amount}
                  onChange={(e) =>
                    setDueCollectData({ ...dueCollectData, discount_amount: e.target.value })
                  }
                  className="w-full h-[42px] px-3 text-xs bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Payment Method
                </label>
                <CustomSelect
                  value={dueCollectData.payment_method}
                  onChange={(val) =>
                    setDueCollectData({ ...dueCollectData, payment_method: val })
                  }
                  options={[
                    { value: "Cash", label: "Cash" },
                    { value: "bKash", label: "bKash" },
                    { value: "Nagad", label: "Nagad" },
                    { value: "Rocket", label: "Rocket" },
                    { value: "Bank", label: "Bank Transfer" },
                    { value: "Card", label: "Card" },
                  ]}
                  placeholder="Select Payment Method"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Transaction ID / Ref
                </label>
                <input
                  type="text"
                  placeholder="Optional reference"
                  value={dueCollectData.transaction_id}
                  onChange={(e) =>
                    setDueCollectData({ ...dueCollectData, transaction_id: e.target.value })
                  }
                  className="w-full h-[42px] px-3 text-xs bg-slate-50 dark:bg-[#1e293b] border border-[#cbd5e1] dark:border-[#334155] rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCollectDueOpen(false)}
                  disabled={submittingDue}
                  className="h-[38px] px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDue}
                  className="h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {submittingDue && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Collection</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. THERMAL RECEIPT MODAL */}
      {invoiceToDelete && (
        <DeleteConfirmModal
          isOpen={!!invoiceToDelete}
          onClose={() => setInvoiceToDelete(null)}
          onConfirm={confirmDeleteInvoice}
          title="চালান মুছে ফেলা"
          warningMessage={`আপনি কি নিশ্চিতভাবে ${invoiceToDelete.order_no} মেমোটি মুছে ফেলতে চান? চালান মুছে ফেললে পণ্যের স্টক স্বয়ংক্রিয়ভাবে ফেরত যুক্ত হবে।`}
          isLoading={isDeletingInvoice}
        />
      )}

      {thermalReceiptData && (
        <ThermalReceiptModal
          receiptData={thermalReceiptData}
          onClose={() => setThermalReceiptData(null)}
          onOpenChallan={(oid) => {
            setChallanOrderId(oid);
            setIsChallanModalOpen(true);
          }}
        />
      )}

      
    </div>
  );
}
