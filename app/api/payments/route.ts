import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { query, queryOne } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { generateInvoicePdf } from '@/lib/services/pdf-invoice';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const invoiceId = searchParams.get('invoiceId');
  const format = searchParams.get('format');

  if (invoiceId && format === 'pdf') {
    const inv = await queryOne<RowDataPacket>('SELECT * FROM invoices WHERE id = ? LIMIT 1', [
      Number(invoiceId),
    ]);
    if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });

    if (Number(inv.user_id) !== user.id && !hasPermission(user, 'payments.read')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const items = await query<RowDataPacket[]>(
      'SELECT * FROM invoice_items WHERE invoice_id = ?',
      [inv.id]
    );
    const pdfBytes = await generateInvoicePdf({
      invoiceNumber: String(inv.invoice_number),
      issuedAt: new Date(inv.issued_at).toISOString().slice(0, 10),
      billingName: String(inv.billing_name),
      billingEmail: String(inv.billing_email),
      currency: String(inv.currency),
      subtotal: Number(inv.subtotal),
      taxAmount: Number(inv.tax_amount),
      discountAmount: Number(inv.discount_amount),
      totalAmount: Number(inv.total_amount),
      items: items.map((i) => ({
        description: String(i.description),
        quantity: Number(i.quantity),
        unitPrice: Number(i.unit_price),
        lineTotal: Number(i.line_total),
      })),
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${inv.invoice_number}.pdf"`,
      },
    });
  }

  if (hasPermission(user, 'payments.read') && searchParams.get('scope') === 'admin') {
    const payments = await query<RowDataPacket[]>(
      `SELECT p.*, u.full_name AS user_name, u.email AS user_email, i.id AS invoice_id, i.invoice_number
       FROM payments p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN invoices i ON i.payment_id = p.id
       ORDER BY p.created_at DESC LIMIT 200`
    );
    return NextResponse.json({ items: payments });
  }

  const payments = await query<RowDataPacket[]>(
    `SELECT p.*, i.id AS invoice_id, i.invoice_number
     FROM payments p
     LEFT JOIN invoices i ON i.payment_id = p.id
     WHERE p.user_id = ?
     ORDER BY p.created_at DESC`,
    [user.id]
  );

  return NextResponse.json({ items: payments });
}
