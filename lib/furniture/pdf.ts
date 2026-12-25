import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { formatINR, numberToIndianWords } from "./store";
import type { Bill, ShopSettings } from "./types";

async function loadImageDataUrl(path: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(path);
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

export async function generateBillPdfDoc(
  bill: Bill,
  settings: ShopSettings
): Promise<{ doc: jsPDF; fileName: string }> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const payAmount = bill.balanceDue > 0 ? bill.balanceDue : bill.grandTotal;
  const upiUri = settings.upiId
    ? `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(
        settings.shopName
      )}&am=${payAmount}&cu=INR`
    : "";

  const [logoData, stampData, qrDataUrl] = await Promise.all([
    loadImageDataUrl("/danish-logo.jpg"),
    loadImageDataUrl("/danish-stamp.png"),
    upiUri
      ? QRCode.toDataURL(upiUri, { width: 220, margin: 1 }).catch(() => null)
      : Promise.resolve(null),
  ]);

  // Double-line luxury border around page
  doc.setDrawColor(40, 30, 22);
  doc.setLineWidth(0.9);
  doc.rect(6, 6, pageWidth - 12, pageHeight - 12);
  doc.setDrawColor(196, 152, 70);
  doc.setLineWidth(0.45);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Executive Showroom Header Band
  doc.setFillColor(20, 16, 12);
  doc.rect(8, 8, pageWidth - 16, 42, "F");
  doc.setFillColor(196, 152, 70);
  doc.rect(8, 49, pageWidth - 16, 1.2, "F");

  if (logoData) {
    doc.setDrawColor(212, 168, 83);
    doc.setLineWidth(0.6);
    doc.rect(11.5, 11.5, 34, 34);
    doc.addImage(logoData, "JPEG", 12, 12, 33, 33);
  }

  // Right-aligned RETAIL INVOICE pill in header
  doc.setFillColor(212, 168, 83);
  doc.roundedRect(pageWidth - 46, 12, 34, 7.5, 1.5, 1.5, "F");
  doc.setTextColor(20, 16, 12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("RETAIL INVOICE", pageWidth - 29, 17, { align: "center" });

  const textStartX = logoData ? 49 : 14;
  doc.setTextColor(240, 207, 133);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18.5);
  doc.text(settings.shopName.toUpperCase(), textStartX, 19);

  doc.setTextColor(212, 168, 83);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("FURNITURE & HOME APPLIANCES SHOWROOM", textStartX, 23.8);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.2);
  doc.text(`PROPRIETOR: ${settings.proprietor.toUpperCase()}`, textStartX, 29.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(232, 226, 216);
  const addrLines = doc.splitTextToSize(
    settings.address,
    pageWidth - textStartX - 14
  );
  doc.text(addrLines, textStartX, 34);

  const contactParts: string[] = [];
  if (settings.phone) contactParts.push(`Mob/WhatsApp: ${settings.phone}`);
  if (settings.altPhone) contactParts.push(settings.altPhone);
  if (settings.gstin) contactParts.push(`GSTIN: ${settings.gstin}`);
  if (contactParts.length > 0) {
    doc.setTextColor(240, 207, 133);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(contactParts.join("  |  "), textStartX, 45.5);
  }

  // Invoice & Customer Box
  doc.setTextColor(20, 20, 20);
  doc.setFillColor(250, 247, 241);
  doc.rect(11, 54, pageWidth - 22, 27, "F");
  doc.setDrawColor(210, 195, 168);
  doc.setLineWidth(0.35);
  doc.rect(11, 54, pageWidth - 22, 27);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  doc.setTextColor(120, 86, 30);
  doc.text("BILL TO (CUSTOMER DETAILS):", 14, 59.5);
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(bill.customerName || "Walk-in Customer", 14, 65);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text(`Mobile: ${bill.customerMobile || "-"}`, 14, 70.2);
  const custAddr = doc.splitTextToSize(
    `Address: ${bill.customerAddress || "-"}`,
    108
  );
  doc.text(custAddr.slice(0, 2), 14, 75.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`Bill No: ${bill.invoiceNumber}`, pageWidth - 14, 60, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text(
    `Date: ${new Date(bill.date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    pageWidth - 14,
    65.5,
    { align: "right" }
  );
  doc.text(
    `Payment: ${bill.paymentStatus} (${bill.paymentMode})`,
    pageWidth - 14,
    71,
    { align: "right" }
  );
  doc.text(
    `Delivery: ${bill.deliveryStatus === "PENDING" ? "Pending" : "Delivered"}`,
    pageWidth - 14,
    76.5,
    { align: "right" }
  );

  // Items Table
  const rows = bill.items.map((item, idx) => [
    String(idx + 1),
    item.name,
    item.details || "-",
    `${item.qty} ${item.unit}`,
    `Rs. ${item.rate.toLocaleString("en-IN")}`,
    item.discount ? `Rs. ${item.discount.toLocaleString("en-IN")}` : "-",
    `Rs. ${item.amount.toLocaleString("en-IN")}`,
  ]);

  autoTable(doc, {
    startY: 85,
    margin: { left: 11, right: 11 },
    head: [
      ["S.No", "Saman / Item", "Details / Model", "Qty", "Rate", "Disc.", "Amount"],
    ],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: [36, 30, 24],
      textColor: [240, 207, 133],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [25, 25, 25],
      cellPadding: 2.2,
    },
    alternateRowStyles: {
      fillColor: [251, 249, 245],
    },
    columnStyles: {
      0: { cellWidth: 11, halign: "center" },
      1: { cellWidth: 37, fontStyle: "bold" },
      2: { cellWidth: 42 },
      3: { cellWidth: 22, halign: "center" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 21, halign: "right" },
      6: { cellWidth: 30, halign: "right", fontStyle: "bold" },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 145;

  let y = Math.min(finalY + 6, 198);

  // Left: Amount in Words + Warranty
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Amount in Words:", 14, y);
  doc.setFont("helvetica", "normal");
  const wordsLines = doc.splitTextToSize(
    numberToIndianWords(bill.grandTotal),
    102
  );
  doc.text(wordsLines, 14, y + 4.5);

  let leftY = y + 12;
  if (bill.warrantyNote) {
    doc.setFont("helvetica", "bold");
    doc.text("Warranty / Guarantee:", 14, leftY);
    doc.setFont("helvetica", "normal");
    const wLines = doc.splitTextToSize(bill.warrantyNote, 102);
    doc.text(wLines.slice(0, 2), 14, leftY + 4.5);
    leftY += 13;
  }

  // UPI QR Code Box inside PDF
  if (qrDataUrl) {
    const qrBoxY = Math.max(leftY + 1, y + 16);
    doc.setFillColor(250, 247, 241);
    doc.setDrawColor(196, 152, 70);
    doc.setLineWidth(0.35);
    doc.roundedRect(14, qrBoxY, 102, 26, 1.5, 1.5, "FD");
    doc.addImage(qrDataUrl, "PNG", 16, qrBoxY + 2, 22, 22);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    if (bill.balanceDue > 0) {
      doc.setTextColor(185, 28, 28);
      doc.text(
        `Pending Bill: Rs. ${bill.balanceDue.toLocaleString("en-IN")}`,
        41,
        qrBoxY + 6.5
      );
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(7.8);
      doc.text("You can scan & pay here via UPI", 41, qrBoxY + 12);
    } else {
      doc.setTextColor(22, 128, 60);
      doc.text("SCAN & PAY HERE (UPI)", 41, qrBoxY + 6.5);
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(7.8);
      doc.text("PhonePe / GPay / Paytm Accepted", 41, qrBoxY + 12);
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(`UPI ID: ${settings.upiId}`, 41, qrBoxY + 17.5);
  }

  // Right: Totals Box
  const boxX = pageWidth - 82;
  const valX = pageWidth - 14;
  doc.setTextColor(25, 25, 25);
  doc.setFontSize(8.8);
  doc.setFont("helvetica", "normal");
  doc.text("Subtotal:", boxX, y);
  doc.text(`Rs. ${bill.subtotal.toLocaleString("en-IN")}`, valX, y, {
    align: "right",
  });
  y += 5;

  if (bill.discount > 0) {
    doc.text("Extra Discount (-):", boxX, y);
    doc.text(`-Rs. ${bill.discount.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5;
  }

  if (bill.gstAmount > 0) {
    doc.text(`GST (${bill.gstPercent}%):`, boxX, y);
    doc.text(`Rs. ${bill.gstAmount.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5;
  }

  if (bill.transportCharge > 0) {
    doc.text("Delivery / Transport:", boxX, y);
    doc.text(`Rs. ${bill.transportCharge.toLocaleString("en-IN")}`, valX, y, {
      align: "right",
    });
    y += 5;
  }

  doc.setDrawColor(196, 152, 70);
  doc.line(boxX, y - 1, valX, y - 1);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("GRAND TOTAL:", boxX, y + 4.5);
  doc.text(`Rs. ${bill.grandTotal.toLocaleString("en-IN")}`, valX, y + 4.5, {
    align: "right",
  });

  doc.setFontSize(9);
  doc.setTextColor(22, 128, 60);
  doc.text("Paid Amount:", boxX, y + 10.5);
  doc.text(`Rs. ${bill.paidAmount.toLocaleString("en-IN")}`, valX, y + 10.5, {
    align: "right",
  });

  doc.setTextColor(
    bill.balanceDue > 0 ? 185 : 22,
    bill.balanceDue > 0 ? 28 : 128,
    bill.balanceDue > 0 ? 28 : 60
  );
  doc.text("Balance Due (Baaki):", boxX, y + 16);
  doc.text(`Rs. ${bill.balanceDue.toLocaleString("en-IN")}`, valX, y + 16, {
    align: "right",
  });

  // Terms & Stamp + Signature
  doc.setTextColor(60, 60, 60);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Terms & Conditions:", 14, 244);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  const termsLines = doc.splitTextToSize(settings.terms, 108);
  doc.text(termsLines.slice(0, 4), 14, 248.5);

  if (stampData) {
    doc.addImage(stampData, "PNG", pageWidth - 52, 232, 32, 32);
  }

  doc.setDrawColor(120, 120, 120);
  doc.line(135, 265, pageWidth - 14, 265);
  doc.setTextColor(25, 25, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text(`For ${settings.shopName}`, pageWidth - 14, 269.5, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.text(`Prop: ${settings.proprietor}`, pageWidth - 14, 273.5, {
    align: "right",
  });

  // Social Media & Computer-based Bill Footer
  doc.setDrawColor(215, 200, 175);
  doc.line(11, 276.5, pageWidth - 11, 276.5);

  // WhatsApp badge
  doc.setFillColor(37, 211, 102);
  doc.roundedRect(13, 278.2, 4.2, 4.2, 1, 1, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text("W", 15.1, 281.2, { align: "center" });
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(settings.phone || "WhatsApp", 18.8, 281.3);

  // Instagram badge
  doc.setFillColor(225, 48, 108);
  doc.roundedRect(62, 278.2, 4.2, 4.2, 1, 1, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text("IG", 64.1, 281.2, { align: "center" });
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    `@${settings.instagramId || "Danishfurniturehouse"}`,
    67.8,
    281.3
  );

  // Facebook badge
  doc.setFillColor(24, 119, 242);
  doc.roundedRect(124, 278.2, 4.2, 4.2, 1, 1, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.text("f", 126.1, 281.3, { align: "center" });
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(settings.facebookId || "Danishfurniturehouse", 129.8, 281.3);

  // Computer-generated bill notice
  doc.setTextColor(95, 95, 95);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.3);
  doc.text(
    "This is a computer-generated bill. Any doubt, please contact us.",
    pageWidth / 2,
    286.8,
    { align: "center" }
  );

  const fileName = `${bill.invoiceNumber}_${(bill.customerName || "Bill").replace(
    /\s+/g,
    "_"
  )}.pdf`;

  return { doc, fileName };
}

export async function downloadBillPdf(
  bill: Bill,
  settings: ShopSettings
): Promise<void> {
  const { doc, fileName } = await generateBillPdfDoc(bill, settings);
  doc.save(fileName);
}

export function buildWhatsAppText(bill: Bill, settings: ShopSettings): string {
  const itemLines = bill.items
    .map(
      (it, idx) =>
        `${idx + 1}. *${it.name}*${it.details ? ` (${it.details})` : ""} — ${
          it.qty
        } ${it.unit} x ${formatINR(it.rate)}${
          it.discount > 0 ? ` (-${formatINR(it.discount)})` : ""
        } = *${formatINR(it.amount)}*`
    )
    .join("\n");

  return [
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
    bill.discount > 0 ? `Extra Discount: -${formatINR(bill.discount)}` : "",
    bill.gstAmount > 0
      ? `GST (${bill.gstPercent}%): ${formatINR(bill.gstAmount)}`
      : "",
    bill.transportCharge > 0
      ? `Transport: ${formatINR(bill.transportCharge)}`
      : "",
    `*GRAND TOTAL: ${formatINR(bill.grandTotal)}*`,
    `Paid: ${formatINR(bill.paidAmount)} (${bill.paymentMode})`,
    bill.balanceDue > 0
      ? `*Pending Balance (Baaki): ${formatINR(bill.balanceDue)}*`
      : "*Status: FULL PAID*",
    settings.upiId && bill.balanceDue > 0
      ? `Pay Pending Bill via UPI: *${settings.upiId}*`
      : "",
    bill.warrantyNote ? `\nWarranty: ${bill.warrantyNote}` : "",
    `\nInstagram: @${settings.instagramId || "Danishfurniturehouse"}`,
    `Facebook: ${settings.facebookId || "Danishfurniturehouse"}`,
    "\nThis is a computer-generated bill. Any doubt, please contact us.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildWhatsAppShareUrl(
  bill: Bill,
  settings: ShopSettings
): string {
  const cleanPhone = bill.customerMobile.replace(/\D/g, "");
  const phonePrefix = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const encoded = encodeURIComponent(buildWhatsAppText(bill, settings));
  return phonePrefix
    ? `https://wa.me/${phonePrefix}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export async function openCustomerWhatsAppWithPdf(
  bill: Bill,
  settings: ShopSettings
): Promise<void> {
  const { doc, fileName } = await generateBillPdfDoc(bill, settings);
  doc.save(fileName);
  const url = buildWhatsAppShareUrl(bill, settings);
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function shareBillPdfNative(
  bill: Bill,
  settings: ShopSettings
): Promise<"shared_native" | "downloaded_and_opened"> {
  const { doc, fileName } = await generateBillPdfDoc(bill, settings);
  const pdfBlob = doc.output("blob");
  const pdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });
  const text = buildWhatsAppText(bill, settings);

  // Copy bill text to clipboard as a backup in case WhatsApp strips caption on file share
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        title: `${settings.shopName} - ${bill.invoiceNumber}`,
        text,
        files: [pdfFile],
      });
      return "shared_native";
    } catch {
      return "shared_native";
    }
  }

  doc.save(fileName);
  window.open(buildWhatsAppShareUrl(bill, settings), "_blank", "noopener,noreferrer");
  return "downloaded_and_opened";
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
    Delivery: b.deliveryStatus ?? "DELIVERED",
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Bills");
  XLSX.writeFile(
    wb,
    `Danish_Furniture_House_Bills_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
