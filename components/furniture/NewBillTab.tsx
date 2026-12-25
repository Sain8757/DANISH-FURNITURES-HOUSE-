"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Minus,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { createId, formatINR, generateNextInvoiceNumber } from "@/lib/furniture/store";
import type {
  Bill,
  BillItem,
  CatalogItem,
  PaymentMode,
  PaymentStatus,
  ShopSettings,
} from "@/lib/furniture/types";

interface NewBillTabProps {
  catalog: CatalogItem[];
  bills: Bill[];
  settings: ShopSettings;
  onSaveBill: (bill: Bill) => void;
}

export function NewBillTab({
  catalog,
  bills,
  settings,
  onSaveBill,
}: NewBillTabProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [billDate, setBillDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<BillItem[]>([]);

  const [discount, setDiscount] = useState<string>("0");
  const [gstPercent, setGstPercent] = useState<number>(
    settings.defaultGstPercent || 0
  );
  const [transportCharge, setTransportCharge] = useState<string>("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [paidInput, setPaidInput] = useState<string>("");
  const [paidTouched, setPaidTouched] = useState(false);
  const [warrantyNote, setWarrantyNote] = useState("");
  const [notes, setNotes] = useState("");

  // Custom item form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customDetails, setCustomDetails] = useState("");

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
        return prev.map((c) =>
          c.catalogId === item.id
            ? { ...c, qty: c.qty + 1, amount: (c.qty + 1) * c.rate }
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
          amount: item.defaultPrice,
        },
      ];
    });
  };

  const addCustomItem = () => {
    const name = customName.trim().toUpperCase();
    if (!name) return;
    const rate = Math.max(0, Number.parseFloat(customPrice) || 0);
    setCart((prev) => [
      ...prev,
      {
        id: createId("bi"),
        name,
        details: customDetails.trim(),
        qty: 1,
        unit: "Pc",
        rate,
        amount: rate,
      },
    ]);
    setCustomName("");
    setCustomPrice("");
    setCustomDetails("");
    setShowCustomForm(false);
  };

  const updateCartItem = (
    id: string,
    patch: Partial<Pick<BillItem, "qty" | "rate" | "details" | "name">>
  ) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty = patch.qty !== undefined ? Math.max(1, patch.qty) : item.qty;
        const nextRate =
          patch.rate !== undefined ? Math.max(0, patch.rate) : item.rate;
        return {
          ...item,
          ...patch,
          qty: nextQty,
          rate: nextRate,
          amount: nextQty * nextRate,
        };
      })
    );
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      alert("Kripya kam se kam ek saman list me add karein.");
      return;
    }

    const invoiceNumber = generateNextInvoiceNumber(
      bills,
      settings.invoicePrefix || "DFH"
    );

    const paymentStatus: PaymentStatus =
      balanceDue === 0 ? "PAID" : effectivePaid > 0 ? "PARTIAL" : "UNPAID";

    const now = new Date().toISOString();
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

    onSaveBill(newBill);

    // Reset form for next customer
    setCustomerName("");
    setCustomerMobile("");
    setCustomerAddress("");
    setCart([]);
    setDiscount("0");
    setTransportCharge("0");
    setPaidInput("");
    setPaidTouched(false);
    setWarrantyNote("");
    setNotes("");
  };

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* LEFT: Customer + Saman Quick-Pick */}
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

          <div className="mt-3">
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
        </section>

        {/* Saman List Quick-Select Grid */}
        <section className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4 shadow-lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
                Saman List (Tap to Add)
              </h2>
              <p className="text-[11px] text-stone-400">
                Sabhi 12 items ready — tap karein aur bill me jodein
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
            >
              <Plus className="h-3.5 w-3.5" />
              Custom Saman
            </button>
          </div>

          {showCustomForm && (
            <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-amber-500/30 bg-[#120f0c] p-3 sm:grid-cols-4">
              <input
                type="text"
                placeholder="Saman Name"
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
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Add Item
              </button>
            </div>
          )}

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saman (Palang, Kurshi, Sofa, Fridge, Almirah...)"
              className="w-full rounded-xl border border-stone-700 bg-[#120f0c] py-2 pl-9 pr-3 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filteredCatalog.map((item) => {
              const inCart = cart.find((c) => c.catalogId === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addCatalogItem(item)}
                  className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                    inCart
                      ? "border-amber-400 bg-amber-500/15"
                      : "border-stone-700/80 bg-[#120f0c] hover:border-amber-500/50 hover:bg-[#241e18]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-400">
                      #{item.sno}
                    </span>
                    {inCart && (
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
                        x{inCart.qty}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-extrabold tracking-wide text-white sm:text-sm">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-stone-400">
                      {item.hindiLabel}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#f0cf85]">
                      {formatINR(item.defaultPrice)}
                    </span>
                    <span className="text-[10px] text-stone-500">
                      /{item.unit}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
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
                Left side se kisi bhi saman par tap karein
              </p>
            </div>
          ) : (
            <div className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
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

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-stone-700 bg-[#1a1612] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartItem(item.id, { qty: item.qty - 1 })
                        }
                        className="rounded p-1 text-stone-300 hover:bg-stone-800"
                      >
                        <Minus className="h-3.5 w-3.5" />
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
                        className="w-10 bg-transparent text-center text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCartItem(item.id, { qty: item.qty + 1 })
                        }
                        className="rounded p-1 text-stone-300 hover:bg-stone-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-stone-400">Rate ₹</span>
                      <input
                        type="number"
                        min={0}
                        value={item.rate}
                        onChange={(e) =>
                          updateCartItem(item.id, {
                            rate: Number.parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-24 rounded-lg border border-stone-700 bg-[#1a1612] px-2 py-1 text-right text-xs font-bold text-white outline-none focus:border-amber-400"
                      />
                    </div>

                    <div className="text-right text-xs font-extrabold text-[#f0cf85]">
                      {formatINR(item.amount)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Adjustments: Discount, GST, Transport */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-800 pt-3">
            <div>
              <label className="mb-1 block text-[11px] text-stone-400">
                Discount (₹)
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
                <span>Discount (-)</span>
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
              <span className={balanceDue > 0 ? "text-red-400" : "text-emerald-400"}>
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
            Save & Generate Bill
          </button>
        </section>
      </div>
    </form>
  );
}
