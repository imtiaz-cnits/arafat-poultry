"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Clock, Loader2, RotateCcw, CheckCircle2, X } from "lucide-react";
import { useToast } from "@/components/ui";

interface StageAgeDropdownProps {
  domain: "POULTRY" | "FISH";
  onUpdated: () => void;
  triggerClassName?: string;
}

export function StageAgeDropdown({
  domain,
  onUpdated,
  triggerClassName = "h-[38px]",
}: StageAgeDropdownProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stage1Max, setStage1Max] = useState<number>(44);
  const [stage2Max, setStage2Max] = useState<number>(119);
  const [draft1, setDraft1] = useState<string>("44");
  const [draft2, setDraft2] = useState<string>("119");
  const [draft3Min, setDraft3Min] = useState<string>("120");
  const [pos, setPos] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const isPoultry = domain === "POULTRY";
  const stage1Label = isPoultry ? "বাচ্চা মুরগি" : "পোনা মাছ";
  const stage2Label = isPoultry ? "মাঝারি মুরগি" : "মাঝারি মাছ";
  const stage3Label = isPoultry ? "বড় মুরগি" : "বড় মাছ";

  const loadConfig = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/settings/stage-ages?type=${domain}`, { cache: "no-store" });
      const json = await res.json();
      if (json.status === "success" && json.data) {
        const s1 = Number(json.data.stage1MaxDays ?? 44);
        const s2 = Number(json.data.stage2MaxDays ?? 119);
        setStage1Max(s1);
        setStage2Max(s2);
        setDraft1(String(s1));
        setDraft2(String(s2));
        setDraft3Min(String(s2 + 1));
      }
    } catch {
      // keep defaults
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, [domain]);

  const updatePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const panelWidth = Math.min(320, window.innerWidth - 24);
    const panelHeight = 290;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < panelHeight && rect.top > panelHeight;

    let left = rect.left;
    if (left + panelWidth > window.innerWidth - 12) {
      left = Math.max(12, rect.right - panelWidth);
    }
    if (left < 12) left = 12;

    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      openUp,
    });
  };

  const handleToggle = () => {
    if (!open) {
      setDraft1(String(stage1Max));
      setDraft2(String(stage2Max));
      setDraft3Min(String(stage2Max + 1));
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onReposition = () => updatePosition();

    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  const handleDraft1Change = (val: string) => {
    setDraft1(val);
    const n1 = parseInt(val, 10);
    const n2 = parseInt(draft2, 10);
    if (Number.isFinite(n1) && n1 >= 1 && (!Number.isFinite(n2) || n2 <= n1)) {
      const next2 = n1 + 1;
      setDraft2(String(next2));
      setDraft3Min(String(next2 + 1));
    }
  };

  const handleDraft2Change = (val: string) => {
    setDraft2(val);
    const n2 = parseInt(val, 10);
    if (Number.isFinite(n2) && n2 >= 2) {
      setDraft3Min(String(n2 + 1));
    }
  };

  const handleDraft3MinChange = (val: string) => {
    setDraft3Min(val);
    const n3 = parseInt(val, 10);
    if (Number.isFinite(n3) && n3 >= 3) {
      setDraft2(String(n3 - 1));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const s1 = parseInt(draft1, 10);
    const s2 = parseInt(draft2, 10);

    if (!Number.isFinite(s1) || s1 < 1) {
      toast.error(`${stage1Label}-এর সর্বোচ্চ বয়স কমপক্ষে ১ দিন হতে হবে`, "সতর্কতা");
      return;
    }
    if (!Number.isFinite(s2) || s2 <= s1) {
      toast.error(`${stage2Label}-এর সর্বোচ্চ বয়স অবশ্যই ${stage1Label}-এর চেয়ে বেশি হতে হবে`, "সতর্কতা");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch("/api/settings/stage-ages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: domain,
          stage1MaxDays: s1,
          stage2MaxDays: s2,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        setStage1Max(json.data.stage1MaxDays);
        setStage2Max(json.data.stage2MaxDays);
        setDraft1(String(json.data.stage1MaxDays));
        setDraft2(String(json.data.stage2MaxDays));
        setDraft3Min(String(json.data.stage2MaxDays + 1));
        toast.success(json.message || "বয়সের ধাপ সফলভাবে আপডেট হয়েছে!", "সফল");
        setOpen(false);
        onUpdated();
      } else {
        toast.error(json.message || "সংরক্ষণ করা যায়নি", "ত্রুটি");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      setSaving(true);
      const res = await fetch("/api/settings/stage-ages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: domain, reset: true }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        setStage1Max(json.data.stage1MaxDays);
        setStage2Max(json.data.stage2MaxDays);
        setDraft1(String(json.data.stage1MaxDays));
        setDraft2(String(json.data.stage2MaxDays));
        setDraft3Min(String(json.data.stage2MaxDays + 1));
        toast.success("বয়স ধাপ ডিফল্ট মানে (৪৪ / ১১৯ দিন) রিসেট হয়েছে", "সফল");
        setOpen(false);
        onUpdated();
      } else {
        toast.error(json.message || "রিসেট করা যায়নি", "ত্রুটি");
      }
    } catch (err: any) {
      toast.error(err?.message || "সার্ভার এরর", "ত্রুটি");
    } finally {
      setSaving(false);
    }
  };

  const s1Num = Math.max(1, parseInt(draft1, 10) || 1);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={`inline-flex items-center justify-between gap-2 px-3 rounded-xl border border-[#cbd5e1] dark:border-[#334155] bg-slate-50 dark:bg-[#1e293b] hover:border-emerald-600 dark:hover:border-emerald-500 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
          open ? "ring-2 ring-emerald-600/30 border-emerald-600" : ""
        } ${triggerClassName}`}
        title="ধাপ অনুযায়ী বয়স নির্ধারণ করুন"
      >
        <span className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400 shrink-0" />
          <span>বয়স নির্ধারণ</span>
          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/70 text-[10px] font-extrabold leading-none">
            {loading ? "..." : `${stage1Max}/${stage2Max} দিন`}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 shrink-0 ${
            open ? "rotate-180 text-[#166534]" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              transform: pos.openUp ? "translateY(-100%)" : "none",
            }}
            className="w-[310px] max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#0f172a] border border-[#cbd5e1] dark:border-[#334155] shadow-2xl z-[9999] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-200" />
                <span className="text-xs font-bold">
                  বয়স ধাপ নির্ধারণ ({isPoultry ? "মুরগি" : "মাছ"})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-5 h-5 rounded-full bg-[#dc2626] hover:bg-red-700 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-3 space-y-2.5 text-xs">
              {/* Stage 1 */}
              <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-amber-700 dark:text-amber-400 text-[11.5px]">
                    ১ম ধাপ ({stage1Label})
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    ০ দিন থেকে সর্বোচ্চ
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-bold text-slate-400">০ –</span>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={draft1}
                    onChange={(e) => handleDraft1Change(e.target.value)}
                    className="w-14 h-7 px-1.5 text-center font-black text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                  />
                  <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">দিন</span>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="p-2 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sky-700 dark:text-sky-400 text-[11.5px]">
                    ২য় ধাপ ({stage2Label})
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {s1Num + 1} দিন থেকে সর্বোচ্চ
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-bold text-slate-400">{s1Num + 1} –</span>
                  <input
                    type="number"
                    min={s1Num + 1}
                    max={3650}
                    required
                    value={draft2}
                    onChange={(e) => handleDraft2Change(e.target.value)}
                    className="w-14 h-7 px-1.5 text-center font-black text-xs rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                  />
                  <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">দিন</span>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="p-2 rounded-xl bg-orange-50/70 dark:bg-orange-950/25 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-orange-600 dark:text-orange-400 text-[11.5px]">
                    ৩য় ধাপ ({stage3Label})
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    সর্বনিম্ন বয়স ও তার বেশি
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min={s1Num + 2}
                    max={3651}
                    required
                    value={draft3Min}
                    onChange={(e) => handleDraft3MinChange(e.target.value)}
                    className="w-14 h-7 px-1.5 text-center font-black text-xs rounded-lg border border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                  />
                  <span className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">+ দিন</span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>ডিফল্ট</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-8 px-3.5 rounded-lg bg-gradient-to-r from-[#14532d] via-[#166534] to-[#15803d] hover:from-[#0f3d21] hover:to-[#14532d] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs transition-all"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </>
  );
}
