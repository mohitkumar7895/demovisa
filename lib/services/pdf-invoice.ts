import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function generateInvoicePdf(invoice: {
  invoiceNumber: string;
  issuedAt: string;
  billingName: string;
  billingEmail: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  items: Array<{ description: string; quantity: number; unitPrice: number; lineTotal: number }>;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  const navy = rgb(0.027, 0.078, 0.149);
  const gold = rgb(0.788, 0.659, 0.416);
  const charcoal = rgb(0.063, 0.094, 0.125);
  const muted = rgb(0.4, 0.45, 0.5);

  page.drawRectangle({ x: 0, y: 740, width: 595, height: 102, color: navy });
  page.drawText('BORDER GLOBAL IMMIGRATION', {
    x: 48,
    y: 798,
    size: 18,
    font: fontBold,
    color: gold,
  });
  page.drawText('OFFICIAL TAX INVOICE', {
    x: 48,
    y: 772,
    size: 11,
    font: fontRegular,
    color: rgb(1, 1, 1),
  });
  page.drawText(`Invoice #: ${invoice.invoiceNumber}`, {
    x: 380,
    y: 798,
    size: 11,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(`Issued: ${invoice.issuedAt}`, {
    x: 380,
    y: 778,
    size: 10,
    font: fontRegular,
    color: rgb(0.85, 0.88, 0.92),
  });

  page.drawText('Billed To:', { x: 48, y: 700, size: 10, font: fontBold, color: muted });
  page.drawText(invoice.billingName, { x: 48, y: 682, size: 12, font: fontBold, color: charcoal });
  page.drawText(invoice.billingEmail, { x: 48, y: 666, size: 10, font: fontRegular, color: muted });

  let y = 615;
  page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: rgb(0.97, 0.96, 0.94) });
  page.drawText('Description', { x: 56, y, size: 10, font: fontBold, color: charcoal });
  page.drawText('Qty', { x: 350, y, size: 10, font: fontBold, color: charcoal });
  page.drawText('Total', { x: 460, y, size: 10, font: fontBold, color: charcoal });

  y -= 28;
  for (const item of invoice.items) {
    page.drawText(item.description.slice(0, 52), { x: 56, y, size: 10, font: fontRegular, color: charcoal });
    page.drawText(String(item.quantity), { x: 355, y, size: 10, font: fontRegular, color: charcoal });
    page.drawText(`${invoice.currency} ${item.lineTotal.toFixed(2)}`, {
      x: 455,
      y,
      size: 10,
      font: fontRegular,
      color: charcoal,
    });
    y -= 22;
  }

  y -= 18;
  page.drawLine({ start: { x: 340, y }, end: { x: 547, y }, thickness: 1, color: rgb(0.85, 0.85, 0.85) });
  y -= 20;
  page.drawText('Subtotal:', { x: 350, y, size: 10, font: fontRegular, color: muted });
  page.drawText(`${invoice.currency} ${invoice.subtotal.toFixed(2)}`, { x: 455, y, size: 10, font: fontRegular, color: charcoal });
  y -= 18;
  page.drawText('Tax:', { x: 350, y, size: 10, font: fontRegular, color: muted });
  page.drawText(`${invoice.currency} ${invoice.taxAmount.toFixed(2)}`, { x: 455, y, size: 10, font: fontRegular, color: charcoal });
  y -= 18;
  if (invoice.discountAmount > 0) {
    page.drawText('Discount:', { x: 350, y, size: 10, font: fontRegular, color: muted });
    page.drawText(`-${invoice.currency} ${invoice.discountAmount.toFixed(2)}`, { x: 455, y, size: 10, font: fontRegular, color: charcoal });
    y -= 18;
  }
  page.drawText('Total Paid:', { x: 350, y, size: 12, font: fontBold, color: navy });
  page.drawText(`${invoice.currency} ${invoice.totalAmount.toFixed(2)}`, { x: 455, y, size: 12, font: fontBold, color: navy });

  page.drawText('Generated securely by Border Platform • https://provisioningtech.com/', {
    x: 48,
    y: 48,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });

  return doc.save();
}
