"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  IndianRupee,
  MessageCircle,
  Search,
  Trash2,
  Truck,
} from "lucide-react";
import { formatINR } from "@/lib/furniture/store";
import {
  downloadBillPdf,
  exportBillsToExcel,
  openCustomerWhatsAppWithPdf,
} from "@/lib/furniture/pdf";
import type { Bill, PaymentMode, ShopSettings } from "@/lib/furniture/types";

interface BillsAndKhataTabProps {
  mode: "bills" | "khata";
  bills: Bill[];
  settings: ShopSettings;
  onViewBill: (bill: Bill) => void;
  onEditBill: (bill: Bill) => void;
  onToggleDelivery: (billId: string) => void;
  onDeleteBill: (id: string) => void;
  onCollectPayment: (billId: string, amount: number, payMode: PaymentMode) => void;
}

export function BillsAndKhataTab({
  mode,
  bills,
  settings,
  onViewBill,
  onEditBill,
  onToggleDelivery,
  onDeleteBill,
  onCollectPayment,
}: BillsAndKhataTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PAID" | "BAAKI" | "PENDING_DELIVERY"
  >(mode === "khata" ? "BAAKI" : "ALL");
  const [settlingBill, setSettlingBill] = useState<Bill | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMode, setSettleMode] = useState<PaymentMode>("CASH");

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      if (statusFilter === "PAID" && b.balanceDue > 0) return false;
      if (statusFilter === "BAAKI" && b.balanceDue <= 0) return false;
      if (
        statusFilter === "PENDING_DELIVERY" &&
        b.deliveryStatus !== "PENDING"
      )
        return false;
      if (!q) return true;
      return (
        b.invoiceNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerMobile.toLowerCase().includes(q) ||
        b.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [bills, search, statusFilter]);

  const khataSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        customerName: string;
        customerMobile: string;
        billCount: number;
        totalAmount: number;
        totalPaid: number;
        totalDue: number;
      }
    >();
    for (const b of bills) {
      const key = `${b.customerName.toLowerCase()}|${b.customerMobile}`;
      const existing = map.get(key) ?? {
        customerName: b.customerName,
        customerMobile: b.customerMobile,
        billCount: 0,
        totalAmount: 0,
        totalPaid: 0,
        totalDue: 0,
      };
      existing.billCount += 1;
      existing.totalAmount += b.grandTotal;
      existing.totalPaid += b.paidAmount;
      existing.totalDue += b.balanceDue;
      map.set(key, existing);
    }
    return Array.from(map.values())
      .filter((c) => c.totalDue > 0)
      .sort((a, b) => b.totalDue - a.totalDue);
  }, [bills]);

  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingBill) return;
    const amt = Math.min(
      settlingBill.balanceDue,
      Math.max(0, Number.parseFloat(settleAmount) || 0)
    );
    if (amt <= 0) return;
    onCollectPayment(settlingBill.id, amt, settleMode);
    setSettlingBill(null);
    setSettleAmount("");
  };

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/20 bg-[#1a1612] p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer, mobile, bill no, or saman..."
            className="w-full rounded-xl border border-stone-700 bg-[#120f0c] py-2 pl-9 pr-3 text-sm text-white placeholder-stone-500 outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: "All Bills" },
              { id: "PAID", label: "Full Paid" },
              { id: "BAAKI", label: "Baaki / Udhaar" },
              { id: "PENDING_DELIVERY", label: "Pending Delivery" },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                statusFilter === st.id
                  ? "bg-amber-500 text-stone-950"
                  : "border border-stone-700 bg-[#120f0c] text-stone-300"
              }`}
            >
              {st.label}
            </button>
          ))}

          {bills.length > 0 && (
            <button
              type="button"
              onClick={() => exportBillsToExcel(bills)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </button>
          )}
        </div>
      </div>

      {/* Khata Summary Cards */}
      {mode === "khata" && khataSummary.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {khataSummary.map((c, idx) => (
            <div
              key={`${c.customerName}-${idx}`}
              className="rounded-xl border border-red-500/25 bg-[#1a1612] p-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-white">{c.customerName}</p>
                  <p className="text-xs text-stone-400">
                    {c.customerMobile || "No Mobile"} • {c.billCount} Bill(s)
                  </p>
                </div>
                <span className="rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-extrabold text-red-300">
                  Baaki: {formatINR(c.totalDue)}
                </span>
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-stone-400">
                <span>Total: {formatINR(c.totalAmount)}</span>
                <span className="text-emerald-400">
                  Paid: {formatINR(c.totalPaid)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bills List */}
      {filteredBills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-700 bg-[#1a1612] py-14 text-center">
          <p className="text-sm font-semibold text-stone-300">
            Koi bill nahi mila
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Naya bill banane ke liye &ldquo;New Bill&rdquo; tab par jayein.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBills.map((bill) => (
            <div
              key={bill.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-800 bg-[#1a1612] p-4 transition hover:border-amber-500/30 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-300">
                    {bill.invoiceNumber}
                  </span>
                  <span className="text-sm font-bold text-white">
                    {bill.customerName}
                  </span>
                  {bill.customerMobile && (
                    <span className="text-xs text-stone-400">
                      ({bill.customerMobile})
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      bill.balanceDue === 0
                        ? "bg-emerald-500/15 text-emerald-300"
                        : bill.paidAmount > 0
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-red-500/15 text-red-300"
                    }`}
                  >
                    {bill.paymentStatus}
                  </span>
                  {bill.deliveryStatus === "PENDING" && (
                    <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-300">
                      Delivery Pending
                    </span>
                  )}
                </div>

                <p className="truncate text-xs text-stone-400">
                  {new Date(bill.date).toLocaleDateString("en-IN")} •{" "}
                  {bill.items
                    .map((i) => `${i.name} (${i.qty} ${i.unit})`)
                    .join(", ")}
                </p>

                <div className="flex flex-wrap gap-4 pt-1 text-xs">
                  <span className="font-bold text-[#f0cf85]">
                    Total: {formatINR(bill.grandTotal)}
                  </span>
                  <span className="text-emerald-400">
                    Paid: {formatINR(bill.paidAmount)}
                  </span>
                  {bill.balanceDue > 0 && (
                    <span className="font-bold text-red-400">
                      Baaki: {formatINR(bill.balanceDue)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {bill.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettlingBill(bill);
                      setSettleAmount(String(bill.balanceDue));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-stone-950 hover:bg-emerald-400"
                  >
                    <IndianRupee className="h-3.5 w-3.5" />
                    Jama Karein
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleDelivery(bill.id)}
                  title="Toggle Delivery Status"
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold ${
                    bill.deliveryStatus === "PENDING"
                      ? "bg-orange-500/20 text-orange-300"
                      : "bg-stone-800 text-stone-300 hover:bg-stone-700"
                  }`}
                >
                  <Truck className="h-3.5 w-3.5" />
                  {bill.deliveryStatus === "PENDING" ? "Pending" : "Delivered"}
                </button>

                <button
                  type="button"
                  onClick={() => onViewBill(bill)}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View
                </button>

                <button
                  type="button"
                  onClick={() => onEditBill(bill)}
                  className="inline-flex items-center justify-center rounded-xl bg-stone-800 p-2 text-stone-200 hover:bg-stone-700"
                  title="Edit Bill"
                >
                  <Edit3 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => downloadBillPdf(bill, settings)}
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>

                <button
                  type="button"
                  onClick={() => openCustomerWhatsAppWithPdf(bill, settings)}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600/20 p-2 text-emerald-400 hover:bg-emerald-600/30"
                  title="Open Customer WhatsApp + Download PDF"
                >
                  <MessageCircle className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Kya aap bill ${bill.invoiceNumber} delete karna chahte hain?`
                      )
                    ) {
                      onDeleteBill(bill.id);
                    }
                  }}
                  className="inline-flex items-center justify-center rounded-xl bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20"
                  aria-label="Delete bill"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Settle Baaki Modal */}
      {settlingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSettleSubmit}
            className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#1a1612] p-5 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#f0cf85]">
              Baaki Jama Karein ({settlingBill.invoiceNumber})
            </h3>
            <p className="mt-1 text-xs text-stone-400">
              Customer: {settlingBill.customerName} • Remaining:{" "}
              <span className="font-bold text-red-400">
                {formatINR(settlingBill.balanceDue)}
              </span>
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-stone-300">
                  Jama Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={settlingBill.balanceDue}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm font-bold text-white outline-none focus:border-amber-400"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-stone-300">
                  Payment Mode
                </label>
                <select
                  value={settleMode}
                  onChange={(e) => setSettleMode(e.target.value as PaymentMode)}
                  className="w-full rounded-xl border border-stone-700 bg-[#120f0c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                >
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">CARD</option>
                  <option value="BANK">BANK</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettlingBill(null)}
                className="rounded-xl bg-stone-800 px-4 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-emerald-400"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
