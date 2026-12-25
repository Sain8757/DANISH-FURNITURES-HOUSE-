"use client";

import React, { useState } from "react";
import { Download, MessageCircle, Printer, Share2, Trash2, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatINR, numberToIndianWords } from "@/lib/furniture/store";
import {
  downloadBillPdf,
  openCustomerWhatsAppWithPdf,
  shareBillPdfNative,
} from "@/lib/furniture/pdf";
import type { Bill, ShopSettings } from "@/lib/furniture/types";

interface InvoicePreviewModalProps {
  bill: Bill | null;
  settings: ShopSettings;
  onClose: () => void;
  onDeleteBill: (id: string) => void;
}

export function InvoicePreviewModal({
  bill,
  settings,
  onClose,
  onDeleteBill,
}: InvoicePreviewModalProps) {
  const [waHint, setWaHint] = useState<string>("");

  if (!bill) return null;

  const upiUri = settings.upiId
    ? `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(
        settings.shopName
      )}&am=${bill.balanceDue > 0 ? bill.balanceDue : bill.grandTotal}&cu=INR`
    : "";

  const handleDirectWhatsApp = async () => {
    await openCustomerWhatsAppWithPdf(bill, settings);
    setWaHint(
      bill.customerMobile
        ? `PDF download ho gaya & ${bill.customerMobile} par WhatsApp khul gaya — PDF attach karke send karein!`
        : "PDF download ho gaya & WhatsApp khul gaya — PDF attach karke send karein!"
    );
    setTimeout(() => setWaHint(""), 6000);
  };

  const handleNativeSharePdf = async () => {
    const res = await shareBillPdfNative(bill, settings);
    if (res === "downloaded_and_opened") {
      setWaHint("PDF download ho gaya & WhatsApp khul gaya!");
      setTimeout(() => setWaHint(""), 5000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm">
      {/* Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-[#14110e] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300">
            {bill.invoiceNumber}
          </span>
          <span className="text-sm font-medium text-stone-200">
            {bill.customerName || "Walk-in Customer"}
          </span>
          {waHint && (
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              {waHint}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadBillPdf(bill, settings)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-400"
          >
            <Download className="h-4 w-4" />
            PDF Download
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-100 transition hover:bg-stone-700"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>

          <button
            type="button"
            onClick={handleNativeSharePdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-500"
          >
            <Share2 className="h-4 w-4" />
            WhatsApp (PDF + Text)
          </button>

          <button
            type="button"
            onClick={handleDirectWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-stone-700"
            title="Customer ke number par direct chat kholein"
          >
            <MessageCircle className="h-4 w-4" />
            Direct Number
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
                onClose();
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-2 text-xs font-bold text-red-300 hover:bg-red-500/25"
            title="Delete Bill"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Printable Invoice Sheet */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        <div className="print-sheet mx-auto max-w-3xl rounded-xl border-4 border-double border-amber-600/80 bg-white text-stone-900 shadow-2xl">
          {/* Executive Top Brand Header */}
          <div className="flex flex-col gap-4 border-b-4 border-amber-500 bg-[#14100c] p-5 text-white sm:flex-row sm:items-center">
            <img
              src="/danish-logo.jpg"
              alt={settings.shopName}
              className="h-20 w-20 shrink-0 rounded-xl border-2 border-amber-400/60 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-extrabold tracking-wide text-[#f0cf85] sm:text-2xl">
                  {settings.shopName}
                </h1>
                <span className="rounded bg-[#d4a853] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-stone-950">
                  RETAIL INVOICE
                </span>
              </div>
              <p className="text-[10px] font-bold tracking-widest text-amber-400">
                FURNITURE &amp; HOME APPLIANCES SHOWROOM
              </p>
              <p className="mt-0.5 text-xs font-bold tracking-wider text-white">
                PROPRIETOR: {settings.proprietor}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                {settings.address}
              </p>
              {(settings.phone || settings.gstin) && (
                <p className="mt-1 text-xs font-semibold text-amber-300">
                  {settings.phone ? `Mob/WhatsApp: ${settings.phone}` : ""}
                  {settings.phone && settings.altPhone ? ` / ${settings.altPhone}` : ""}
                  {settings.phone && settings.gstin ? "  |  " : ""}
                  {settings.gstin ? `GSTIN: ${settings.gstin}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {/* Customer & Bill Info */}
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-stone-200 bg-stone-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  Bill To (Customer)
                </p>
                <p className="mt-1 text-base font-bold text-stone-900">
                  {bill.customerName || "Walk-in Customer"}
                </p>
                {bill.customerMobile && (
                  <p className="text-xs font-medium text-stone-700">
                    Mob: {bill.customerMobile}
                  </p>
                )}
                {bill.customerAddress && (
                  <p className="mt-0.5 text-xs text-stone-600">
                    Address: {bill.customerAddress}
                  </p>
                )}
              </div>

              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  Invoice Details
                </p>
                <p className="mt-1 text-base font-extrabold text-stone-900">
                  {bill.invoiceNumber}
                </p>
                <p className="text-xs text-stone-700">
                  Date:{" "}
                  {new Date(bill.date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5 sm:justify-end">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      bill.paymentStatus === "PAID"
                        ? "bg-emerald-100 text-emerald-800"
                        : bill.paymentStatus === "PARTIAL"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {bill.paymentStatus} • {bill.paymentMode}
                  </span>
                  {bill.deliveryStatus === "PENDING" && (
                    <span className="inline-block rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                      Delivery Pending
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Proper Numbered Saman Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#241e18] text-[#f0cf85]">
                    <th className="border border-stone-300 px-2 py-2 text-center">
                      S.No
                    </th>
                    <th className="border border-stone-300 px-3 py-2">
                      Saman / Item
                    </th>
                    <th className="border border-stone-300 px-3 py-2">
                      Details / Model
                    </th>
                    <th className="border border-stone-300 px-2 py-2 text-center">
                      Qty
                    </th>
                    <th className="border border-stone-300 px-2.5 py-2 text-right">
                      Rate
                    </th>
                    <th className="border border-stone-300 px-2.5 py-2 text-right">
                      Disc.
                    </th>
                    <th className="border border-stone-300 px-3 py-2 text-right">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item, idx) => (
                    <tr
                      key={item.id}
                      className={idx % 2 === 0 ? "bg-white" : "bg-stone-50"}
                    >
                      <td className="border border-stone-200 px-2 py-2 text-center font-medium">
                        {idx + 1}
                      </td>
                      <td className="border border-stone-200 px-3 py-2 font-bold text-stone-900">
                        {item.name}
                      </td>
                      <td className="border border-stone-200 px-3 py-2 text-stone-600">
                        {item.details || "-"}
                      </td>
                      <td className="border border-stone-200 px-2 py-2 text-center">
                        {item.qty} {item.unit}
                      </td>
                      <td className="border border-stone-200 px-2.5 py-2 text-right">
                        {formatINR(item.rate)}
                      </td>
                      <td className="border border-stone-200 px-2.5 py-2 text-right text-emerald-700">
                        {item.discount > 0 ? `-${formatINR(item.discount)}` : "-"}
                      </td>
                      <td className="border border-stone-200 px-3 py-2 text-right font-bold">
                        {formatINR(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary & Totals */}
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-3">
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                  <p className="text-[11px] font-bold uppercase text-stone-500">
                    Amount in Words
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-stone-800">
                    {numberToIndianWords(bill.grandTotal)}
                  </p>
                </div>

                {bill.warrantyNote && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-[11px] font-bold uppercase text-amber-800">
                      Warranty / Guarantee
                    </p>
                    <p className="mt-0.5 text-xs text-stone-800">
                      {bill.warrantyNote}
                    </p>
                  </div>
                )}

                {bill.payments.length > 0 && (
                  <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                    <p className="text-[11px] font-bold uppercase text-stone-500">
                      Payment History
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-stone-700">
                      {bill.payments.map((p) => (
                        <li key={p.id} className="flex justify-between">
                          <span>
                            {new Date(p.date).toLocaleDateString("en-IN")} ({p.mode})
                          </span>
                          <span className="font-bold text-emerald-700">
                            {formatINR(p.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {upiUri && (
                  <div className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50/70 p-3">
                    <QRCodeSVG value={upiUri} size={72} />
                    <div className="text-xs">
                      {bill.balanceDue > 0 ? (
                        <>
                          <p className="font-extrabold text-red-700">
                            Pending Bill: {formatINR(bill.balanceDue)}
                          </p>
                          <p className="font-semibold text-stone-800">
                            You can scan &amp; pay here via UPI
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-extrabold text-emerald-700">
                            SCAN &amp; PAY HERE (UPI)
                          </p>
                          <p className="text-stone-700">
                            PhonePe / GPay / Paytm Accepted
                          </p>
                        </>
                      )}
                      <p className="mt-0.5 text-[11px] text-stone-600">
                        UPI ID: {settings.upiId}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm">
                <div className="flex justify-between py-1 text-stone-700">
                  <span>Subtotal</span>
                  <span className="font-semibold">{formatINR(bill.subtotal)}</span>
                </div>
                {bill.discount > 0 && (
                  <div className="flex justify-between py-1 text-emerald-700">
                    <span>Extra Discount (-)</span>
                    <span>-{formatINR(bill.discount)}</span>
                  </div>
                )}
                {bill.gstAmount > 0 && (
                  <div className="flex justify-between py-1 text-stone-700">
                    <span>GST ({bill.gstPercent}%)</span>
                    <span>{formatINR(bill.gstAmount)}</span>
                  </div>
                )}
                {bill.transportCharge > 0 && (
                  <div className="flex justify-between py-1 text-stone-700">
                    <span>Transport / Delivery</span>
                    <span>{formatINR(bill.transportCharge)}</span>
                  </div>
                )}
                <div className="my-2 border-t border-stone-300" />
                <div className="flex justify-between text-base font-extrabold text-stone-900">
                  <span>Grand Total</span>
                  <span>{formatINR(bill.grandTotal)}</span>
                </div>
                <div className="mt-1.5 flex justify-between text-xs font-bold text-emerald-700">
                  <span>Paid Amount</span>
                  <span>{formatINR(bill.paidAmount)}</span>
                </div>
                <div
                  className={`mt-1 flex justify-between text-xs font-bold ${
                    bill.balanceDue > 0 ? "text-red-600" : "text-emerald-700"
                  }`}
                >
                  <span>Balance Due (Baaki)</span>
                  <span>{formatINR(bill.balanceDue)}</span>
                </div>
              </div>
            </div>

            {/* Terms & Stamp + Signature */}
            <div className="mt-6 flex flex-col justify-between gap-6 border-t border-stone-200 pt-4 sm:flex-row sm:items-end">
              <div className="max-w-md">
                <p className="text-[11px] font-bold uppercase text-stone-500">
                  Terms & Conditions
                </p>
                <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-stone-600">
                  {settings.terms}
                </p>
              </div>
              <div className="flex flex-col items-end">
                <img
                  src="/danish-stamp.png"
                  alt="Danish Furniture House Stamp"
                  className="mb-1 h-24 w-24 object-contain opacity-90"
                />
                <div className="border-t border-stone-400 pt-1 text-right text-xs font-bold text-stone-800">
                  For {settings.shopName}
                </div>
                <p className="text-[11px] text-stone-600">
                  Prop: {settings.proprietor}
                </p>
              </div>
            </div>

            {/* Social Media & Computer-Generated Bill Footer */}
            <div className="mt-5 border-t border-stone-200 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#25D366] text-[10px] font-bold text-white">
                    W
                  </span>
                  {settings.phone || "WhatsApp"}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#E1306C] text-[10px] font-bold text-white">
                    IG
                  </span>
                  @{settings.instagramId || "Danishfurniturehouse"}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#1877F2] text-[11px] font-bold text-white">
                    f
                  </span>
                  {settings.facebookId || "Danishfurniturehouse"}
                </span>
              </div>
              <p className="mt-2.5 text-center text-[11px] italic text-stone-500">
                This is a computer-generated bill. Any doubt, please contact us.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
