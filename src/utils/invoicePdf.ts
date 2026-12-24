import { Order } from '@formerbench/shared';

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a clean, valid single-page PDF Tax Invoice using standard PDF 1.4
 * Helvetica objects (zero external dependencies) and triggers a browser download.
 */
export function downloadOrderInvoicePdf(order: Order | any): void {
  const rawId = order?.id || 'INV-2026-001';
  const orderId = `#${String(rawId).slice(0, 8).toUpperCase()}`;
  const orderDate = order?.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  const customerName = order?.shippingAddress?.fullName || order?.user?.name || 'Valued Farmer';
  const customerPhone = order?.shippingAddress?.phone || order?.user?.phone || 'N/A';
  const addressText = order?.shippingAddress
    ? `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.postalCode}`
    : order?.user?.location || 'Delivery Address on File';

  const paymentMethodLabel =
    order?.paymentMethod === 'CASH_ON_DELIVERY'
      ? 'Legacy COD'
      : order?.paymentMethod === 'RAZORPAY_CARD'
        ? 'Card (Razorpay)'
        : order?.paymentMethod === 'RAZORPAY_UPI'
          ? 'UPI (Razorpay)'
          : order?.paymentMethod || 'Online (Razorpay)';

  const total = Number(order?.totalPrice) || 0;
  const taxableSubtotal = total / 1.05;
  const cgst = taxableSubtotal * 0.025;
  const sgst = taxableSubtotal * 0.025;

  const items =
    Array.isArray(order?.items) && order.items.length > 0
      ? order.items
      : [{ title: 'Certified Farm Bio-Inputs & Nutrients', quantity: 1, price: total }];

  const lines: Array<{ text: string; x: number; y: number; size: number; bold?: boolean }> = [];
  const push = (text: string, x: number, y: number, size = 10, bold = false) => {
    lines.push({ text: escapePdfText(text), x, y, size, bold });
  };

  push('AgriEra Agro Pvt Ltd', 45, 780, 18, true);
  push('GSTIN: 33AAACF4921L1Z9 | CIN: U01111TN2026PTC104928', 45, 762, 9);
  push('Authorized Agricultural Bio-Nutrient Distributor', 45, 749, 9);

  push(`TAX INVOICE ${orderId}`, 390, 780, 13, true);
  push(`Date: ${orderDate}`, 390, 764, 9);
  push(`Payment Status: ${order?.paymentStatus || 'PENDING'}`, 390, 750, 9, true);

  push('BILLED & SHIPPED TO:', 45, 710, 9, true);
  push(customerName, 45, 696, 11, true);
  push(`Phone: ${customerPhone}`, 45, 682, 9);
  push(addressText.slice(0, 72), 45, 668, 9);
  if (addressText.length > 72) {
    push(addressText.slice(72, 144), 45, 656, 9);
  }

  push('PAYMENT MODE:', 390, 710, 9, true);
  push(paymentMethodLabel, 390, 696, 10, true);

  let y = 620;
  push('Item Description', 45, y, 10, true);
  push('Qty', 330, y, 10, true);
  push('Unit Price (INR)', 385, y, 10, true);
  push('Amount (INR)', 485, y, 10, true);
  y -= 18;

  items.slice(0, 14).forEach((item: any) => {
    const qty = Number(item.quantity ?? item.qty) || 1;
    const price = Number(item.price) || 0;
    const amount = price * qty;
    const title = String(item.title || 'Agricultural Product').slice(0, 44);
    push(title, 45, y, 10);
    push(String(qty), 335, y, 10);
    push(price.toFixed(2), 395, y, 10);
    push(amount.toFixed(2), 490, y, 10, true);
    y -= 18;
  });

  y -= 14;
  push('Items Subtotal:', 360, y, 10);
  push(`INR ${total.toFixed(2)}`, 480, y, 10);
  y -= 15;
  push('Subtotal (Taxable):', 360, y, 10);
  push(`INR ${taxableSubtotal.toFixed(2)}`, 480, y, 10);
  y -= 15;
  push('CGST (2.5%):', 360, y, 10);
  push(`INR ${cgst.toFixed(2)}`, 480, y, 10);
  y -= 15;
  push('SGST (2.5%):', 360, y, 10);
  push(`INR ${sgst.toFixed(2)}`, 480, y, 10);
  y -= 15;
  push('Delivery:', 360, y, 10);
  push('FREE', 480, y, 10, true);
  y -= 22;
  push('Total Payable:', 360, y, 12, true);
  push(`INR ${total.toFixed(2)}`, 480, y, 12, true);

  push('Thank you for farming with AgriEra! Support: +91 93607 63060', 45, 70, 9);

  const streamOps = [
    '0.9 0.9 0.9 RG 45 735 m 550 735 l S',
    '0.1 0.35 0.18 RG 45 634 m 550 634 l S',
    '0.85 0.85 0.85 RG 45 612 m 550 612 l S',
    ...lines.map(
      (l) =>
        `BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf ${l.x} ${l.y} Td (${l.text}) Tj ET`
    ),
  ].join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamOps.length} >> stream\n${streamOps}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `AgriEra-Invoice-${String(rawId).slice(0, 8).toUpperCase()}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
