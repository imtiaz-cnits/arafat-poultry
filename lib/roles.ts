export type SystemRole = "admin" | "manager" | "staff";

export const SUPER_ADMIN_EMAIL = "dev@arafatpoultry.com";
export const DEV_EMAILS = [SUPER_ADMIN_EMAIL];

export function isDevUser(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return DEV_EMAILS.includes(normalized);
}

export const ALLOWED_SYSTEM_ROLES: readonly SystemRole[] = [
  "admin",
  "manager",
  "staff",
] as const;

export function isValidSystemRole(role: string): role is SystemRole {
  return (ALLOWED_SYSTEM_ROLES as readonly string[]).includes(role);
}

export function isSuperAdminRole(role?: string | null): boolean {
  return (role || "").trim().toLowerCase() === "super_admin";
}

export function isAdminRole(role?: string | null): boolean {
  const normalized = (role || "").trim().toLowerCase();
  return normalized === "admin" || normalized === "super_admin";
}

export function isProtectedSuperAdmin(user?: {
  email?: string | null;
  role?: string | null;
} | null): boolean {
  if (!user) return false;
  return (
    isDevUser(user.email) ||
    isSuperAdminRole(user.role) ||
    user.email === SUPER_ADMIN_EMAIL
  );
}

export const SYSTEM_ROLE_OPTIONS: {
  value: SystemRole;
  label: string;
  subLabel: string;
  badge: string;
}[] = [
  {
    value: "staff",
    label: "Staff (স্টাফ)",
    subLabel: "Sales, poultry, fish & stock operations",
    badge: "Operations",
  },
  {
    value: "manager",
    label: "Manager (ম্যানেজার)",
    subLabel: "Full operations & financial reports",
    badge: "Management",
  },
  {
    value: "admin",
    label: "Admin (অ্যাডমিন)",
    subLabel: "Full system access & user approvals",
    badge: "Full Access",
  },
];

export const SIDEBAR_MODULES: {
  key: string;
  label: string;
  desc: string;
  submenus?: { key: string; label: string; desc: string }[];
}[] = [
  { key: "dashboard", label: "ড্যাশবোর্ড (Dashboard)", desc: "মূল সার্বিক ড্যাশবোর্ড ওভারভিউ ও তথ্য" },
  { key: "sales-portal", label: "বিক্রয় পোর্টাল (Sales Portal)", desc: "পণ্য নির্বাচন, নগদ বিক্রয় ও দ্রুত ক্যাশ বিলিং" },
  { key: "purchases", label: "পণ্য ক্রয়", desc: "মাছ, ফিড ও অন্যান্য ক্রয় ও ইনওয়ার্ড স্টক" },
  { key: "poultry", label: "মুরগির হিসাব ও স্টক (Poultry & Stock)", desc: "শেডভিত্তিক ব্যাচ, মুরগির স্টক, বয়স, খাবার ও মৃত্যুর হিসাব" },
  { key: "stock_eggs", label: "ডিমের স্টক (Egg Stock)", desc: "দৈনিক ডিম সংগ্রহ ও একক লাইভ স্টক হিসাব" },
  { key: "fish", label: "মাছের হিসাব (Fisheries Management)", desc: "মাছের বিক্রয় হিসাব, স্টক, সম্পাদনা ও বিস্তারিত ভিউ" },
  { key: "stock_feed", label: "ফিডের স্টক (Feed Stock)", desc: "খাদ্যের বস্তা ও কেজিভিত্তিক মজুদ ও বিতরণ" },
  { key: "feed_egg_exchange", label: "ডিম বিনিময় (Feed-Egg Barter)", desc: "সাপ্লায়ারের ফিড মাসিক চুক্তি ও দৈনিক ডিম বিনিময় হিসাব" },
  { key: "suppliers", label: "সরবরাহকারী (Suppliers & Vendors)", desc: "সরবরাহকারীর প্রোফাইল ও ক্রয় বকেয়া দেনা" },
  { key: "customers", label: "কাস্টমার (Customer Directory)", desc: "গ্রাহক তথ্য ও বাকির খাতা" },
  { key: "memo", label: "মেমো (Memo & Invoices)", desc: "বিক্রয় ইনভয়েস, চালান ও প্রিন্ট ভাউচার" },
  { key: "medications", label: "ওষুধ ও ভ্যাকসিন (Medications & Vaccines)", desc: "টিকা সূচি, ডোজ ও ভ্যাকসিনের স্টক" },
  { key: "expenses", label: "খরচসমূহ (Expenses)", desc: "দৈনিক পরিচালন ও বিবিধ খামারের খরচ" },
  {
    key: "reports",
    label: "রিপোর্ট ও অ্যানালিটিক্স (Reports)",
    desc: "ব্যবসায়িক বিশ্লেষণ ও আর্থিক বিবরণী",
    submenus: [
      { key: "reports_income_expense", label: "আয় ও ব্যয় (Income & Expenses)", desc: "সার্বিক লাভ-ক্ষতি ও আয়-ব্যয়ের হিসাব" },
      { key: "reports_sales", label: "বিক্রয় রিপোর্ট (Sales Report)", desc: "দৈনিক ও তারিখভিত্তিক বিক্রয় বিবরণী" },
      { key: "reports_ledger", label: "দৈনিক লেজার (Daily Ledger)", desc: "গ্রাহক ও ভেন্ডর লেজার হিসাব" },
    ],
  },
  {
    key: "settings",
    label: "সেটিংস মডিউল (Settings)",
    desc: "সিস্টেম ও অ্যাকাউন্ট কনফিগারেশন",
    submenus: [
      { key: "settings_users", label: "ইউজার ও রোল (Users & Roles)", desc: "ব্যবহারকারী তৈরি ও পারমিশন নিয়ন্ত্রণ" },
      { key: "settings_profile", label: "প্রোফাইল (Profile)", desc: "ব্যবহারকারীর নিজস্ব প্রোফাইল ও পাসওয়ার্ড" },
      { key: "settings_logs", label: "ইউজার হিস্ট্রি লগ (User Logs)", desc: "সিস্টেম ও ব্যবহারকারী অ্যাক্টিভিটি হিস্ট্রি লগ" },
    ],
  },
];

export const DEFAULT_PERMISSIONS: Record<string, boolean> = {
  dashboard: true,
  "sales-portal": true,
  purchases: true,
  poultry: true,
  fish: true,
  suppliers: true,
  customers: true,
  memo: true,
  stock_eggs: true,
  stock_feed: true,
  feed_egg_exchange: true,
  medications: true,
  expenses: true,
  reports: true,
  reports_income_expense: true,
  reports_sales: true,
  reports_ledger: true,
  settings: true,
  settings_users: true,
  settings_profile: true,
  settings_logs: true,
};

export const ROLE_PRESETS: Record<SystemRole, Record<string, boolean>> = {
  admin: {
    dashboard: true,
    "sales-portal": true,
    purchases: true,
    poultry: true,
    fish: true,
    suppliers: true,
    customers: true,
    memo: true,
    stock_eggs: true,
    stock_feed: true,
    feed_egg_exchange: true,
    medications: true,
    expenses: true,
    reports: true,
    reports_income_expense: true,
    reports_sales: true,
    reports_ledger: true,
    settings: true,
    settings_users: false,
    settings_profile: true,
    settings_logs: true,
  },
  manager: {
    dashboard: true,
    "sales-portal": true,
    purchases: true,
    poultry: true,
    fish: true,
    suppliers: true,
    customers: true,
    memo: true,
    stock_eggs: true,
    stock_feed: true,
    feed_egg_exchange: true,
    medications: true,
    expenses: true,
    reports: true,
    reports_income_expense: true,
    reports_sales: true,
    reports_ledger: true,
    settings: true,
    settings_users: false,
    settings_profile: true,
    settings_logs: false,
  },
  staff: {
    dashboard: true,
    "sales-portal": true,
    purchases: false,
    poultry: true,
    fish: true,
    suppliers: false,
    customers: true,
    memo: true,
    stock_eggs: true,
    stock_feed: true,
    feed_egg_exchange: false,
    medications: true,
    expenses: true,
    reports: false,
    reports_income_expense: false,
    reports_sales: false,
    reports_ledger: false,
    settings: false,
    settings_users: false,
    settings_profile: false,
    settings_logs: false,
  },
};

export const ALL_PERMISSION_KEYS: string[] = SIDEBAR_MODULES.flatMap((mod) => [
  mod.key,
  ...(mod.submenus ? mod.submenus.map((s) => s.key) : []),
]);

export function createEmptyPermissions(): Record<string, boolean> {
  const empty: Record<string, boolean> = {};
  for (const key of ALL_PERMISSION_KEYS) {
    empty[key] = false;
  }
  return empty;
}

/**
 * Normalize a permissions object so every canonical module/submenu key
 * is explicitly stored as boolean true or false (strict allow-list).
 */
export function normalizePermissions(
  raw?: Record<string, unknown> | null,
  options?: { allowUsersManagement?: boolean }
): Record<string, boolean> {
  const normalized = createEmptyPermissions();
  if (!raw || typeof raw !== "object") {
    return normalized;
  }

  for (const key of ALL_PERMISSION_KEYS) {
    normalized[key] = raw[key] === true;
  }

  if (!options?.allowUsersManagement) {
    normalized.settings_users = false;
  }

  // Keep parent & children consistent:
  // If parent is explicitly false, submenus under it are disabled;
  // if parent has submenus and all submenus are false, disable parent too.
  for (const mod of SIDEBAR_MODULES) {
    if (mod.submenus && mod.submenus.length > 0) {
      if (!normalized[mod.key]) {
        for (const sub of mod.submenus) {
          normalized[sub.key] = false;
        }
      } else {
        const anySubOn = mod.submenus.some((sub) => normalized[sub.key] === true);
        if (!anySubOn) {
          normalized[mod.key] = false;
        }
      }
    }
  }

  return normalized;
}

export interface PermissionCheckUser {
  email?: string | null;
  role?: string | null;
  permissions?: Record<string, boolean> | null;
}

/**
 * Strict menu permission check:
 * - Super Admin always has access.
 * - All other roles (admin, manager, staff) ONLY get menus explicitly set to `true`.
 */
export function hasMenuPermission(
  user: PermissionCheckUser | null | undefined,
  key: string
): boolean {
  if (!user) return false;
  if (isProtectedSuperAdmin(user)) return true;
  if (key === "settings_users") return false;
  if (!user.permissions || typeof user.permissions !== "object") return false;
  return user.permissions[key] === true;
}

const ROUTE_PERMISSION_MAP: Array<{
  prefix: string;
  key: string;
  parentKey?: string;
  superAdminOnly?: boolean;
}> = [
  { prefix: "/users", key: "settings_users", parentKey: "settings", superAdminOnly: true },
  { prefix: "/user-logs", key: "settings_logs", parentKey: "settings" },
  { prefix: "/profile", key: "settings_profile", parentKey: "settings" },
  { prefix: "/reports/income-expense", key: "reports_income_expense", parentKey: "reports" },
  { prefix: "/reports/sales", key: "reports_sales", parentKey: "reports" },
  { prefix: "/reports/daily-ledger", key: "reports_ledger", parentKey: "reports" },
  { prefix: "/reports", key: "reports" },
  { prefix: "/dashboard", key: "dashboard" },
  { prefix: "/sales-portal", key: "sales-portal" },
  { prefix: "/pos", key: "sales-portal" },
  { prefix: "/purchases", key: "purchases" },
  { prefix: "/purchase-returns", key: "purchases" },
  { prefix: "/chicken", key: "poultry" },
  { prefix: "/stock/chicken", key: "poultry" },
  { prefix: "/stock/eggs", key: "stock_eggs" },
  { prefix: "/fish", key: "fish" },
  { prefix: "/stock/fish", key: "fish" },
  { prefix: "/feed-egg-exchange", key: "feed_egg_exchange" },
  { prefix: "/feed", key: "stock_feed" },
  { prefix: "/stock/feed", key: "stock_feed" },
  { prefix: "/suppliers", key: "suppliers" },
  { prefix: "/customers", key: "customers" },
  { prefix: "/invoices", key: "memo" },
  { prefix: "/returns", key: "memo" },
  { prefix: "/medications", key: "medications" },
  { prefix: "/expenses", key: "expenses" },
];

export function hasRoutePermission(
  user: PermissionCheckUser | null | undefined,
  pathname: string | null | undefined
): boolean {
  if (!pathname) return true;
  if (!user) return false;
  if (isProtectedSuperAdmin(user)) return true;

  const cleanPath = pathname.split("?")[0];
  for (const rule of ROUTE_PERMISSION_MAP) {
    if (cleanPath === rule.prefix || cleanPath.startsWith(rule.prefix + "/")) {
      if (rule.superAdminOnly) return false;
      if (rule.prefix === "/profile") {
        // Profile is accessible if settings_profile is explicitly true
        return user.permissions?.settings_profile === true;
      }
      if (rule.parentKey && !hasMenuPermission(user, rule.parentKey)) {
        return false;
      }
      return hasMenuPermission(user, rule.key);
    }
  }

  return true;
}

const ORDERED_LANDING_ROUTES: Array<{ href: string; key: string; parentKey?: string }> = [
  { href: "/dashboard", key: "dashboard" },
  { href: "/sales-portal", key: "sales-portal" },
  { href: "/purchases", key: "purchases" },
  { href: "/chicken", key: "poultry" },
  { href: "/stock/eggs", key: "stock_eggs" },
  { href: "/fish", key: "fish" },
  { href: "/feed", key: "stock_feed" },
  { href: "/feed-egg-exchange", key: "feed_egg_exchange" },
  { href: "/suppliers", key: "suppliers" },
  { href: "/customers", key: "customers" },
  { href: "/invoices", key: "memo" },
  { href: "/medications", key: "medications" },
  { href: "/expenses", key: "expenses" },
  { href: "/reports/income-expense", key: "reports_income_expense", parentKey: "reports" },
  { href: "/reports/sales", key: "reports_sales", parentKey: "reports" },
  { href: "/reports/daily-ledger", key: "reports_ledger", parentKey: "reports" },
  { href: "/profile", key: "settings_profile" },
  { href: "/user-logs", key: "settings_logs", parentKey: "settings" },
];

export function getFirstAllowedRoute(
  user: PermissionCheckUser | null | undefined
): string {
  if (!user || isProtectedSuperAdmin(user)) return "/dashboard";
  for (const item of ORDERED_LANDING_ROUTES) {
    if (item.parentKey && !hasMenuPermission(user, item.parentKey)) continue;
    if (hasMenuPermission(user, item.key)) return item.href;
  }
  return "/profile";
}
