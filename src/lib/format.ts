// src/lib/format.ts
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount || 0);
}

export function buildUpiUri(upiId: string, shopName: string, amount: number, billNo: string) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: shopName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Bill ${billNo}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppReceipt(
  phone: string,
  shopName: string,
  billNo: string,
  lines: { name: string; qty: number; price: number }[],
  gst: number,
  total: number
) {
  const cleanPhone = phone.replace(/\D/g, '');
  const target = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
  const itemsText = lines.map((l) => `• ${l.name} x${l.qty} = ${formatINR(l.qty * l.price)}`).join('\n');
  const msg = encodeURIComponent(
    `*${shopName}*\nBill: ${billNo}\n\n${itemsText}\n\nGST: ${formatINR(gst)}\n*Total: ${formatINR(total)}*\nThank you! Visit again.`
  );
  return `https://wa.me/${target}?text=${msg}`;
}