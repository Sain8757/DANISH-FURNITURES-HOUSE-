"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  const [showList, setShowList] = useState(false);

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
  };

  const addCustomItem = () => {
    const name = customName.trim().toUpperCase();
    if (!name) return;
    const rate = Math.max(0, Number.parseFloat(customPrice) || 0);
    const details = customDetails.trim();

    let catalogId = catalog.find((c) => c.name.toUpperCase() === name)?.id;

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

  // Show inline list when user types OR clicks Search/Show List
  const isDropdownVisible = showList || searchQuery.trim().length > 0;

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Editing Banner */}
      {editingBill && (
        <div className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs">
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

      {/* 1. Customer Details */}
      <section className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4 shadow-lg">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
            <UserPlus className="h-4 w-4" />
            1. Customer Details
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
              Mobile Number (WhatsApp)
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-stone-400">Date</label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-400">
                Delivery
              </label>
              <select
                value={deliveryStatus}
                onChange={(e) =>
                  setDeliveryStatus(e.target.value as DeliveryStatus)
                }
                className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-2 py-2 text-xs text-white outline-none focus:border-amber-400"
              >
                <option value="DELIVERED">Delivered</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Search Saman + Inline Qty, Unit, Rate & Discount */}
      <section className="rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4 shadow-lg">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
              2. Search &amp; Add Saman
            </h2>
            <p className="text-[11px] text-stone-400">
              Search me likhein ya &ldquo;List Kholen&rdquo; dabayein — yahin Add,
              Quantity, Rate aur Discount set karein
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowList((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-1.5 text-xs font-bold text-stone-200 hover:border-amber-400"
            >
              {showList ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  List Band Karein
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  List Kholen ({catalog.length})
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

        {/* Custom Saman Form (Auto-saves to Saman List) */}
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
                Save &amp; Add
              </button>
            </div>
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setShowList(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowList(true);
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
        </div>

        {/* Inline Search Results / Dropdown with Direct Add + Qty + Unit + Rate + Discount */}
        {isDropdownVisible && (
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto rounded-xl border border-amber-500/25 bg-[#120f0c] p-2.5">
            {filteredCatalog.length === 0 ? (
              <div className="py-6 text-center text-xs text-stone-400">
                Koi saman nahi mila — upar &ldquo;Custom Saman&rdquo; button se
                add karein.
              </div>
            ) : (
              filteredCatalog.map((item) => {
                const inCart = cart.find((c) => c.catalogId === item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition ${
                      inCart
                        ? "border-amber-400/70 bg-[#1f1913]"
                        : "border-stone-800 bg-[#1a1612]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-400">
                            #{item.sno}
                          </span>
                          <span className="text-sm font-extrabold text-white">
                            {item.name}
                          </span>
                          <span className="text-xs text-stone-400">
                            {item.hindiLabel}
                          </span>
                        </div>
                        {item.defaultDetails && !inCart && (
                          <p className="mt-0.5 text-[11px] text-stone-500">
                            {item.defaultDetails}
                          </p>
                        )}
                      </div>

                      {!inCart ? (
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold text-[#f0cf85]">
                            {formatINR(item.defaultPrice)}/{item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => addCatalogItem(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#f0cf85]">
                            {formatINR(inCart.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCartItem(inCart.id)}
                            className="rounded-lg p-1 text-red-400 hover:bg-red-500/15"
                            title="Remove"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Inline Qty, Unit, Rate, Discount right inside the search item */}
                    {inCart && (
                      <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-stone-800 pt-2.5 sm:grid-cols-5">
                        <input
                          type="text"
                          value={inCart.details}
                          onChange={(e) =>
                            updateCartItem(inCart.id, { details: e.target.value })
                          }
                          placeholder="Model / Size"
                          className="col-span-2 rounded-lg border border-stone-700 bg-[#120f0c] px-2.5 py-1.5 text-xs text-stone-200 placeholder-stone-500 outline-none focus:border-amber-400 sm:col-span-1"
                        />

                        <div className="flex items-center justify-between rounded-lg border border-stone-700 bg-[#120f0c] p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(inCart.id, { qty: inCart.qty - 1 })
                            }
                            className="rounded p-1 text-stone-300 hover:bg-stone-800"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={inCart.qty}
                            onChange={(e) =>
                              updateCartItem(inCart.id, {
                                qty: Number.parseInt(e.target.value, 10) || 1,
                              })
                            }
                            className="w-10 bg-transparent text-center text-xs font-bold text-white outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(inCart.id, { qty: inCart.qty + 1 })
                            }
                            className="rounded p-1 text-stone-300 hover:bg-stone-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <select
                          value={inCart.unit}
                          onChange={(e) =>
                            updateCartItem(inCart.id, { unit: e.target.value })
                          }
                          className="rounded-lg border border-stone-700 bg-[#120f0c] px-2 py-1.5 text-xs font-semibold text-white outline-none focus:border-amber-400"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>

                        <div className="relative">
                          <span className="pointer-events-none absolute left-2 top-1.5 text-[10px] text-stone-400">
                            ₹
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={inCart.rate}
                            onChange={(e) =>
                              updateCartItem(inCart.id, {
                                rate: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="Rate"
                            title="Rate (₹)"
                            className="w-full rounded-lg border border-stone-700 bg-[#120f0c] py-1.5 pl-5 pr-2 text-right text-xs font-bold text-white outline-none focus:border-amber-400"
                          />
                        </div>

                        <div className="relative">
                          <span className="pointer-events-none absolute left-2 top-1.5 text-[10px] text-emerald-400">
                            -₹
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={inCart.discount || ""}
                            onChange={(e) =>
                              updateCartItem(inCart.id, {
                                discount:
                                  Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="Disc"
                            title="Item Discount (₹)"
                            className="w-full rounded-lg border border-stone-700 bg-[#120f0c] py-1.5 pl-6 pr-2 text-right text-xs font-semibold text-emerald-400 placeholder-stone-500 outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* 3. Selected Bill Items + GST, Transport & Payment */}
      <section className="rounded-2xl border border-amber-500/30 bg-[#1a1612] p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#f0cf85]">
            <Receipt className="h-4 w-4" />
            3. Selected Items ({cart.length}) &amp; GST / Transport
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
          <div className="rounded-xl border border-dashed border-stone-700 py-6 text-center text-xs text-stone-400">
            Upar search box se saman add karein — sabhi selected items yahan
            dikhenge.
          </div>
        ) : (
          <div className="mb-4 space-y-2">
            {cart.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-[#120f0c] px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-amber-300">
                    {idx + 1}. {item.name}
                  </span>
                  {item.details && (
                    <span className="ml-1.5 text-stone-400">
                      ({item.details})
                    </span>
                  )}
                  <span className="ml-2 text-stone-400">
                    • {item.qty} {item.unit} × {formatINR(item.rate)}
                    {item.discount > 0
                      ? ` (-${formatINR(item.discount)})`
                      : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[#f0cf85]">
                    {formatINR(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCartItem(item.id)}
                    className="rounded p-1 text-stone-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* GST, Extra Discount, Transport & Payment */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-stone-400">
                  Extra Disc (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-stone-400">
                  GST %
                </label>
                <select
                  value={gstPercent}
                  onChange={(e) => setGstPercent(Number(e.target.value))}
                  className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2 py-2 text-xs text-white outline-none focus:border-amber-400"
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
                  className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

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
                      className={`rounded-lg py-2 text-[11px] font-bold transition ${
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
                  className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm font-bold text-emerald-400 outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex gap-1.5 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setPaidTouched(true);
                    setPaidInput(String(grandTotal));
                  }}
                  className="rounded-lg bg-emerald-500/15 px-3 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Full
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaidTouched(true);
                    setPaidInput("0");
                  }}
                  className="rounded-lg bg-red-500/15 px-3 py-2 text-[11px] font-bold text-red-300 hover:bg-red-500/25"
                >
                  Zero
                </button>
              </div>
            </div>

            <input
              type="text"
              value={warrantyNote}
              onChange={(e) => setWarrantyNote(e.target.value)}
              placeholder="Warranty / Guarantee Note (e.g. 5 Year Compressor Warranty)"
              className="w-full rounded-lg border border-stone-700 bg-[#120f0c] px-3 py-2 text-xs text-white placeholder-stone-500 outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex flex-col justify-between rounded-xl bg-[#120f0c] p-4">
            <div className="space-y-1.5 text-xs">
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
              <div className="my-2 border-t border-stone-800" />
              <div className="flex justify-between text-lg font-extrabold text-[#f0cf85]">
                <span>Grand Total</span>
                <span>{formatINR(grandTotal)}</span>
              </div>
              <div className="flex justify-between font-semibold text-emerald-400">
                <span>Paid</span>
                <span>{formatINR(effectivePaid)}</span>
              </div>
              <div className="flex justify-between font-bold text-stone-300">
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
          </div>
        </div>
      </section>
    </form>
  );
}
