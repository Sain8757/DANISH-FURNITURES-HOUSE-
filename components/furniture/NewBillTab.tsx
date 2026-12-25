"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { UNIT_OPTIONS } from "@/lib/furniture/defaults";
import {
  createId,
  formatINR,
  generateNextInvoiceNumber,
} from "@/lib/furniture/store";
import type {
  Bill,
  BillItem,
  CatalogItem,
  DeliveryStatus,
  PaymentMode,
  PaymentStatus,
  ShopSettings,
} from "@/lib/furniture/types";

interface NewBillTabProps {
  catalog: CatalogItem[];
  bills: Bill[];
  settings: ShopSettings;
  editingBill: Bill | null;
  onCancelEdit: () => void;
  onSaveBill: (bill: Bill, isEdit: boolean) => void;
  onAddCatalogItem: (item: CatalogItem) => void;
}

export function NewBillTab({
  catalog,
  bills,
  settings,
  editingBill,
  onCancelEdit,
  onSaveBill,
  onAddCatalogItem,
}: NewBillTabProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [billDate, setBillDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [showAllGrid, setShowAllGrid] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const [cart, setCart] = useState<BillItem[]>([]);
  const [discount, setDiscount] = useState<string>("0");
  const [gstPercent, setGstPercent] = useState<number>(
    settings.defaultGstPercent || 0
  );
  const [transportCharge, setTransportCharge] = useState<string>("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [deliveryStatus, setDeliveryStatus] =
    useState<DeliveryStatus>("DELIVERED");
  const [paidInput, setPaidInput] = useState<string>("");
  const [paidTouched, setPaidTouched] = useState(false);
  const [warrantyNote, setWarrantyNote] = useState("");
  const [notes, setNotes] = useState("");

  // Custom item form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customUnit, setCustomUnit] = useState("Pc");
  const [customDetails, setCustomDetails] = useState("");

  // Populate form when editing an existing bill
  useEffect(() => {
    if (!editingBill) return;
    setCustomerName(editingBill.customerName);
    setCustomerMobile(editingBill.customerMobile);
    setCustomerAddress(editingBill.customerAddress);
    setBillDate(editingBill.date.slice(0, 10));
    setCart(
      editingBill.items.map((it) => ({
        ...it,
        discount: it.discount ?? 0,
      }))
    );
    setDiscount(String(editingBill.discount || 0));
    setGstPercent(editingBill.gstPercent || 0);
    setTransportCharge(String(editingBill.transportCharge || 0));
    setPaymentMode(editingBill.paymentMode);
    setDeliveryStatus(editingBill.deliveryStatus ?? "DELIVERED");
    setPaidTouched(true);
    setPaidInput(String(editingBill.paidAmount));
    setWarrantyNote(editingBill.warrantyNote || "");
    setNotes(editingBill.notes || "");
  }, [editingBill]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const pastCustomers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; mobile: string; address: string }
    >();
    for (const b of bills) {
      if (!b.customerName) continue;
      const key = `${b.customerName.toLowerCase()}|${b.customerMobile}`;
      if (!map.has(key)) {
        map.set(key, {
          name: b.customerName,
          mobile: b.customerMobile,
          address: b.customerAddress,
        });
      }
    }
    return Array.from(map.values()).slice(0, 30);
  }, [bills]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((item) => {
      const alias = item.name === "TABLE" ? "tablke" : "";
      return (
        item.name.toLowerCase().includes(q) ||
        item.hindiLabel.toLowerCase().includes(q) ||
        (item.defaultDetails ?? "").toLowerCase().includes(q) ||
        alias.includes(q)
      );
    });
  }, [catalog, searchQuery]);

  const subtotal = useMemo(
    () => cart.reduce((sum, it) => sum + it.amount, 0),
    [cart]
  );

  const discountVal = Math.max(0, Number.parseFloat(discount) || 0);
  const transportVal = Math.max(0, Number.parseFloat(transportCharge) || 0);
  const taxable = Math.max(0, subtotal - discountVal);
  const gstAmount = Math.round((taxable * gstPercent) / 100);
  const grandTotal = Math.max(0, taxable + gstAmount + transportVal);

  const effectivePaid = paidTouched
    ? Math.min(grandTotal, Math.max(0, Number.parseFloat(paidInput) || 0))
    : paymentMode === "UDHAAR"
    ? 0
    : grandTotal;

  const balanceDue = Math.max(0, grandTotal - effectivePaid);

  const addCatalogItem = (item: CatalogItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.catalogId === item.id);
      if (existing) {
        const nextQty = existing.qty + 1;
        return prev.map((c) =>
          c.catalogId === item.id
            ? {
                ...c,
                qty: nextQty,
                amount: Math.max(0, nextQty * c.rate - c.discount),
              }
            : c
        );
      }
      return [
        ...prev,
        {
          id: createId("bi"),
          catalogId: item.id,
          name: item.name,
          details: item.defaultDetails || "",
          qty: 1,
          unit: item.unit,
          rate: item.defaultPrice,
          discount: 0,
          amount: item.defaultPrice,
        },
      ];
    });
    setSearchQuery("");
    setSearchOpen(false);
  };

  const addCustomItem = () => {
    const name = customName.trim().toUpperCase();
    if (!name) return;
    const rate = Math.max(0, Number.parseFloat(customPrice) || 0);
    const details = customDetails.trim();

    // Permanently save custom item to Saman List if not already present
    let catalogId = catalog.find(
      (c) => c.name.toUpperCase() === name
    )?.id;

    if (!catalogId) {
      const newCatalogItem: CatalogItem = {
        id: createId("item"),
        sno: catalog.length + 1,
        name,
        hindiLabel: name,
        category: "Furniture",
        defaultPrice: rate,
        unit: customUnit,
        defaultDetails: details,
      };
      onAddCatalogItem(newCatalogItem);
      catalogId = newCatalogItem.id;
    }

    setCart((prev) => [
      ...prev,
      {
        id: createId("bi"),
        catalogId,
        name,
        details,
        qty: 1,
        unit: customUnit,
        rate,
        discount: 0,
        amount: rate,
      },
    ]);

    setCustomName("");
    setCustomPrice("");
    setCustomUnit("Pc");
    setCustomDetails("");
    setShowCustomForm(false);
  };

  const updateCartItem = (
    id: string,
    patch: Partial<
      Pick<BillItem, "qty" | "rate" | "discount" | "unit" | "details" | "name">
    >
  ) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty =
          patch.qty !== undefined ? Math.max(1, patch.qty) : item.qty;
        const nextRate =
          patch.rate !== undefined ? Math.max(0, patch.rate) : item.rate;
        const nextDisc =
          patch.discount !== undefined
            ? Math.max(0, patch.discount)
            : item.discount;
        return {
          ...item,
          ...patch,
          qty: nextQty,
          rate: nextRate,
          discount: nextDisc,
          amount: Math.max(0, nextQty * nextRate - nextDisc),
        };
      })
    );
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const resetForm = () => {
    setCustomerName("");
    setCustomerMobile("");
    setCustomerAddress("");
    setCart([]);
    setDiscount("0");
    setTransportCharge("0");
    setDeliveryStatus("DELIVERED");
    setPaidInput("");
    setPaidTouched(false);
    setWarrantyNote("");
    setNotes("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      alert("Kripya kam se kam ek saman list me add karein.");
      return;
    }

    const paymentStatus: PaymentStatus =
      balanceDue === 0 ? "PAID" : effectivePaid > 0 ? "PARTIAL" : "UNPAID";

    const now = new Date().toISOString();

    if (editingBill) {
      const updatedBill: Bill = {
        ...editingBill,
        date: billDate || editingBill.date,
        customerName: customerName.trim() || "Walk-in Customer",
        customerMobile: customerMobile.trim(),
        customerAddress: customerAddress.trim(),
        items: cart,
        subtotal,
        discount: discountVal,
        gstPercent,
        gstAmount,
        transportCharge: transportVal,
        grandTotal,
        paidAmount: effectivePaid,
        balanceDue,
        paymentMode,
        paymentStatus,
        deliveryStatus,
        warrantyNote: warrantyNote.trim(),
        notes: notes.trim(),
        updatedAt: now,
      };
      onSaveBill(updatedBill, true);
      resetForm();
      return;
    }

    const invoiceNumber = generateNextInvoiceNumber(
      bills,
      settings.invoicePrefix || "DFH"
    );

    const newBill: Bill = {
      id: createId("bill"),
      invoiceNumber,
      date: billDate || now.slice(0, 10),
      customerName: customerName.trim() || "Walk-in Customer",
      customerMobile: customerMobile.trim(),
      customerAddress: customerAddress.trim(),
      items: cart,
      subtotal,
      discount: discountVal,
      gstPercent,
      gstAmount,
      transportCharge: transportVal,
      grandTotal,
      paidAmount: effectivePaid,
      balanceDue,
      paymentMode,
      paymentStatus,
      deliveryStatus,
      warrantyNote: warrantyNote.trim(),
      notes: notes.trim(),
      payments:
        effectivePaid > 0
          ? [
              {
                id: createId("pay"),
                date: now,
                amount: effectivePaid,
                mode: paymentMode,
                note: "Initial payment at billing",
              },
            ]
          : [],
      createdAt: now,
      updatedAt: now,
    };

    onSaveBill(newBill, false);
    resetForm();
  };

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Editing Banner */}
      {editingBill && (
        <div className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs lg:col-span-12">
          <span className="font-bold text-amber-200">
            Editing Bill: {editingBill.invoiceNumber} ({editingBill.customerName})
          </span>
          <button
            type="button"
            onClick={() => {
              onCancelEdit();
              resetForm();
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-stone-800 px-2.5 py-1 font-semibold text-stone-200 hover:bg-stone-700"
          >
            <X className="h-3.5 w-3.5" />
            Cancel Edit
          </button>
        </div>
      )}

      {/* LEFT: Customer + Search Saman */}
      <div className="space-y-5 lg:col-span-7">
        {/* Customer Info Card */}
        <section className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4 shadow-lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
              <UserPlus className="h-4 w-4" />
              Customer Details
            </h2>
            {pastCustomers.length > 0 && (
              <select
                className="rounded-lg border border-stone-700 bg-[#241e18] px-2.5 py-1 text-xs text-stone-200 outline-none focus:border-amber-400"
                defaultValue=""
                onChange={(e) => {
                  const chosen = pastCustomers[Number(e.target.value)];
                  if (!chosen) return;
                  setCustomerName(chosen.name);
                  setCustomerMobile(chosen.mobile);
                  setCustomerAddress(chosen.address);
                }}
              >
                <option value="" disabled>
                  Select Past Customer...
                </option>
                {pastCustomers.map((c, idx) => (
                  <option key={`${c.name}-${idx}`} value={idx}>
                    {c.name} {c.mobile ? `(${c.mobile})` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-stone-400">
                Customer Name *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Md Tariq / Rajesh"
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-400">
                Mobile Number
              </label>
              <input
                type="tel"
                value={customerMobile}
                onChange={(e) => setCustomerMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-400">
                Bill Date
              </label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-stone-400">
                Village / Address
              </label>
              <input
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="e.g. Chhatapur, Supaul"
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-400">
                Delivery Status
              </label>
              <select
                value={deliveryStatus}
                onChange={(e) =>
                  setDeliveryStatus(e.target.value as DeliveryStatus)
                }
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              >
                <option value="DELIVERED">Delivered</option>
                <option value="PENDING">Pending Delivery</option>
              </select>
            </div>
          </div>
        </section>

        {/* Search Saman (Collapsed by default, opens dropdown on search/focus) */}
        <section className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4 shadow-lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
                Search & Add Saman
              </h2>
              <p className="text-[11px] text-stone-400">
                Search box me likhein ya click karein — list dropdown me aayegi
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllGrid((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-700 bg-[#120f0c] px-2.5 py-1.5 text-xs font-semibold text-stone-300 hover:border-amber-400"
              >
                {showAllGrid ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Hide List
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    All ({catalog.length})
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowCustomForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Custom Saman
              </button>
            </div>
          </div>

          {showCustomForm && (
            <div className="mb-3 space-y-2 rounded-xl border border-amber-500/30 bg-[#120f0c] p-3">
              <p className="text-[11px] font-semibold text-amber-300">
                Custom saman aapki Saman List me permanently save ho jayega:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                <input
                  type="text"
                  placeholder="Saman Name *"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="rounded-lg border border-stone-700 bg-[#1a1612] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <input
                  type="text"
                  placeholder="Details (optional)"
                  value={customDetails}
                  onChange={(e) => setCustomDetails(e.target.value)}
                  className="rounded-lg border border-stone-700 bg-[#1a1612] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <select
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="rounded-lg border border-stone-700 bg-[#1a1612] px-2 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Rate (₹)"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className="rounded-lg border border-stone-700 bg-[#1a1612] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={addCustomItem}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
                >
                  Save & Add
                </button>
              </div>
            </div>
          )}

          {/* Search Input + Dropdown */}
          <div ref={searchContainerRef} className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Saman search karein (Palang, Kurshi, Table, Sofa, Fridge, Almirah...)"
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] py-2.5 pl-9 pr-9 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-2.5 text-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {searchOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-amber-500/30 bg-[#120f0c] shadow-2xl">
                {filteredCatalog.length === 0 ? (
                  <div className="p-4 text-center text-xs text-stone-400">
                    Koi item nahi mila — &ldquo;Custom Saman&rdquo; se add karein.
                  </div>
                ) : (
                  filteredCatalog.map((item) => {
                    const inCart = cart.find((c) => c.catalogId === item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => addCatalogItem(item)}
                        className="flex w-full items-center justify-between gap-3 border-b border-stone-800/80 px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-[#241e18]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-400">
                              #{item.sno}
                            </span>
                            <span className="text-xs font-extrabold text-white sm:text-sm">
                              {item.name}
                            </span>
                            <span className="text-[11px] text-stone-400">
                              {item.hindiLabel}
                            </span>
                            {inCart && (
                              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-stone-950">
                                x{inCart.qty}
                              </span>
                            )}
                          </div>
                          {item.defaultDetails && (
                            <p className="mt-0.5 truncate text-[11px] text-stone-500">
                              {item.defaultDetails}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="text-xs font-bold text-[#f0cf85]">
                            {formatINR(item.defaultPrice)}
                          </span>
                          <span className="block text-[10px] text-stone-500">
                            /{item.unit}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Optional Expandable Grid */}
          {showAllGrid && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {catalog.map((item) => {
                const inCart = cart.find((c) => c.catalogId === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addCatalogItem(item)}
                    className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                      inCart
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-stone-700/80 bg-[#120f0c] hover:border-amber-500/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-stone-400">
                        #{item.sno}
                      </span>
                      {inCart && (
                        <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-stone-950">
                          x{inCart.qty}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-white">
                      {item.name}
                    </p>
                    <p className="text-[11px] font-bold text-[#f0cf85]">
                      {formatINR(item.defaultPrice)}/{item.unit}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT: Active Bill Cart & Totals */}
      <div className="space-y-4 lg:col-span-5">
        <section className="rounded-2xl border border-amber-500/30 bg-[#1a1612] p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
              <Receipt className="h-4 w-4" />
              Bill Items ({cart.length})
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-red-400 hover:text-red-300"
              >
                Clear All
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-700 py-10 text-center">
              <p className="text-sm font-medium text-stone-400">
                Abhi koi saman add nahi hai
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Search box me saman ka naam likhkar add karein
              </p>
            </div>
          ) : (
            <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
              {cart.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-800 bg-[#120f0c] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-amber-300">
                        {idx + 1}. {item.name}
                      </p>
                      <input
                        type="text"
                        value={item.details}
                        onChange={(e) =>
                          updateCartItem(item.id, { details: e.target.value })
                        }
                        placeholder="Size / Model / Color..."
                        className="mt-1 w-full rounded border border-stone-800 bg-[#1a1612] px-2 py-1 text-[11px] text-stone-200 placeholder-stone-500 outline-none focus:border-amber-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-red-500/10 hover:text-red-400"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Qty, Unit (Pc/Litre/Kg/etc.), Rate, Per-Item Discount */}
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="flex items-center justify-between rounded-lg border border-stone-700 bg-[#1a1612] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartItem(item.id, { qty: item.qty - 1 })
                        }
                        className="rounded p-1 text-stone-300 hover:bg-stone-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) =>
                          updateCartItem(item.id, {
                            qty: Number.parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className="w-9 bg-transparent text-center text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCartItem(item.id, { qty: item.qty + 1 })
                        }
                        className="rounded p-1 text-stone-300 hover:bg-stone-800"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateCartItem(item.id, { unit: e.target.value })
                      }
                      className="rounded-lg border border-stone-700 bg-[#1a1612] px-2 py-1 text-xs font-semibold text-white outline-none focus:border-amber-400"
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>

                    <div>
                      <input
                        type="number"
                        min={0}
                        value={item.rate}
                        onChange={(e) =>
                          updateCartItem(item.id, {
                            rate: Number.parseFloat(e.target.value) || 0,
                          })
                        }
                        placeholder="Rate ₹"
                        title="Rate per unit (₹)"
                        className="w-full rounded-lg border border-stone-700 bg-[#1a1612] px-2 py-1 text-right text-xs font-bold text-white outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <input
                        type="number"
                        min={0}
                        value={item.discount || ""}
                        onChange={(e) =>
                          updateCartItem(item.id, {
                            discount: Number.parseFloat(e.target.value) || 0,
                          })
                        }
                        placeholder="Disc ₹"
                        title="Per-item Discount (₹)"
                        className="w-full rounded-lg border border-stone-700 bg-[#1a1612] px-2 py-1 text-right text-xs font-semibold text-emerald-400 placeholder-stone-500 outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-stone-500">
                      {item.qty} {item.unit} × {formatINR(item.rate)}
                      {item.discount > 0 ? ` - ${formatINR(item.discount)}` : ""}
                    </span>
                    <span className="text-xs font-extrabold text-[#f0cf85]">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Adjustments: Extra Discount, GST, Transport */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-800 pt-3">
            <div>
              <label className="mb-1 block text-[11px] text-stone-400">
                Extra Disc (₹)
              </label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-stone-400">
                GST %
              </label>
              <select
                value={gstPercent}
                onChange={(e) => setGstPercent(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2 py-1.5 text-xs text-white outline-none focus:border-amber-400"
              >
                <option value={0}>No GST (0%)</option>
                <option value={5}>5% GST</option>
                <option value={12}>12% GST</option>
                <option value={18}>18% GST</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-stone-400">
                Transport (₹)
              </label>
              <input
                type="number"
                min={0}
                value={transportCharge}
                onChange={(e) => setTransportCharge(e.target.value)}
                className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Payment Mode & Paid Amount */}
          <div className="mt-3 space-y-2.5 border-t border-stone-800 pt-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-stone-400">
                Payment Mode
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(["CASH", "UPI", "CARD", "BANK", "UDHAAR"] as PaymentMode[]).map(
                  (mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setPaymentMode(mode);
                        if (mode === "UDHAAR") {
                          setPaidTouched(true);
                          setPaidInput("0");
                        } else {
                          setPaidTouched(false);
                        }
                      }}
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                        paymentMode === mode
                          ? "bg-amber-500 text-stone-950"
                          : "border border-stone-700 bg-[#120f0c] text-stone-300 hover:border-amber-500/40"
                      }`}
                    >
                      {mode}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[11px] text-stone-400">
                  Paid Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={grandTotal}
                  value={paidTouched ? paidInput : String(effectivePaid)}
                  onChange={(e) => {
                    setPaidTouched(true);
                    setPaidInput(e.target.value);
                  }}
                  className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-3 py-1.5 text-sm font-bold text-emerald-400 outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex gap-1.5 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setPaidTouched(true);
                    setPaidInput(String(grandTotal));
                  }}
                  className="rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Full
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaidTouched(true);
                    setPaidInput("0");
                  }}
                  className="rounded-lg bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/25"
                >
                  Zero
                </button>
              </div>
            </div>

            <div>
              <input
                type="text"
                value={warrantyNote}
                onChange={(e) => setWarrantyNote(e.target.value)}
                placeholder="Warranty / Guarantee Note (e.g. 5 Year Compressor Warranty)"
                className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-3 py-1.5 text-xs text-white placeholder-stone-500 outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Totals Box */}
          <div className="mt-4 space-y-1.5 rounded-xl bg-[#120f0c] p-3.5 text-xs">
            <div className="flex justify-between text-stone-400">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {discountVal > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Extra Discount (-)</span>
                <span>-{formatINR(discountVal)}</span>
              </div>
            )}
            {gstAmount > 0 && (
              <div className="flex justify-between text-stone-400">
                <span>GST ({gstPercent}%)</span>
                <span>{formatINR(gstAmount)}</span>
              </div>
            )}
            {transportVal > 0 && (
              <div className="flex justify-between text-stone-400">
                <span>Transport</span>
                <span>{formatINR(transportVal)}</span>
              </div>
            )}
            <div className="my-1 border-t border-stone-800" />
            <div className="flex justify-between text-base font-extrabold text-[#f0cf85]">
              <span>Grand Total</span>
              <span>{formatINR(grandTotal)}</span>
            </div>
            <div className="flex justify-between font-semibold text-stone-300">
              <span>Balance Due (Baaki)</span>
              <span
                className={balanceDue > 0 ? "text-red-400" : "text-emerald-400"}
              >
                {formatINR(balanceDue)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={cart.length === 0}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4a853] to-[#b8862d] py-3 text-sm font-extrabold text-stone-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCircle2 className="h-5 w-5" />
            {editingBill ? "Update Bill" : "Save & Generate Bill"}
          </button>
        </section>
      </div>
    </form>
  );
}
