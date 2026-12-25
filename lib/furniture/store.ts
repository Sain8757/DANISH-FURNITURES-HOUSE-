import { DEFAULT_SAMAN_LIST, DEFAULT_SHOP_SETTINGS } from "./defaults";
import type { Bill, CatalogItem, ShopSettings } from "./types";

const KEYS = {
  SETTINGS: "dfh_shop_settings_v1",
  CATALOG: "dfh_saman_catalog_v1",
  BILLS: "dfh_bills_v1",
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadShopSettings(): ShopSettings {
  if (!isBrowser()) return DEFAULT_SHOP_SETTINGS;
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SHOP_SETTINGS;
    return { ...DEFAULT_SHOP_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SHOP_SETTINGS;
  }
}

export function saveShopSettings(settings: ShopSettings): void {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadCatalog(): CatalogItem[] {
  if (!isBrowser()) return DEFAULT_SAMAN_LIST;
  try {
    const raw = localStorage.getItem(KEYS.CATALOG);
    if (!raw) return DEFAULT_SAMAN_LIST;
    const parsed = JSON.parse(raw) as CatalogItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SAMAN_LIST;
  } catch {
    return DEFAULT_SAMAN_LIST;
  }
}

export function saveCatalog(items: CatalogItem[]): void {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.CATALOG, JSON.stringify(items));
}

export function loadBills(): Bill[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(KEYS.BILLS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Bill[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBills(bills: Bill[]): void {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.BILLS, JSON.stringify(bills));
}

export function generateNextInvoiceNumber(bills: Bill[], prefix = "DFH"): string {
  const year = new Date().getFullYear();
  const basePrefix = `${prefix}-${year}-`;
  let maxNum = 0;
  for (const b of bills) {
    if (b.invoiceNumber.startsWith(basePrefix)) {
      const tail = Number.parseInt(b.invoiceNumber.slice(basePrefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxNum) {
        maxNum = tail;
      }
    }
  }
  return `${basePrefix}${String(maxNum + 1).padStart(4, "0")}`;
}

export function formatINR(amount: number): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: val % 1 === 0 ? 0 : 2,
  }).format(val);
}

export function numberToIndianWords(num: number): string {
  const n = Math.round(Math.max(0, num));
  if (n === 0) return "Zero Rupees Only";

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const twoDigits = (x: number): string => {
    if (x === 0) return "";
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`;
  };

  const threeDigits = (x: number): string => {
    if (x === 0) return "";
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? ones[h] + " Hundred" : ""}${h && rem ? " " : ""}${twoDigits(rem)}`;
  };

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(" ")} Only`;
}

export function createId(prefix = "id"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
