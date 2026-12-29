import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

const CACHE_KEY = "medication_schedules_v1";
const APPLICATIONS_CACHE_KEY = "medication_applications_v1";

type TxClient = Prisma.TransactionClient;

interface MedicationSchedule {
  id: number | string;
  medicine_name: string;
  target_type: string;
  target_name: string;
  disease: string;
  dosage: string;
  frequency: string;
  time_of_day: string;
  status: string;
  last_applied_date: string;
  next_due_date: string;
  applied_dates: string[];
  note: string;
  created_at: string;
  updated_at?: string;
}

interface MedicationApplication {
  id: number | string;
  schedule_id: number;
  medicine_name: string;
  target_type: string;
  target_name: string;
  disease: string;
  dosage: string;
  frequency: string;
  time_of_day: string;
  applied_date: string;
  applied_at: string;
  next_due_date: string;
  note: string;
}

const DEFAULT_SCHEDULES = [
  {
    id: 1,
    medicine_name: "রানিখেত ভ্যাকসিন (RDV / Lasota)",
    target_type: "POULTRY",
    target_name: "শেড #১ (লেয়ার শেড)",
    disease: "রানিখেত রোগ প্রতিরোধ",
    dosage: "১ ফোঁটা চোখে অথবা প্রতি ১০০০ পাখির জন্য ১০ লিটার ঠান্ডা পানিতে",
    frequency: "MONTHLY", // DAILY, WEEKLY, MONTHLY, YEARLY
    time_of_day: "MORNING", // MORNING, NOON, AFTERNOON, NIGHT
    status: "SCHEDULED",
    last_applied_date: "2026-10-15",
    next_due_date: "2026-11-15",
    applied_dates: [] as string[],
    note: "ভ্যাকসিন তৈরির ২ ঘণ্টার মধ্যে পানি শেষ করতে হবে। ক্লোরিনমুক্ত পানিতে মিশাতে হবে।",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    medicine_name: "গামবোরো ভ্যাকসিন (IBDV Intermediate Plus)",
    target_type: "POULTRY",
    target_name: "শেড #৩ (বাচ্চা শেড)",
    disease: "গামবোরো রোগ প্রতিরোধ",
    dosage: "১ ফোঁটা চোখে ড্রপার দিয়ে",
    frequency: "WEEKLY",
    time_of_day: "MORNING",
    status: "SCHEDULED",
    last_applied_date: "2026-10-25",
    next_due_date: "2026-11-05",
    applied_dates: [] as string[],
    note: "বাচ্চার ১০ম ও ১৮তম দিনে বুস্টার ডোজ প্রয়োগ করতে হবে।",
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    medicine_name: "ভিটামিন ও অ্যামাইনো এসিড (ACI Vitamino Plus)",
    target_type: "POULTRY",
    target_name: "সকল শেড (মুরগি ও বাচ্চা)",
    disease: "গ্রোথ ও ডিম উৎপাদন বৃদ্ধি",
    dosage: "১ মিলি প্রতি ২ লিটার খাবার পানিতে",
    frequency: "DAILY",
    time_of_day: "NOON",
    status: "ACTIVE",
    last_applied_date: "2026-11-03",
    next_due_date: "2026-11-04",
    applied_dates: [] as string[],
    note: "দুপুরের নরমাল খাবার পানির সাথে ৫-৬ ঘণ্টা খেতে দিতে হবে।",
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    medicine_name: "পুকুর শোধন চুন ও জিওলাইট (Agro Lime & Zeolite)",
    target_type: "FISH",
    target_name: "পুকুর #১ ও #২ (তেলাপিয়া ও রুই)",
    disease: "পানির পিএইচ (pH) নিয়ন্ত্রণ ও গ্যাস শোধন",
    dosage: "১ কেজি চুন + ৫০০ গ্রাম জিওলাইট প্রতি শতাংশে",
    frequency: "MONTHLY",
    time_of_day: "MORNING",
    status: "SCHEDULED",
    last_applied_date: "2026-10-10",
    next_due_date: "2026-11-10",
    applied_dates: [] as string[],
    note: "চুন ভিজিয়ে ঠান্ডা করে সকাল ৯টায় পুরো পুকুরে ছিটিয়ে দিতে হবে।",
    created_at: new Date().toISOString(),
  },
  {
    id: 5,
    medicine_name: "অক্সিজেন পাউডার / অক্সিফ্লো (Oxyflow)",
    target_type: "FISH",
    target_name: "পুকুর #১ (লাইভ ফিশ স্টক)",
    disease: "পানিতে তাৎক্ষণিক দ্রবীভূত অক্সিজেন বৃদ্ধি",
    dosage: "২০০ গ্রাম প্রতি শতাংশে",
    frequency: "DAILY",
    time_of_day: "NIGHT",
    status: "ACTIVE",
    last_applied_date: "2026-11-02",
    next_due_date: "2026-11-03",
    applied_dates: [] as string[],
    note: "মেঘলা দিনে বা ভোররাতে মাছ ভেসে উঠলে প্রয়োগ করতে হবে।",
    created_at: new Date().toISOString(),
  },
  {
    id: 6,
    medicine_name: "কৃমিনাশক ও লিভার টনিক (Levamisole + Livavit)",
    target_type: "POULTRY",
    target_name: "শেড #১ ও #২ (প্রাপ্তবয়স্ক লেয়ার)",
    disease: "কৃমি দমন ও লিভার সুরক্ষা",
    dosage: "২ মিলি প্রতি লিটার পানিতে",
    frequency: "MONTHLY",
    time_of_day: "AFTERNOON",
    status: "SCHEDULED",
    last_applied_date: "2026-10-05",
    next_due_date: "2026-11-05",
    applied_dates: [] as string[],
    note: "কৃমিনাশক দেওয়ার পরদিন টানা ৩ দিন লিভার টনিক দিতে হবে।",
    created_at: new Date().toISOString(),
  },
];

async function getStoredSchedules(): Promise<MedicationSchedule[]> {
  try {
    const row = await prisma.cache.findUnique({
      where: { key: CACHE_KEY },
    });
    if (row && row.value) {
      return JSON.parse(row.value) as MedicationSchedule[];
    }
  } catch (err) {
    console.error("Failed to read medication cache:", err);
  }

  // Seed default if not existing
  try {
    await prisma.cache.upsert({
      where: { key: CACHE_KEY },
      create: {
        key: CACHE_KEY,
        value: JSON.stringify(DEFAULT_SCHEDULES),
        expiration: 2147483647,
      },
      update: {},
    });
  } catch {}

  return DEFAULT_SCHEDULES;
}

async function getStoredSchedulesLocked(tx: TxClient): Promise<MedicationSchedule[]> {
  let rows = await tx.$queryRaw<Array<{ key: string; value: string }>>`
    SELECT \`key\`, \`value\` FROM \`cache\` WHERE \`key\` = ${CACHE_KEY} FOR UPDATE
  `;

  if (rows.length === 0) {
    await tx.cache.upsert({
      where: { key: CACHE_KEY },
      create: {
        key: CACHE_KEY,
        value: JSON.stringify(DEFAULT_SCHEDULES),
        expiration: 2147483647,
      },
      update: {},
    });
    rows = await tx.$queryRaw<Array<{ key: string; value: string }>>`
      SELECT \`key\`, \`value\` FROM \`cache\` WHERE \`key\` = ${CACHE_KEY} FOR UPDATE
    `;
  }

  if (rows[0]?.value) {
    try {
      const parsed = JSON.parse(rows[0].value);
      return Array.isArray(parsed) ? (parsed as MedicationSchedule[]) : [];
    } catch {
      return [];
    }
  }
  return [...DEFAULT_SCHEDULES];
}

async function saveSchedules(schedules: MedicationSchedule[], db: TxClient | typeof prisma = prisma) {
  await db.cache.upsert({
    where: { key: CACHE_KEY },
    create: {
      key: CACHE_KEY,
      value: JSON.stringify(schedules),
      expiration: 2147483647,
    },
    update: {
      value: JSON.stringify(schedules),
      expiration: 2147483647,
    },
  });
}

async function getStoredApplications(): Promise<MedicationApplication[]> {
  try {
    const row = await prisma.cache.findUnique({
      where: { key: APPLICATIONS_CACHE_KEY },
    });
    if (row && row.value) {
      const parsed = JSON.parse(row.value);
      return Array.isArray(parsed) ? (parsed as MedicationApplication[]) : [];
    }
  } catch (err) {
    console.error("Failed to read medication applications cache:", err);
  }
  return [];
}

async function getStoredApplicationsLocked(tx: TxClient): Promise<MedicationApplication[]> {
  let rows = await tx.$queryRaw<Array<{ key: string; value: string }>>`
    SELECT \`key\`, \`value\` FROM \`cache\` WHERE \`key\` = ${APPLICATIONS_CACHE_KEY} FOR UPDATE
  `;

  if (rows.length === 0) {
    await tx.cache.upsert({
      where: { key: APPLICATIONS_CACHE_KEY },
      create: {
        key: APPLICATIONS_CACHE_KEY,
        value: JSON.stringify([]),
        expiration: 2147483647,
      },
      update: {},
    });
    rows = await tx.$queryRaw<Array<{ key: string; value: string }>>`
      SELECT \`key\`, \`value\` FROM \`cache\` WHERE \`key\` = ${APPLICATIONS_CACHE_KEY} FOR UPDATE
    `;
  }

  if (rows[0]?.value) {
    try {
      const parsed = JSON.parse(rows[0].value);
      return Array.isArray(parsed) ? (parsed as MedicationApplication[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function saveApplications(apps: MedicationApplication[], db: TxClient | typeof prisma = prisma) {
  await db.cache.upsert({
    where: { key: APPLICATIONS_CACHE_KEY },
    create: {
      key: APPLICATIONS_CACHE_KEY,
      value: JSON.stringify(apps),
      expiration: 2147483647,
    },
    update: {
      value: JSON.stringify(apps),
      expiration: 2147483647,
    },
  });
}

// GET: List all medication schedules & applied history
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "medications" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const [list, applications] = await Promise.all([
      getStoredSchedules(),
      getStoredApplications(),
    ]);
    return NextResponse.json({
      status: "success",
      data: list,
      applications,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load medications") },
      { status: 500 }
    );
  }
}

// POST: Add new medication schedule
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "medications" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const body = await req.json();
    const {
      medicine_name,
      target_type,
      target_name,
      disease,
      dosage,
      frequency,
      time_of_day,
      last_applied_date,
      next_due_date,
      note,
    } = body;

    if (!medicine_name || !target_name || !dosage) {
      return NextResponse.json(
        { status: "fail", message: "ওষুধের নাম, শেড/পুকুর এবং ডোজ আবশ্যক" },
        { status: 400 }
      );
    }

    const newRecord = await prisma.$transaction(async (tx) => {
      const currentList = await getStoredSchedulesLocked(tx);
      const newId = currentList.length > 0 ? Math.max(...currentList.map((x) => Number(x.id) || 0)) + 1 : 1;
      const todayStr = new Date().toISOString().split("T")[0];

      const record = {
        id: newId,
        medicine_name: String(medicine_name).trim(),
        target_type: target_type || "POULTRY",
        target_name: String(target_name).trim(),
        disease: disease ? String(disease).trim() : "নিয়মিত পরিচর্যা ও রোগ প্রতিরোধ",
        dosage: String(dosage).trim(),
        frequency: frequency || "DAILY",
        time_of_day: time_of_day || "MORNING",
        status: "ACTIVE",
        last_applied_date: last_applied_date || "",
        next_due_date: next_due_date || todayStr,
        applied_dates: [] as string[],
        note: note ? String(note).trim() : "",
        created_at: new Date().toISOString(),
      };

      currentList.unshift(record);
      await saveSchedules(currentList, tx);

      try {
        await recordActivity({
          req,
          userId,
          action: "CREATE",
          module: "Medication & Vaccine",
          entityId: String(newId),
          description: `Created medicine schedule "${record.medicine_name}" for ${record.target_name} (${record.dosage})`,
          tx,
        });
      } catch {}

      return record;
    });

    return NextResponse.json({
      status: "success",
      message: "ওষুধ ও ভ্যাকসিন শিডিউল সফলভাবে সংরক্ষিত হয়েছে",
      data: newRecord,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to record medication") },
      { status: 500 }
    );
  }
}

// PUT: Update a medication schedule
export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "medications" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const body = await req.json();
    const {
      id,
      medicine_name,
      target_type,
      target_name,
      disease,
      dosage,
      frequency,
      time_of_day,
      last_applied_date,
      next_due_date,
      note,
    } = body;

    if (!id) {
      return NextResponse.json({ status: "fail", message: "ID is required for editing" }, { status: 400 });
    }

    if (!medicine_name || !target_name || !dosage) {
      return NextResponse.json(
        { status: "fail", message: "ওষুধের নাম, শেড/পুকুর এবং ডোজ আবশ্যক" },
        { status: 400 }
      );
    }

    const updatedRecord = await prisma.$transaction(async (tx) => {
      const currentList = await getStoredSchedulesLocked(tx);
      const idx = currentList.findIndex((x) => Number(x.id) === Number(id));
      if (idx === -1) {
        return null;
      }

      currentList[idx] = {
        ...currentList[idx],
        medicine_name: String(medicine_name).trim(),
        target_type: target_type || currentList[idx].target_type,
        target_name: String(target_name).trim(),
        disease: disease ? String(disease).trim() : currentList[idx].disease,
        dosage: String(dosage).trim(),
        frequency: frequency || currentList[idx].frequency,
        time_of_day: time_of_day || currentList[idx].time_of_day,
        last_applied_date: last_applied_date !== undefined ? last_applied_date : currentList[idx].last_applied_date,
        next_due_date: next_due_date || currentList[idx].next_due_date,
        note: note !== undefined ? String(note).trim() : currentList[idx].note,
        updated_at: new Date().toISOString(),
      };

      await saveSchedules(currentList, tx);

      try {
        await recordActivity({
          req,
          userId,
          action: "UPDATE",
          module: "Medication & Vaccine",
          entityId: String(id),
          description: `Updated medicine schedule "${currentList[idx].medicine_name}" for ${currentList[idx].target_name}`,
          tx,
        });
      } catch {}

      return currentList[idx];
    });

    if (!updatedRecord) {
      return NextResponse.json({ status: "fail", message: "শিডিউল পাওয়া যায়নি" }, { status: 404 });
    }

    return NextResponse.json({
      status: "success",
      message: "ওষুধ ও ভ্যাকসিন শিডিউল সফলভাবে আপডেট করা হয়েছে",
      data: updatedRecord,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to update medication schedule") },
      { status: 500 }
    );
  }
}

// PATCH: Apply a scheduled medication and record it into Poultry / Fish applied history
export async function PATCH(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "medications" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const body = await req.json();
    const { id, applied_date, note } = body;

    if (!id) {
      return NextResponse.json(
        { status: "fail", message: "শিডিউল আইডি আবশ্যক" },
        { status: 400 }
      );
    }

    const patchOutcome = await prisma.$transaction(async (tx) => {
      // Lock cache rows in deterministic key order ("medication_applications_v1" < "medication_schedules_v1")
      const currentApps = await getStoredApplicationsLocked(tx);
      const currentList = await getStoredSchedulesLocked(tx);

      const idx = currentList.findIndex((x) => Number(x.id) === Number(id));
      if (idx === -1) {
        return null;
      }

      const schedule = currentList[idx];
      const applyDate =
        applied_date && String(applied_date).trim()
          ? String(applied_date).trim()
          : new Date().toISOString().split("T")[0];

      const existingDates: string[] = Array.isArray(schedule.applied_dates)
        ? schedule.applied_dates
        : [];
      const updatedDates = existingDates.includes(applyDate)
        ? existingDates
        : [applyDate, ...existingDates];

      currentList[idx] = {
        ...schedule,
        last_applied_date: applyDate,
        applied_dates: updatedDates,
        updated_at: new Date().toISOString(),
      };

      const newAppId =
        currentApps.length > 0
          ? Math.max(...currentApps.map((a) => Number(a.id) || 0)) + 1
          : 1;

      const appRecord = {
        id: newAppId,
        schedule_id: Number(schedule.id),
        medicine_name: schedule.medicine_name,
        target_type: schedule.target_type || "POULTRY",
        target_name: schedule.target_name,
        disease: schedule.disease || "",
        dosage: schedule.dosage,
        frequency: schedule.frequency || "DAILY",
        time_of_day: schedule.time_of_day || "MORNING",
        applied_date: applyDate,
        applied_at: new Date().toISOString(),
        next_due_date: schedule.next_due_date || applyDate,
        note:
          note !== undefined && String(note).trim()
            ? String(note).trim()
            : schedule.note || "",
      };

      currentApps.unshift(appRecord);

      await saveSchedules(currentList, tx);
      await saveApplications(currentApps, tx);

      try {
        await recordActivity({
          req,
          userId,
          action: "APPLY",
          module: "Medication & Vaccine",
          entityId: String(schedule.id),
          description: `Applied medicine "${schedule.medicine_name}" (${schedule.target_type}) to ${schedule.target_name} on ${applyDate}`,
          tx,
        });
      } catch {}

      return { schedule: currentList[idx], application: appRecord };
    });

    if (!patchOutcome) {
      return NextResponse.json(
        { status: "fail", message: "শিডিউল পাওয়া যায়নি" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      status: "success",
      message: "ওষুধ সফলভাবে প্রয়োগ হিসেবে সংরক্ষণ করা হয়েছে!",
      data: patchOutcome.schedule,
      application: patchOutcome.application,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "ওষুধ প্রয়োগ সংরক্ষণ ব্যর্থ হয়েছে") },
      { status: 500 }
    );
  }
}

// DELETE: Delete a schedule or an applied medication record
export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "medications" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);
    const { searchParams } = new URL(req.url);
    const applicationId = Number(searchParams.get("application_id"));
    const id = Number(searchParams.get("id"));

    if (applicationId) {
      await prisma.$transaction(async (tx) => {
        const currentApps = await getStoredApplicationsLocked(tx);
        const currentSchedules = await getStoredSchedulesLocked(tx);
        const targetApp = currentApps.find((a) => Number(a.id) === applicationId);
        const updatedApps = currentApps.filter((a) => Number(a.id) !== applicationId);
        await saveApplications(updatedApps, tx);

        // Sync applied_dates on parent schedule if no remaining application exists for that schedule + date
        if (targetApp) {
          const stillHasSameDate = updatedApps.some(
            (a) =>
              Number(a.schedule_id) === Number(targetApp.schedule_id) &&
              a.applied_date === targetApp.applied_date
          );
          if (!stillHasSameDate) {
            const sIdx = currentSchedules.findIndex(
              (s) => Number(s.id) === Number(targetApp.schedule_id)
            );
            if (sIdx !== -1 && Array.isArray(currentSchedules[sIdx].applied_dates)) {
              currentSchedules[sIdx].applied_dates = currentSchedules[sIdx].applied_dates.filter(
                (d: string) => d !== targetApp.applied_date
              );
              await saveSchedules(currentSchedules, tx);
            }
          }
        }

        try {
          await recordActivity({
            req,
            userId,
            action: "DELETE",
            module: "Medication & Vaccine",
            entityId: String(applicationId),
            description: `Deleted applied medication log #${applicationId}`,
            tx,
          });
        } catch {}
      });

      return NextResponse.json({
        status: "success",
        message: "প্রয়োগ রেকর্ড সফলভাবে মুছে ফেলা হয়েছে",
      });
    }

    if (!id) {
      return NextResponse.json({ status: "fail", message: "ID is required" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const currentList = await getStoredSchedulesLocked(tx);
      const nextList = currentList.filter((x) => Number(x.id) !== id);
      await saveSchedules(nextList, tx);

      try {
        await recordActivity({
          req,
          userId,
          action: "DELETE",
          module: "Medication & Vaccine",
          entityId: String(id),
          description: `Deleted medicine/vaccine schedule #${id}`,
          tx,
        });
      } catch {}
    });

    return NextResponse.json({
      status: "success",
      message: "ওষুধ শিডিউল সফলভাবে মুছে ফেলা হয়েছে",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to delete") },
      { status: 500 }
    );
  }
}
