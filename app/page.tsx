"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import {
  BookOpen,
  Download,
  FileText,
  Package,
  PlusCircle,
  Settings,
} from "lucide-react";
import { BillsAndKhataTab } from "@/components/furniture/BillsAndKhataTab";
import { CatalogAndSettingsTab } from "@/components/furniture/CatalogAndSettingsTab";
import { InvoicePreviewModal } from "@/components/furniture/InvoicePreviewModal";
import { NewBillTab } from "@/components/furniture/NewBillTab";
import { DEFAULT_SAMAN_LIST, DEFAULT_SHOP_SETTINGS } from "@/lib/furniture/defaults";
import {
  createId,
  formatINR,
  loadBills,
  loadCatalog,
  loadShopSettings,
  saveBills,
  saveCatalog,
  saveShopSettings,
} from "@/lib/furniture/store";
import type {
  Bill,
  CatalogItem,
  PaymentMode,
  ShopSettings,
} from "@/lib/furniture/types";

type TabId = "new" | "bills" | "khata" | "catalog" | "settings";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function DanishFurnitureBillingPage() {
  const [activeTab, setActiveTab] = useState<TabId>("new");
  const [hydrated, setHydrated] = useState(false);

  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_SAMAN_LIST);
  const [bills, setBills] = useState<Bill[]>([]);
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [exitToast, setExitToast] = useState(false);

  const previewBillRef = useRef<Bill | null>(null);
  const activeTabRef = useRef<TabId>("new");
  const exitArmedRef = useRef(false);

  useEffect(() => {
    previewBillRef.current = previewBill;
  }, [previewBill]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    setSettings(loadShopSettings());
    setCatalog(loadCatalog());
    setBills(loadBills());
    setHydrated(true);

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    // Push initial history state so Android Back button doesn't exit immediately
    window.history.pushState({ dfhGuard: true }, "");

    const handlePopState = () => {
      if (previewBillRef.current) {
        setPreviewBill(null);
        window.history.pushState({ dfhGuard: true }, "");
        return;
      }
      if (activeTabRef.current !== "new") {
        setActiveTab("new");
        window.history.pushState({ dfhGuard: true }, "");
        return;
      }
      if (!exitArmedRef.current) {
        exitArmedRef.current = true;
        setExitToast(true);
        window.history.pushState({ dfhGuard: true }, "");
        setTimeout(() => {
          exitArmedRef.current = false;
          setExitToast(false);
        }, 2000);
      }
    };
    window.addEventListener("popstate", handlePopState);

    // Capacitor native Android hardware/gesture Back button handler
    let capHandle: { remove: () => Promise<void> } | null = null;
    CapacitorApp.addListener("backButton", () => {
      if (previewBillRef.current) {
        setPreviewBill(null);
        return;
      }
      if (activeTabRef.current !== "new") {
        setActiveTab("new");
        return;
      }
      if (exitArmedRef.current) {
        CapacitorApp.exitApp();
      } else {
        exitArmedRef.current = true;
        setExitToast(true);
        setTimeout(() => {
          exitArmedRef.current = false;
          setExitToast(false);
        }, 2000);
      }
    })
      .then((h) => {
        capHandle = h;
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("popstate", handlePopState);
      capHandle?.remove();
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleSaveBill = (bill: Bill, isEdit: boolean) => {
    const next = isEdit
      ? bills.map((b) => (b.id === bill.id ? bill : b))
      : [bill, ...bills];
    setBills(next);
    saveBills(next);
    setEditingBill(null);
    setPreviewBill(bill);
  };

  const handleAddCatalogItem = (item: CatalogItem) => {
    const next = [...catalog, item];
    setCatalog(next);
    saveCatalog(next);
  };

  const handleEditBill = (bill: Bill) => {
    setEditingBill(bill);
    setActiveTab("new");
  };

  const handleToggleDelivery = (billId: string) => {
    const next = bills.map((b) =>
      b.id === billId
        ? {
            ...b,
            deliveryStatus:
              b.deliveryStatus === "PENDING"
                ? ("DELIVERED" as const)
                : ("PENDING" as const),
          }
        : b
    );
    setBills(next);
    saveBills(next);
  };

  const handleDeleteBill = (id: string) => {
    const next = bills.filter((b) => b.id !== id);
    setBills(next);
    saveBills(next);
  };

  const handleCollectPayment = (
    billId: string,
    amount: number,
    payMode: PaymentMode
  ) => {
    const next = bills.map((b) => {
      if (b.id !== billId) return b;
      const newPaid = Math.min(b.grandTotal, b.paidAmount + amount);
      const newDue = Math.max(0, b.grandTotal - newPaid);
      const now = new Date().toISOString();
      return {
        ...b,
        paidAmount: newPaid,
        balanceDue: newDue,
        paymentStatus:
          newDue === 0
            ? ("PAID" as const)
            : newPaid > 0
            ? ("PARTIAL" as const)
            : ("UNPAID" as const),
        payments: [
          ...b.payments,
          {
            id: createId("pay"),
            date: now,
            amount,
            mode: payMode,
            note: "Baaki jama",
          },
        ],
        updatedAt: now,
      };
    });
    setBills(next);
    saveBills(next);
  };

  const handleUpdateCatalog = (items: CatalogItem[]) => {
    setCatalog(items);
    saveCatalog(items);
  };

  const handleUpdateSettings = (nextSettings: ShopSettings) => {
    setSettings(nextSettings);
    saveShopSettings(nextSettings);
  };

  const handleImportBackup = (data: {
    bills?: Bill[];
    catalog?: CatalogItem[];
    settings?: ShopSettings;
  }) => {
    if (Array.isArray(data.bills)) {
      setBills(data.bills);
      saveBills(data.bills);
    }
    if (Array.isArray(data.catalog)) {
      setCatalog(data.catalog);
      saveCatalog(data.catalog);
    }
    if (data.settings) {
      const merged = { ...DEFAULT_SHOP_SETTINGS, ...data.settings };
      setSettings(merged);
      saveShopSettings(merged);
    }
  };

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    let todaySales = 0;
    let totalReceived = 0;
    let totalDue = 0;

    for (const b of bills) {
      if (b.date.slice(0, 10) === today) {
        todaySales += b.grandTotal;
      }
      totalReceived += b.paidAmount;
      totalDue += b.balanceDue;
    }

    return {
      todaySales,
      totalBills: bills.length,
      totalReceived,
      totalDue,
    };
  }, [bills]);

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "new", label: "New Bill", icon: <PlusCircle className="h-4 w-4" /> },
    { id: "bills", label: "Bills", icon: <FileText className="h-4 w-4" /> },
    { id: "khata", label: "Khata", icon: <BookOpen className="h-4 w-4" /> },
    { id: "catalog", label: "Saman List", icon: <Package className="h-4 w-4" /> },
    { id: "settings", label: "Settings / APK", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0f0d0b] pb-24 text-[#f8f5f0] md:pb-10">
      {/* Top Shop Header */}
      <header className="no-print border-b border-amber-500/20 bg-gradient-to-b from-[#1c1610] to-[#120f0c]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <img
              src="/danish-logo.jpg"
              alt="Danish Furniture House Logo"
              className="h-14 w-14 shrink-0 rounded-xl border border-amber-400/40 object-cover shadow-md sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-wide text-[#f0cf85] sm:text-xl">
                {settings.shopName}
              </h1>
              <p className="text-xs font-bold tracking-wider text-amber-200/90">
                PROPRIETOR: {settings.proprietor}
              </p>
              <p className="line-clamp-1 text-[11px] text-stone-400">
                {settings.address}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-stone-950 shadow hover:bg-amber-400"
              >
                <Download className="h-4 w-4" />
                Install Android App
              </button>
            )}

            {/* Desktop Tabs */}
            <nav className="hidden items-center gap-1.5 rounded-xl border border-stone-800 bg-[#14110e] p-1 md:flex">
              {navItems.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                    activeTab === tab.id
                      ? "bg-amber-500 text-stone-950"
                      : "text-stone-300 hover:bg-stone-800 hover:text-white"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print mx-auto max-w-7xl px-4 pt-5">
        {/* Live KPI Bar */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-stone-400">
              Today&apos;s Sale
            </p>
            <p className="mt-1 text-lg font-extrabold text-[#f0cf85]">
              {hydrated ? formatINR(stats.todaySales) : "₹0"}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-800 bg-[#1a1612] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-stone-400">
              Total Bills
            </p>
            <p className="mt-1 text-lg font-extrabold text-white">
              {hydrated ? stats.totalBills : 0}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-500/20 bg-[#1a1612] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-stone-400">
              Total Received
            </p>
            <p className="mt-1 text-lg font-extrabold text-emerald-400">
              {hydrated ? formatINR(stats.totalReceived) : "₹0"}
            </p>
          </div>
          <div className="rounded-2xl border border-red-500/20 bg-[#1a1612] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-stone-400">
              Total Baaki (Udhaar)
            </p>
            <p className="mt-1 text-lg font-extrabold text-red-400">
              {hydrated ? formatINR(stats.totalDue) : "₹0"}
            </p>
          </div>
        </div>

        {/* Active Tab View */}
        {activeTab === "new" && (
          <NewBillTab
            catalog={catalog}
            bills={bills}
            settings={settings}
            editingBill={editingBill}
            onCancelEdit={() => setEditingBill(null)}
            onSaveBill={handleSaveBill}
            onAddCatalogItem={handleAddCatalogItem}
          />
        )}

        {(activeTab === "bills" || activeTab === "khata") && (
          <BillsAndKhataTab
            mode={activeTab}
            bills={bills}
            settings={settings}
            onViewBill={(bill) => setPreviewBill(bill)}
            onEditBill={handleEditBill}
            onToggleDelivery={handleToggleDelivery}
            onDeleteBill={handleDeleteBill}
            onCollectPayment={handleCollectPayment}
          />
        )}

        {(activeTab === "catalog" || activeTab === "settings") && (
          <CatalogAndSettingsTab
            mode={activeTab}
            catalog={catalog}
            settings={settings}
            bills={bills}
            onUpdateCatalog={handleUpdateCatalog}
            onUpdateSettings={handleUpdateSettings}
            onImportBackup={handleImportBackup}
            canInstallPwa={!!installPrompt}
            onInstallPwa={handleInstallPwa}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-amber-500/20 bg-[#14110e]/95 backdrop-blur md:hidden">
        {navItems.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold ${
              activeTab === tab.id ? "text-[#f0cf85]" : "text-stone-400"
            }`}
          >
            {tab.icon}
            <span>{tab.label.replace(" / APK", "")}</span>
          </button>
        ))}
      </nav>

      {/* Exit Confirmation Toast on Back Press */}
      {exitToast && (
        <div className="no-print fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-500/40 bg-[#1a1612] px-4 py-2 text-xs font-bold text-[#f0cf85] shadow-xl md:bottom-6">
          App band karne ke liye ek baar aur Back dabayein
        </div>
      )}

      {/* Invoice Preview / Print / PDF / WhatsApp Modal */}
      <InvoicePreviewModal
        bill={previewBill}
        settings={settings}
        onClose={() => setPreviewBill(null)}
        onDeleteBill={handleDeleteBill}
      />
    </div>
  );
}
