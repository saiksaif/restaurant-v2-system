import { formatPakistanDateTime } from "./dateTime";

const PAPER_WIDTH = 48;
const USB_PRINTER_CLASS = 0x07;
const LOGO_THRESHOLD = 180;
const PRINT_DOTS_WIDTH = 576;

function money(value, symbol = "Rs") {
  if (value === null || value === undefined) return "-";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return `${symbol} ${(Number(value || 0) / 100).toFixed(2)}`;
}

function clean(value) {
  return String(value ?? "").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
}

function center(text) {
  const value = clean(text).slice(0, PAPER_WIDTH);
  const left = Math.max(0, Math.floor((PAPER_WIDTH - value.length) / 2));
  return `${" ".repeat(left)}${value}`;
}

function rule(char = "-") {
  return char.repeat(PAPER_WIDTH);
}

function leftRight(left, right) {
  const lhs = clean(left);
  const rhs = clean(right);
  const gap = Math.max(1, PAPER_WIDTH - lhs.length - rhs.length);
  if (lhs.length + rhs.length >= PAPER_WIDTH) return `${lhs.slice(0, PAPER_WIDTH - rhs.length - 1)} ${rhs}`;
  return `${lhs}${" ".repeat(gap)}${rhs}`;
}

function quantity(value) {
  const amount = Number(value || 0);
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function orderLabel(value) {
  return clean(value).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function serviceLabel(sale) {
  if (sale.table_name) return `Table ${sale.table_name}`;
  if (sale.order_label) return sale.order_label;
  return orderLabel(sale.order_type || "");
}

function wrapPlainText(value, width, prefix = "") {
  const text = clean(value);
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines = [];
  let current = prefix;

  for (const word of words) {
    const next = current.trim() ? `${current} ${word}` : `${prefix}${word}`;
    if (next.length > width && current.trim()) {
      lines.push(current);
      current = `${prefix}${word}`;
    } else {
      current = next;
    }
  }

  if (current.trim()) lines.push(current);
  return lines;
}

function tablePreviewLine(name, qty, total) {
  const itemName = clean(name).slice(0, 26).padEnd(26, " ");
  return `${itemName}${String(qty).padStart(5, " ")}${clean(total).padStart(17, " ")}`;
}

function itemLines(item, symbol) {
  const lines = [tablePreviewLine(item.product_name || "Item", quantity(item.quantity), money(item.line_total, symbol))];
  for (const part of item.breakdown || []) {
    lines.push(...wrapPlainText(`* ${quantity(part.totalQuantity || part.quantity)} x ${part.name}`, PAPER_WIDTH - 2, "  "));
  }
  if (Number(item.discount || 0) > 0) lines.push(leftRight("  Discount", `-${money(item.discount, symbol)}`));
  if (item.note) lines.push(...wrapPlainText(`Note: ${item.note}`, PAPER_WIDTH - 2, "  "));
  return lines;
}

function customerReceiptText(receiptData) {
  const restaurant = receiptData?.restaurant || {};
  const sale = receiptData?.sale || {};
  const items = receiptData?.items || [];
  const symbol = restaurant.currency_symbol || "Rs";
  const customerPhone = clean(sale.customer_phone || "");
  const customerAddress = clean(sale.customer_address || "");
  const isDelivery = sale.is_delivery === true || sale.order_type === "delivery";
  const discount = Number(sale.item_discount_total || 0) + Number(sale.bill_discount || 0);
  const showTax = sale.show_tax !== false;
  const lines = [
    center(restaurant.name || "Restaurant"),
    restaurant.address ? center(restaurant.address) : "",
    restaurant.phone ? center(`Tel: ${restaurant.phone}`) : "",
    restaurant.tax_number ? center(`Tax No: ${restaurant.tax_number}`) : "",
    rule("="),
    leftRight("Invoice", sale.invoice_no || ""),
    leftRight("Date", formatPakistanDateTime(sale.created_at)),
    leftRight("Cashier", sale.cashier || ""),
    leftRight("Customer", sale.customer_name || "Walk-in"),
    customerPhone ? leftRight("Phone", customerPhone) : "",
    ...(isDelivery && customerAddress ? wrapPlainText(`Address: ${customerAddress}`, PAPER_WIDTH) : []),
    leftRight("Order", orderLabel(sale.order_type || "")),
    serviceLabel(sale) ? leftRight("Service", serviceLabel(sale)) : "",
    rule(),
    tablePreviewLine("NAME", "QTY", "TOTAL"),
    rule(),
    ...items.flatMap((item) => itemLines(item, symbol)),
    ...wrapPlainText(sale.note ? `Bill Note: ${sale.note}` : "", PAPER_WIDTH),
    rule(),
    leftRight("Subtotal", money(sale.subtotal, symbol)),
    discount ? leftRight("Discount", `-${money(discount, symbol)}`) : "",
    sale.show_delivery_fee || isDelivery ? leftRight("Delivery Fee", money(sale.delivery_fee, symbol)) : (showTax ? leftRight("Tax", money(sale.tax_total, symbol)) : ""),
    rule("="),
    leftRight("Grand Total", money(sale.grand_total, symbol)),
    leftRight("Paid", money(sale.paid_amount, symbol)),
    Number(sale.balance_amount || 0) > 0 ? leftRight("Balance Due", money(sale.balance_amount, symbol)) : leftRight("Change", money(sale.change_amount, symbol)),
    rule(),
    center(restaurant.footer || "Thank you!"),
    center("Please visit again")
  ];
  return lines.filter(Boolean).join("\n");
}

function kitchenReceiptText(receiptData) {
  const restaurant = receiptData?.restaurant || {};
  const sale = receiptData?.sale || {};
  const items = receiptData?.items || [];
  const symbol = restaurant.currency_symbol || "Rs";
  const customerPhone = clean(sale.customer_phone || "");
  const customerAddress = clean(sale.customer_address || "");
  const isDelivery = sale.is_delivery === true || sale.order_type === "delivery";
  const lines = [
    center("KITCHEN COPY"),
    center(restaurant.name || "Restaurant"),
    rule("="),
    leftRight("Bill", sale.invoice_no || ""),
    leftRight("Date", formatPakistanDateTime(sale.created_at)),
    leftRight("Cashier", sale.cashier || ""),
    leftRight("Customer", sale.customer_name || "Walk-in"),
    customerPhone ? leftRight("Phone", customerPhone) : "",
    ...(isDelivery && customerAddress ? wrapPlainText(`Address: ${customerAddress}`, PAPER_WIDTH) : []),
    leftRight("Order", orderLabel(sale.order_type || "")),
    serviceLabel(sale) ? leftRight("Service", serviceLabel(sale)) : "",
    rule(),
    tablePreviewLine("NAME", "QTY", "TOTAL"),
    rule(),
    ...items.flatMap((item) => itemLines(item, symbol)),
    ...wrapPlainText(sale.note ? `Bill Note: ${sale.note}` : "", PAPER_WIDTH),
    rule("=")
  ];
  return lines.filter(Boolean).join("\n");
}

function receiptText(receiptData) {
  const mode = receiptData?.print?.mode || "single-reprint";
  if (mode === "checkout-combo") {
    return [
      customerReceiptText(receiptData),
      "",
      rule("="),
      center("CUT"),
      rule("="),
      "",
      kitchenReceiptText(receiptData)
    ].join("\n");
  }
  return customerReceiptText(receiptData);
}

function bytes(values) {
  return Uint8Array.from(values);
}

function concat(parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function cutBytes() {
  return bytes([0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00]);
}

function canvasRasterBytes(canvas, centerAlign = true) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const bytesPerRow = Math.ceil(canvas.width / 8);
  const raster = new Uint8Array(bytesPerRow * canvas.height);

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const index = (y * canvas.width + x) * 4;
      const alpha = pixels[index + 3] / 255;
      const gray = 255 - alpha * (255 - (pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114));
      if (gray < LOGO_THRESHOLD) raster[y * bytesPerRow + Math.floor(x / 8)] |= 0x80 >> (x % 8);
    }
  }

  return concat([
    bytes([0x1b, 0x61, centerAlign ? 0x01 : 0x00]),
    bytes([0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, canvas.height & 0xff, canvas.height >> 8]),
    raster,
    bytes([0x0a, 0x1b, 0x61, 0x00])
  ]);
}

function receiptCanvas(receiptData, section = "customer") {
  const restaurant = receiptData?.restaurant || {};
  const sale = receiptData?.sale || {};
  const items = receiptData?.items || [];
  const symbol = restaurant.currency_symbol || "Rs";
  const discount = Number(sale.item_discount_total || 0) + Number(sale.bill_discount || 0);
  const showTax = sale.show_tax !== false;
  const isKitchen = section === "kitchen";
  const customerPhone = clean(sale.customer_phone || "");
  const customerAddress = clean(sale.customer_address || "");
  const isDelivery = sale.is_delivery === true || sale.order_type === "delivery";
  const padding = 18;
  const width = PRINT_DOTS_WIDTH;
  const tableX = padding;
  const tableW = width - padding * 2;
  const qtyW = 52;
  const totalW = 172;
  const nameW = tableW - qtyW - totalW;
  const qtyX = tableX + nameW;
  const totalX = qtyX + qtyW;
  const rowPad = 8;
  const tableHeaderHeight = 40;
  const tableLineHeight = 34;
  const tableFont = "25px Arial, sans-serif";
  const monoFont = "23px monospace";
  const headerFont = "bold 20px Arial, sans-serif";
  // Keep receipt metadata in the same Arial family as the invoice number so
  // digits such as 0 have the same unambiguous glyph everywhere in the header.
  const infoLabelFont = "23px Arial, sans-serif";
  const infoValueFont = "27px Arial, sans-serif";
  const noteFont = "17px Arial, sans-serif";
  const breakdownFont = "17px Arial, sans-serif";
  const noteLineHeight = 21;
  const breakdownLineHeight = 21;
  const importantInfoLabelFont = "bold 22px Arial, sans-serif";
  const importantInfoValueFont = "bold 27px Arial, sans-serif";

  const measureCanvas = document.createElement("canvas");
  const measureContext = measureCanvas.getContext("2d");

  function wrapText(value, font, maxWidth) {
    const text = clean(value || " ");
    measureContext.font = font;
    if (!text.trim()) return [" "];
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";

    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (!current || measureContext.measureText(next).width <= maxWidth) {
        current = next;
        continue;
      }

      lines.push(current);
      current = "";
      for (const character of word) {
        const chunk = `${current}${character}`;
        if (current && measureContext.measureText(chunk).width > maxWidth) {
          lines.push(current);
          current = character;
        } else {
          current = chunk;
        }
      }
    }

    lines.push(current || " ");
    return lines;
  }

  const tableRows = items.map((item) => {
    const itemName = item.product_name || "Item";
    const nameLines = wrapText(itemName, tableFont, nameW - rowPad * 2);
    const breakdownLines = (item.breakdown || []).flatMap((part) =>
      wrapText(`* ${quantity(part.totalQuantity || part.quantity)} x ${part.name}`, breakdownFont, nameW - rowPad * 2)
    );
    const note = clean(item.note || "");
    const noteLines = note ? wrapText(`Note: ${note}`, noteFont, nameW - rowPad * 2) : [];
    return {
      qty: quantity(item.quantity),
      total: money(item.line_total, symbol),
      nameLines,
      breakdownLines,
      noteLines,
      height: Math.max(
        42,
        nameLines.length * tableLineHeight + breakdownLines.length * breakdownLineHeight + noteLines.length * noteLineHeight + rowPad * 2
      )
    };
  });

  const infoRows = [
    [isKitchen ? "Bill" : "Invoice", sale.invoice_no],
    ["Date", formatPakistanDateTime(sale.created_at)],
    ["Cashier", sale.cashier || ""],
    ["Customer", sale.customer_name || "Walk-in"],
    ...(customerPhone ? [["Phone", customerPhone]] : []),
    ...(isDelivery && customerAddress ? [["Address", customerAddress]] : []),
    ["Order", orderLabel(sale.order_type || "")],
    ...(serviceLabel(sale) ? [["Service", serviceLabel(sale)]] : [])
  ];
  const infoLabelW = 150;
  const infoValueW = tableW - infoLabelW - rowPad;
  const wrappedInfoRows = infoRows.map(([label, value]) => {
    const important = /^(Invoice|Bill)$/i.test(label);
    const font = important ? importantInfoValueFont : infoValueFont;
    const lines = wrapText(value || "-", font, infoValueW);
    return { label, lines, important, lineHeight: 38 };
  });

  const summaryRows = isKitchen ? [] : [
    ["Subtotal", money(sale.subtotal, symbol)],
    ...(discount ? [["Discount", `-${money(discount, symbol)}`]] : []),
    ...((sale.show_delivery_fee || isDelivery) ? [["Delivery Fee", money(sale.delivery_fee, symbol)]] : (showTax ? [["Tax", money(sale.tax_total, symbol)]] : [])),
    ["Grand Total", money(sale.grand_total, symbol)],
    ["Paid", money(sale.paid_amount, symbol)],
    [Number(sale.balance_amount || 0) > 0 ? "Balance Due" : "Change", Number(sale.balance_amount || 0) > 0 ? money(sale.balance_amount, symbol) : money(sale.change_amount, symbol)]
  ];
  const billNoteLines = sale.note ? wrapText(`Bill Note: ${sale.note}`, noteFont, tableW - rowPad * 2) : [];
  const infoHeight = wrappedInfoRows.reduce((sum, row) => sum + row.lines.length * row.lineHeight, 0);

  let height = 16 + (isKitchen ? 68 : 120) + infoHeight + 16 + tableHeaderHeight;
  height += tableRows.reduce((sum, row) => sum + row.height, 0);
  height += 18;
  if (billNoteLines.length) height += billNoteLines.length * noteLineHeight + 14;
  if (summaryRows.length) height += 12 + summaryRows.length * 30 + 18;
  if (!isKitchen) height += 58;
  height += 12;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#000";
  context.strokeStyle = "#000";
  context.lineWidth = 1;
  context.textBaseline = "top";

  function drawText(text, x, y, options = {}) {
    context.save();
    context.font = options.font || tableFont;
    context.textAlign = options.align || "left";
    context.direction = "ltr";
    context.fillText(clean(text), x, y);
    context.restore();
  }

  function drawCellText(text, x, y, cellW, options = {}) {
    const align = options.align || "left";
    const textX = align === "right" ? x + cellW - rowPad : align === "center" ? x + cellW / 2 : x + rowPad;
    drawText(text, textX, y, { ...options, align });
  }

  function drawTableHeader(y) {
    context.strokeRect(tableX, y, tableW, tableHeaderHeight);
    context.beginPath();
    context.moveTo(qtyX, y);
    context.lineTo(qtyX, y + tableHeaderHeight);
    context.moveTo(totalX, y);
    context.lineTo(totalX, y + tableHeaderHeight);
    context.stroke();
    drawCellText("NAME", tableX, y + 9, nameW, { font: headerFont });
    drawCellText("QTY", qtyX, y + 9, qtyW, { font: headerFont, align: "center" });
    drawCellText("TOTAL", totalX, y + 9, totalW, { font: headerFont, align: "right" });
  }

  function drawTableRow(row, y) {
    context.strokeRect(tableX, y, tableW, row.height);
    context.beginPath();
    context.moveTo(qtyX, y);
    context.lineTo(qtyX, y + row.height);
    context.moveTo(totalX, y);
    context.lineTo(totalX, y + row.height);
    context.stroke();

    let textY = y + rowPad;
    row.nameLines.forEach((line) => {
      drawCellText(line, tableX, textY, nameW, { font: tableFont });
      textY += tableLineHeight;
    });
    row.breakdownLines.forEach((line) => {
      drawCellText(line, tableX, textY, nameW, { font: breakdownFont });
      textY += breakdownLineHeight;
    });
    row.noteLines.forEach((line) => {
      drawCellText(line, tableX, textY, nameW, { font: noteFont });
      textY += noteLineHeight;
    });

    drawCellText(row.qty, qtyX, y + rowPad, qtyW, { font: "bold 23px monospace", align: "center" });
    drawCellText(row.total, totalX, y + rowPad, totalW, { font: monoFont, align: "right" });
  }

  function drawSummaryTable(y) {
    const rowH = 30;
    const labelW = 190;
    summaryRows.forEach(([label, value], index) => {
      const rowY = y + index * rowH;
      context.strokeRect(tableX, rowY, tableW, rowH);
      context.beginPath();
      context.moveTo(tableX + labelW, rowY);
      context.lineTo(tableX + labelW, rowY + rowH);
      context.stroke();
      const isTotal = label === "Grand Total" || label === "Balance Due";
      drawCellText(label, tableX, rowY + 6, labelW, { font: isTotal ? "bold 20px Arial, sans-serif" : tableFont });
      drawCellText(value, tableX + labelW, rowY + 6, tableW - labelW, { font: isTotal ? "bold 20px monospace" : monoFont, align: "right" });
    });
    return y + summaryRows.length * rowH;
  }

  let y = 12;
  if (isKitchen) {
    drawText("KITCHEN COPY", width / 2, y, { font: "bold 25px Arial, sans-serif", align: "center" });
    y += 36;
  }

  drawText(restaurant.name || "Restaurant", width / 2, y, { font: "bold 25px Arial, sans-serif", align: "center" });
  y += 34;
  if (!isKitchen && restaurant.address) {
    drawText(restaurant.address, width / 2, y, { font: infoValueFont, align: "center" });
    y += 32;
  }
  if (!isKitchen && restaurant.phone) {
    drawText(`Tel: ${restaurant.phone}`, width / 2, y, { font: infoValueFont, align: "center" });
    y += 32;
  }
  if (!isKitchen && restaurant.tax_number) {
    drawText(`Tax No: ${restaurant.tax_number}`, width / 2, y, { font: infoValueFont, align: "center" });
    y += 32;
  }

  y += 4;
  wrappedInfoRows.forEach(({ label, lines, important, lineHeight }) => {
    lines.forEach((line, index) => {
      if (index === 0) drawText(label, padding, y + (important ? 5 : 0), { font: important ? importantInfoLabelFont : infoLabelFont });
      drawText(line, width - padding, y, { font: important ? importantInfoValueFont : infoValueFont, align: "right" });
      y += lineHeight;
    });
  });

  y += 8;
  drawTableHeader(y);
  y += tableHeaderHeight;
  tableRows.forEach((row) => {
    drawTableRow(row, y);
    y += row.height;
  });
  y += 12;

  if (billNoteLines.length) {
    billNoteLines.forEach((line) => {
      drawText(line, padding + rowPad, y, { font: noteFont });
      y += noteLineHeight;
    });
    y += 14;
  }

  if (summaryRows.length) {
    y = drawSummaryTable(y);
    y += 18;
  }

  if (!isKitchen) {
    drawText(restaurant.footer || "Thank you!", width / 2, y, { font: "19px Arial, sans-serif", align: "center" });
    y += 25;
    drawText("Please visit again", width / 2, y, { font: "19px Arial, sans-serif", align: "center" });
  }

  return canvas;
}

async function canvasReceiptSectionBytes(receiptData, section) {
  return concat([
    canvasRasterBytes(receiptCanvas(receiptData, section), true),
    cutBytes()
  ]);
}

async function escposPayload(receiptData) {
  const mode = receiptData?.print?.mode || "single-reprint";
  if (mode === "checkout-combo") {
    return concat([
      bytes([0x1b, 0x40]),
      await canvasReceiptSectionBytes(receiptData, "customer"),
      await canvasReceiptSectionBytes(receiptData, "kitchen")
    ]);
  }
  return concat([
    bytes([0x1b, 0x40]),
    await canvasReceiptSectionBytes(receiptData, "customer")
  ]);
}

async function findPrinterDevice() {
  const existing = await navigator.usb.getDevices();
  const paired = existing.find((device) =>
    device.configurations?.some((configuration) =>
      configuration.interfaces?.some((usbInterface) =>
        usbInterface.alternates?.some((alternate) => alternate.interfaceClass === USB_PRINTER_CLASS)
      )
    )
  );
  return paired || navigator.usb.requestDevice({ filters: [{ classCode: USB_PRINTER_CLASS }] });
}

function printerAccessError(err) {
  const message = err?.message || "";
  if (/access denied|permission denied|claim/i.test(message)) {
    return new Error(
      "USB printer access was denied. On Windows, close other printer apps and replace this printer's USB driver with WinUSB using Zadig, then unplug/replug the printer and try again."
    );
  }
  return err;
}

function findOutEndpoint(device) {
  for (const usbInterface of device.configuration?.interfaces || []) {
    for (const alternate of usbInterface.alternates || []) {
      const endpoint = alternate.endpoints.find((candidate) => candidate.direction === "out");
      if (endpoint) return { interfaceNumber: usbInterface.interfaceNumber, endpointNumber: endpoint.endpointNumber };
    }
  }
  throw new Error("No writable USB printer endpoint was found.");
}

export async function printReceiptViaWebUsb(receiptData) {
  if (!("usb" in navigator)) {
    throw new Error("WebUSB printing is only available in supported browsers like Chrome or Edge over HTTPS or localhost.");
  }

  let device;
  try {
    device = await findPrinterDevice();
    await device.open();
    if (!device.configuration) await device.selectConfiguration(1);
    const endpoint = findOutEndpoint(device);
    const payload = await escposPayload(receiptData);
    await device.claimInterface(endpoint.interfaceNumber);
    await device.transferOut(endpoint.endpointNumber, payload);
    await device.releaseInterface(endpoint.interfaceNumber);
  } catch (err) {
    throw printerAccessError(err);
  } finally {
    if (device?.opened) await device.close();
  }
}

export { customerReceiptText, kitchenReceiptText, receiptText };
