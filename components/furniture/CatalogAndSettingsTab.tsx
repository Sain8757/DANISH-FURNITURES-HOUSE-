"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Download,
  Edit3,
  Package,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DEFAULT_SAMAN_LIST, UNIT_OPTIONS } from "@/lib/furniture/defaults";
import { transliterateWordToHindi } from "@/lib/furniture/hindiTransliterate";
import { createId } from "@/lib/furniture/store";
import type { Bill, CatalogItem, ShopSettings } from "@/lib/furniture/types";

interface HindiInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}

function HindiInput({
  value,
  onChange,
  placeholder = "Hindi / Label (English me likhein, Space dabate hi Hindi hoga)",
  className = "",
}: HindiInputProps) {
  const [hindiMode, setHindiMode] = useState(true);

  const convertLastWord = async (text: string, trailingSpace: boolean) => {
    const trimmed = text.trimEnd();
    const parts = trimmed.split(/\s+/);
    const last = parts[parts.length - 1] || "";
    if (!last || !/^[a-zA-Z]+$/.test(last)) return;
    const converted = await transliterateWordToHindi(last);
    if (converted !== last) {
      parts[parts.length - 1] = converted;
      onChange(parts.join(" ") + (trailingSpace ? " " : ""));
    }
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    onChange(next);
    if (hindiMode && next.endsWith(" ")) {
      await convertLastWord(next, true);
    }
  };

  const handleBlur = async () => {
    if (hindiMode && value.trim()) {
      await convertLastWord(value, false);
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="text"
        value={value}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="w-full rounded-xl border border-stone-700 bg-[#120f0c] py-2 pl-3 pr-14 text-xs text-white outline-none focus:border-amber-400"
      />
      <button
        type="button"
        onClick={() => setHindiMode((v) => !v)}
        title="Hindi Typing On/Off"
        className={`absolute right-1.5 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
          hindiMode
            ? "bg-amber-500 text-stone-950"
            : "bg-stone-800 text-stone-400"
        }`}
      >
        {hindiMode ? "अ HI" : "EN"}
      </button>
    </div>
  );
}

interface CatalogAndSettingsTabProps {
  mode: "catalog" | "settings";
  catalog: CatalogItem[];
  settings: ShopSettings;
  bills: Bill[];
  onUpdateCatalog: (items: CatalogItem[]) => void;
  onUpdateSettings: (settings: ShopSettings) => void;
  onImportBackup: (data: {
    bills?: Bill[];
    catalog?: CatalogItem[];
    settings?: ShopSettings;
  }) => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export function CatalogAndSettingsTab({
  mode,
  catalog,
  settings,
  bills,
  onUpdateCatalog,
  onUpdateSettings,
  onImportBackup,
  canInstallPwa,
  onInstallPwa,
}: CatalogAndSettingsTabProps) {
  const [localSettings, setLocalSettings] = useState<ShopSettings>(settings);
  const [savedMsg, setSavedMsg] = useState(false);

  const [newName, setNewName] = useState("");
  const [newHindi, setNewHindi] = useState("");
  const [newUnit, setNewUnit] = useState("Pc");
  const [newPrice, setNewPrice] = useState("");
  const [newDetails, setNewDetails] = useState("");

  // Edit existing item state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editHindi, setEditHindi] = useState("");
  const [editDetails, setEditDetails] = useState("");
  const [editUnit, setEditUnit] = useState("Pc");
  const [editPrice, setEditPrice] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const startEditItem = (item: CatalogItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditHindi(item.hindiLabel);
    setEditDetails(item.defaultDetails || "");
    setEditUnit(item.unit);
    setEditPrice(String(item.defaultPrice));
  };

  const saveEditItem = (id: string) => {
    const cleanName = editName.trim().toUpperCase();
    if (!cleanName) return;
    onUpdateCatalog(
      catalog.map((c) =>
        c.id === id
          ? {
              ...c,
              name: cleanName,
              hindiLabel: editHindi.trim() || cleanName,
              defaultDetails: editDetails.trim(),
              unit: editUnit,
              defaultPrice: Math.max(0, Number.parseFloat(editPrice) || 0),
            }
          : c
      )
    );
    setEditingItemId(null);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(localSettings);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const handleAddCatalogItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim().toUpperCase();
    if (!name) return;
    const next: CatalogItem = {
      id: createId("item"),
      sno: catalog.length + 1,
      name,
      hindiLabel: newHindi.trim() || name,
      category: "Furniture",
      defaultPrice: Math.max(0, Number.parseFloat(newPrice) || 0),
      unit: newUnit,
      defaultDetails: newDetails.trim(),
    };
    onUpdateCatalog([...catalog, next]);
    setNewName("");
    setNewHindi("");
    setNewUnit("Pc");
    setNewPrice("");
    setNewDetails("");
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      catalog,
      bills,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Danish_Furniture_House_Backup_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportBackup(parsed);
        alert("Backup successfully restore ho gaya!");
      } catch {
        alert("Invalid backup JSON file.");
      }
    };
    reader.readAsText(file);
  };

  if (mode === "catalog") {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#f0cf85]">
              <Package className="h-5 w-5" />
              Saman List Master ({catalog.length} Items)
            </h2>
            <p className="text-xs text-stone-400">
              Hindi/Label me English likhkar Space dabayein to Hindi ban jayega •
              Edit (✏️) se kisi bhi item ka naam, Hindi label, details ya rate
              badlein
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Kya aap Saman List ko default 12 items par reset karna chahte hain?"
                )
              ) {
                onUpdateCatalog(DEFAULT_SAMAN_LIST);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs font-semibold text-stone-300 hover:border-amber-500/40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default 12 Items
          </button>
        </div>

        {/* Add New Item */}
        <form
          onSubmit={handleAddCatalogItem}
          className="grid grid-cols-1 gap-2.5 rounded-2xl border border-stone-800 bg-[#1a1612] p-4 sm:grid-cols-6"
        >
          <input
            type="text"
            placeholder="Item Name (e.g. COOLER)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
            required
          />
          <HindiInput
            value={newHindi}
            onChange={setNewHindi}
            placeholder="Hindi / Label (e.g. palang + Space)"
          />
          <input
            type="text"
            placeholder="Details"
            value={newDetails}
            onChange={(e) => setNewDetails(e.target.value)}
            className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
          />
          <select
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value)}
            className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Default Rate (₹)"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Add Saman
          </button>
        </form>

        {/* Catalog List */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {catalog.map((item, idx) => {
            const isEditing = editingItemId === item.id;
            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="space-y-2.5 rounded-2xl border border-amber-400 bg-[#1f1913] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">
                      Editing #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveEditItem(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-extrabold text-stone-950 hover:bg-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingItemId(null)}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-300 hover:bg-stone-700"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Item Name"
                      className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-400"
                    />
                    <HindiInput
                      value={editHindi}
                      onChange={setEditHindi}
                      placeholder="Hindi / Label"
                    />
                    <input
                      type="text"
                      value={editDetails}
                      onChange={(e) => setEditDetails(e.target.value)}
                      placeholder="Details"
                      className="rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                    />
                    <div className="flex gap-2">
                      <select
                        value={editUnit}
                        onChange={(e) => setEditUnit(e.target.value)}
                        className="rounded-xl border border-stone-700 bg-[#120f0c] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        placeholder="Rate ₹"
                        className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-right text-xs font-bold text-[#f0cf85] outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-[#1a1612] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      #{idx + 1}
                    </span>
                    <p className="truncate text-sm font-extrabold text-white">
                      {item.name}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-400">
                    {item.hindiLabel} • {item.defaultDetails || "Standard"}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={item.unit}
                    onChange={(e) =>
                      onUpdateCatalog(
                        catalog.map((c) =>
                          c.id === item.id ? { ...c, unit: e.target.value } : c
                        )
                      )
                    }
                    className="rounded-lg border border-stone-700 bg-[#120f0c] px-2 py-1 text-xs text-stone-200 outline-none focus:border-amber-400"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <div className="text-right">
                    <span className="block text-[10px] text-stone-500">
                      Default Rate
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={item.defaultPrice}
                      onChange={(e) => {
                        const val = Math.max(
                          0,
                          Number.parseFloat(e.target.value) || 0
                        );
                        onUpdateCatalog(
                          catalog.map((c) =>
                            c.id === item.id ? { ...c, defaultPrice: val } : c
                          )
                        );
                      }}
                      className="w-20 rounded-lg border border-stone-700 bg-[#120f0c] px-2 py-1 text-right text-xs font-bold text-[#f0cf85] outline-none focus:border-amber-400 sm:w-24"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditItem(item)}
                    className="rounded-lg p-2 text-amber-300 hover:bg-amber-500/15"
                    title="Edit Item Name & Hindi Label"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCatalog(catalog.filter((c) => c.id !== item.id))
                    }
                    className="rounded-lg p-2 text-stone-500 hover:bg-red-500/10 hover:text-red-400"
                    aria-label="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Settings & Android APK Tab
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Shop Details Form */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-2xl border border-amber-500/20 bg-[#1a1612] p-5 lg:col-span-7"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-[#f0cf85]">
          <Store className="h-5 w-5" />
          Shop Details &amp; Social Links (PDF Header/Footer)
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Shop Name
            </label>
            <input
              type="text"
              value={localSettings.shopName}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, shopName: e.target.value })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Proprietor Name
            </label>
            <input
              type="text"
              value={localSettings.proprietor}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  proprietor: e.target.value,
                })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-stone-400">
            Shop Address
          </label>
          <textarea
            rows={2}
            value={localSettings.address}
            onChange={(e) =>
              setLocalSettings({ ...localSettings, address: e.target.value })
            }
            className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Mobile / WhatsApp Number
            </label>
            <input
              type="tel"
              placeholder="e.g. 9876543210"
              value={localSettings.phone}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, phone: e.target.value })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              UPI ID (Bill par QR code ke liye)
            </label>
            <input
              type="text"
              placeholder="e.g. rahmat@ybl"
              value={localSettings.upiId}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, upiId: e.target.value })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Instagram ID (PDF par dikhega)
            </label>
            <input
              type="text"
              value={localSettings.instagramId}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  instagramId: e.target.value,
                })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Facebook ID (PDF par dikhega)
            </label>
            <input
              type="text"
              value={localSettings.facebookId}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  facebookId: e.target.value,
                })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              GSTIN (Optional)
            </label>
            <input
              type="text"
              placeholder="Optional"
              value={localSettings.gstin}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, gstin: e.target.value })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-stone-400">
              Bill Prefix
            </label>
            <input
              type="text"
              value={localSettings.invoicePrefix}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  invoicePrefix: e.target.value.toUpperCase(),
                })
              }
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-stone-400">
            Bill Terms &amp; Conditions
          </label>
          <textarea
            rows={3}
            value={localSettings.terms}
            onChange={(e) =>
              setLocalSettings({ ...localSettings, terms: e.target.value })
            }
            className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
          >
            <Save className="h-4 w-4" />
            Save Settings
          </button>
          {savedMsg && (
            <span className="text-xs font-semibold text-emerald-400">
              Settings saved!
            </span>
          )}
        </div>
      </form>

      {/* Android APK & Backup Card */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-amber-500/25 bg-[#1a1612] p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#f0cf85]">
            <Smartphone className="h-5 w-5" />
            Android App &amp; APK Setup
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-300">
            Yeh billing system <strong>100% offline</strong> kaam karta hai.
            Aap isey Android phone me 2 tarikon se chala sakte hain:
          </p>

          <div className="mt-3 space-y-2.5 text-xs text-stone-300">
            <div className="rounded-xl border border-stone-800 bg-[#120f0c] p-3">
              <p className="font-bold text-amber-300">
                1. Direct Android App Install (PWA)
              </p>
              <p className="mt-1 text-stone-400">
                Android Chrome me Vercel URL open karein → Menu (⋮) →{" "}
                <strong>&ldquo;Install App&rdquo;</strong> ya{" "}
                <strong>&ldquo;Add to Home Screen&rdquo;</strong> dabayein.
              </p>
              {canInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App Now
                </button>
              )}
            </div>

            <div className="rounded-xl border border-stone-800 bg-[#120f0c] p-3">
              <p className="font-bold text-amber-300">
                2. Native Android APK (.apk file)
              </p>
              <p className="mt-1 text-stone-400">
                Capacitor Android project (<code>android/</code>) ready hai.
                Android Studio me <code>android/</code> open karke{" "}
                <strong>Build → Build APK(s)</strong> karein.
              </p>
            </div>
          </div>
        </div>

        {/* Data Backup & Restore */}
        <div className="rounded-2xl border border-stone-800 bg-[#1a1612] p-5">
          <h3 className="text-sm font-bold text-[#f0cf85]">
            Data Backup &amp; Restore ({bills.length} Bills)
          </h3>
          <p className="mt-1 text-xs text-stone-400">
            Apne sabhi bills aur khata ka backup JSON file me save karein.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-700"
            >
              <Download className="h-4 w-4" />
              Download Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#120f0c] px-3.5 py-2 text-xs font-bold text-stone-200 hover:border-amber-400"
            >
              <Upload className="h-4 w-4" />
              Restore Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
