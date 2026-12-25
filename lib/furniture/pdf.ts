import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { formatINR, numberToIndianWords } from "./store";
import type { Bill, ShopSettings } from "./types";

async function loadLogoDataUrl(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/danish-logo.jpg");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadBillPdf(
  bill: Bill,
  settings: ShopSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const logoData = await loadLogoDataUrl();

  // Outer border
  doc.setDrawColor(180, 140, 70);
  doc.setLineWidth(0.6);
  doc.rect(8, 8, pageWidth - 16, 281);

  // Header background band
  doc.setFillColor(24, 20, 16);
  doc.rect(8, 8, pageWidth - 16, 38, "F");

  if (logoData) {
    doc.addImage(logoData, "JPEG", 12, 11, 32, 32);
  }

  const textStartX = logoData ? 48 : 14;
  doc.setTextColor(228, 184, 96);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(settings.shopName.toUpperCase(), textStartX, 19);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`PROPRIETOR: ${settings.proprietor.toUpperCase()}`, textStartX, 25);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(230, 224, 214);
  const addrLines = doc.splitTextToSize(settings.address, pageWidth - textStartX - 14);
  doc.text(addrLines, textStartX, 30);

  const contactParts: string[] = [];
  if (settings.phone) contactParts.push(`Mob: ${settings.phone}`);
  if (settings.altPhone) contactParts.push(settings.altPhone);
  if (settings.gstin) contactParts.push(`GSTIN: ${settings.gstin}`);
  if (contactParts.length > 0) {
    doc.text(contactParts.join("  |  "), textStartX, 41.5);
  }

  // Invoice Meta & Customer Box
  doc.setTextColor(20, 20, 20);
  doc.setFillColor(248, 245, 238);
  doc.rect(11, 50, pageWidth - 22, 26, "F");
  doc.setDrawColor(215, 205, 185);
  doc.setLineWidth(0.3);
  doc.rect(11, 50, pageWidth - 22, 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("BILL TO (CUSTOMER):", 14, 56);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Name: ${bill.customerName || "Walk-in Customer"}`, 14, 62);
  doc.text(`Mobile: ${bill.customerMobile || "-"}`, 14, 67.5);
  const custAddr = doc.splitTextToSize(
    `Address: ${bill.customerAddress || "-"}`,
    108
  );
  doc.text(custAddr.slice(0, 2), 14, 73);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("INVOICE / BILL", pageWidth - 14, 56, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Bill No: ${bill.invoiceNumber}`, pageWidth - 14, 62, {
    align: "right",
  });
  doc.text(
    `Date: ${new Date(bill.date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    pageWidth - 14,
    67.5,
    { align: "right" }
  );
  doc.text(
    `Status: ${bill.paymentStatus} (${bill.paymentMode})`,
    pageWidth - 14,
    73,
    { align: "right" }
  );

  // Items Table
  const rows = bill.items.map((item, idx) => [
    String(idx + 1),
    item.name,
    item.details || "-",
    `${item.qty} ${item.unit}`,
    `Rs. ${item.rate.toLocaleString("en-IN")}`,
    `Rs. ${item.amount.toLocaleString("en-IN")}`,
  ]);

  autoTable(doc, {
    startY: 80,
    margin: { left: 11, right: 11 },
    head: [["S.No", "Saman / Item", "Details / Model", "Qty", "Rate", "Amount"]],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: [36, 30, 24],
      textColor: [240, 207, 133],
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [25, 25, 25],
    },
    columnStyles: {
      0: { cellWidth: 13, halign: "center" },
      1: { cellWidth: 42, fontStyle: "bold" },
      2: { cellWidth: 48 },
      3: { cellWidth: 22, halign: "center" },
      4: { cellWidth: 29, halign: "right" },
      5: { cellWidth: 34, halign: "right", fontStyle: "bold" },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 140;

  // Totals & Words
  let y = Math.min(finalY + 8, 228);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Amount in Words:", 14, y);
  doc.setFont("helvetica", "normal");
  const wordsLines = doc.splitTextToSize(
    numberToIndianWords(bill.grandTotal),
    102
  );
  doc.text(wordsLines, 14, y + 5);

  if (bill.warrantyNote) {
    doc.setFont("helvetica", "bold");
    doc.text("Warranty / Guarantee:", 14, y + 16);
    doc.setFont("helvetica", "normal");
    const wLines = doc.splitTextToSize(bill.warrantyNote, 102);
    doc.text(wLines.slice(0, 2), 14, y + 21);
  }

  // Right summary box
  const boxX = pageWidth - 82;
  const valX = pageWidth - 14;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Subtotal:", boxX, y);
  doc.text(`Rs. ${bill.subtotal.toLocaleString("en-IN")}`, valX, y, {
    align: "right",
  });
  y += 5.5;

  if (bill.discount > 0) {
    doc.text("Discount (-):", boxX, y);
    doc.text(`Rs. ${bill.discount.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5.5;
  }

  if (bill.gstAmount > 0) {
    doc.text(`GST (${bill.gstPercent}%):`, boxX, y);
    doc.text(`Rs. ${bill.gstAmount.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5.5;
  }

  if (bill.transportCharge > 0) {
    doc.text("Delivery / Transport:", boxX, y);
    doc.text(`Rs. ${bill.transportCharge.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5.5;
  }

  doc.setDrawColor(180, 140, 70);
  doc.line(boxX, y - 1.5, valX, y - 1.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("GRAND TOTAL:", boxX, y + 4);
  doc.text(`Rs. ${bill.grandTotal.toLocaleString("en-IN")}`, valX, y + 4, {
    align: "right",
  });

  doc.setFontSize(9.5);
  doc.setTextColor(22, 128, 60);
  doc.text("Paid Amount:", boxX, y + 10.5);
  doc.text(`Rs. ${bill.paidAmount.toLocaleString("en-IN")}`, valX, y + 10.5, {
    align: "right",
  });

  doc.setTextColor(bill.balanceDue > 0 ? 185 : 22, bill.balanceDue > 0 ? 28 : 128, bill.balanceDue > 0 ? 28 : 60);
  doc.text("Balance Due (Baaki):", boxX, y + 16);
  doc.text(`Rs. ${bill.balanceDue.toLocaleString("en-IN")}`, valX, y + 16, {
    align: "right",
  });

  // Terms & Signatures at bottom
  doc.setTextColor(60, 60, 60);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Terms & Conditions:", 14, 256);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const termsLines = doc.splitTextToSize(settings.terms, 110);
  doc.text(termsLines.slice(0, 4), 14, 260.5);

  doc.setDrawColor(120, 120, 120);
  doc.line(135, 272, pageWidth - 14, 272);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`For ${settings.shopName}`, pageWidth - 14, 277, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.text(`Prop: ${settings.proprietor}`, pageWidth - 14, 281.5, {
    align: "right",
  });

  doc.save(`${bill.invoiceNumber}_${(bill.customerName || "Bill").replace(/\s+/g, "_")}.pdf`);
}

export function buildWhatsAppShareUrl(
  bill: Bill,
  settings: ShopSettings
): string {
  const itemLines = bill.items
    .map(
      (it, idx) =>
        `${idx + 1}. *${it.name}*${it.details ? ` (${it.details})` : ""} — ${it.qty} ${it.unit} x ${formatINR(it.rate)} = *${formatINR(it.amount)}*`
    )
    .join("\n");

  const lines = [
    `*${settings.shopName}*`,
    `Proprietor: *${settings.proprietor}*`,
    `${settings.address}`,
    settings.phone ? `Mob: ${settings.phone}` : "",
    "--------------------------------",
    `*Bill No:* ${bill.invoiceNumber}`,
    `*Date:* ${new Date(bill.date).toLocaleDateString("en-IN")}`,
    `*Customer:* ${bill.customerName || "Walk-in Customer"}`,
    bill.customerMobile ? `*Mobile:* ${bill.customerMobile}` : "",
    "--------------------------------",
    "*SAMAN LIST:*",
    itemLines,
    "--------------------------------",
    `Subtotal: ${formatINR(bill.subtotal)}`,
    bill.discount > 0 ? `Discount: -${formatINR(bill.discount)}` : "",
    bill.gstAmount > 0 ? `GST (${bill.gstPercent}%): ${formatINR(bill.gstAmount)}` : "",
    bill.transportCharge > 0 ? `Transport: ${formatINR(bill.transportCharge)}` : "",
    `*GRAND TOTAL: ${formatINR(bill.grandTotal)}*`,
    `Paid: ${formatINR(bill.paidAmount)} (${bill.paymentMode})`,
    bill.balanceDue > 0 ? `*Balance Due (Baaki): ${formatINR(bill.balanceDue)}*` : "*Status: FULL PAID*",
    bill.warrantyNote ? `\nWarranty: ${bill.warrantyNote}` : "",
    "\nDhanyawad! Fir padharein.",
  ]
    .filter(Boolean)
    .join("\n");

  const cleanPhone = bill.customerMobile.replace(/\D/g, "");
  const phonePrefix = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const encoded = encodeURIComponent(lines);
  return phonePrefix
    ? `https://wa.me/${phonePrefix}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function exportBillsToExcel(bills: Bill[]): void {
  const rows = bills.map((b) => ({
    "Bill No": b.invoiceNumber,
    Date: new Date(b.date).toLocaleDateString("en-IN"),
    "Customer Name": b.customerName,
    Mobile: b.customerMobile,
    Address: b.customerAddress,
    Items: b.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(", "),
    Subtotal: b.subtotal,
    Discount: b.discount,
    GST: b.gstAmount,
    Transport: b.transportCharge,
    "Grand Total": b.grandTotal,
    Paid: b.paidAmount,
    "Balance Due": b.balanceDue,
    Mode: b.paymentMode,
    Status: b.paymentStatus,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Bills");
  XLSX.writeFile(
    wb,
    `Danish_Furniture_House_Bills_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
