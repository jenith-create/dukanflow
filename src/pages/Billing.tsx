import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Search, ScanBarcode, Trash2, CheckCircle2, Share2, Printer } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatINR, buildUpiUri, buildWhatsAppReceipt } from '../lib/format';

interface Item {
  id: string;
  name: string;
  sell_price: number;
  gst_rate: number;
  qty?: number;
  barcode?: string;
}

interface CartLine {
  item: Item;
  qty: number;
}

export default function Billing({ shop, role }: { shop: any; role: 'admin' | 'employee' }) {
  const isAdmin = role?.toLowerCase() === 'admin';

  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [customerPhone, setCustomerPhone] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'card' | 'credit'>('upi');
  const [saving, setSaving] = useState(false);
  const [doneBill, setDoneBill] = useState<any>(null);

  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      setItemsLoading(true);
      const source = isAdmin ? 'items' : 'items_staff_view';
      const { data, error } = await supabase.from(source).select('*').order('name');

      if (!error && data && data.length > 0) {
        if (active) {
          setItems(data as Item[]);
          setItemsLoading(false);
        }
        return;
      }

      // Fallback for 4-digit PIN login (no active Supabase Auth session)
      const { data: pubData, error: rpcError } = await supabase.rpc('get_menu_items_public', {
        p_shop_id: shop.id,
      });

      if (rpcError) {
        console.error('Failed to load items via RPC:', rpcError.message);
      }

      if (active) {
        setItems((pubData || []) as Item[]);
        setItemsLoading(false);
      }
    };

    if (shop?.id) {
      loadItems();
    }

    return () => {
      active = false;
    };
  }, [isAdmin, shop?.id]);

  const addToCart = (item: Item) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const subtotal = cart.reduce((s, c) => s + c.item.sell_price * c.qty, 0);
  const gstTotal = shop.gst_enabled
    ? cart.reduce((s, c) => s + c.item.sell_price * c.qty * ((c.item.gst_rate || 0) / 100), 0)
    : 0;
  const grandTotal = Math.max(0, subtotal - discount + gstTotal);

  const handleCheckout = async () => {
    if (!isAdmin || !cart.length) return;
    setSaving(true);
    const clientUuid = crypto.randomUUID();
    const { data, error } = await supabase.rpc('create_bill_atomic', {
      p_client_uuid: clientUuid,
      p_payment_mode: payMode,
      p_discount: discount,
      p_customer_name: null,
      p_customer_phone: customerPhone || null,
      p_items: cart.map((c) => ({ item_id: c.item.id, qty: c.qty })),
    });
    setSaving(false);
    if (error) return alert(`Billing error: ${error.message}`);
    setDoneBill({
      ...data,
      lines: cart.map((c) => ({ name: c.item.name, qty: c.qty, price: c.item.sell_price })),
      gstTotal,
      grandTotal,
    });
    setCart([]);
    setDiscount(0);
  };

  const filtered = items.filter(
    (i) =>
      i.name.toLowerCase().includes(query.toLowerCase()) ||
      (i.barcode && i.barcode === query)
  );

  const availablePayModes: readonly ('upi' | 'cash' | 'card' | 'credit')[] = isAdmin
    ? ['upi', 'cash', 'card', 'credit']
    : ['upi', 'cash', 'card'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 bg-slate-50 min-h-screen">
      {/* Left: Search + Large Tiles */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3 top-3.5 text-slate-400" />
            <input
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500 outline-none"
              placeholder="Search café item or barcode..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            onClick={() => alert('Barcode scanner wired via html5-qrcode on HTTPS / mobile camera')}
            className="px-4 py-3 rounded-xl bg-white border border-slate-200 flex items-center gap-2 font-medium hover:border-brand-500"
          >
            <ScanBarcode className="w-5 h-5 text-brand-600" /> Scan
          </button>
        </div>

        {itemsLoading ? (
          <div className="text-sm text-slate-500 py-8 text-center">Loading menu items...</div>
        ) : filtered.length === 0 ? (
          <div className="text-sm text-slate-500 py-8 text-center bg-white rounded-2xl border border-slate-200">
            No menu items found.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => addToCart(item)}
                className="p-4 rounded-2xl bg-white border border-slate-200 text-left hover:border-brand-600 active:scale-95 transition shadow-sm"
              >
                <div className="font-semibold text-slate-900 truncate">{item.name}</div>
                <div className="text-brand-600 font-bold text-lg mt-1">
                  {formatINR(item.sell_price)}
                </div>
                {typeof item.qty === 'number' && (
                  <div className="text-xs text-slate-500 mt-1">Stock: {item.qty}</div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Cart & Payment */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between shadow-sm">
        <div>
          <h2 className="text-lg font-bold mb-3">Current Bill</h2>
          {cart.length === 0 ? (
            <p className="text-slate-400 text-sm py-8 text-center">
              Tap an item tile to start billing.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {cart.map((c) => (
                <div
                  key={c.item.id}
                  className="flex justify-between items-center py-2 border-b border-slate-100"
                >
                  <div>
                    <div className="font-medium text-sm">{c.item.name}</div>
                    <div className="text-xs text-slate-500">
                      {c.qty} × {formatINR(c.item.sell_price)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">
                      {formatINR(c.qty * c.item.sell_price)}
                    </span>
                    <button onClick={() => setCart(cart.filter((x) => x.item.id !== c.item.id))}>
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-3 mt-4">
          <div className="flex justify-between text-sm">
            <span>Subtotal</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          {shop.gst_enabled && (
            <div className="flex justify-between text-sm">
              <span>GST (Exclusive)</span>
              <span>{formatINR(gstTotal)}</span>
            </div>
          )}
          <div className="flex justify-between items-center text-sm">
            <span>Discount (₹)</span>
            <input
              type="number"
              className="w-24 border rounded-lg px-2 py-1 text-right"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-between text-xl font-extrabold text-brand-600">
            <span>Total</span>
            <span>{formatINR(grandTotal)}</span>
          </div>

          <div className={`grid gap-1.5 ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {availablePayModes.map((m) => (
              <button
                key={m}
                onClick={() => setPayMode(m)}
                className={`py-2 rounded-lg text-xs font-bold uppercase border ${
                  payMode === m ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {payMode === 'upi' && grandTotal > 0 && shop.upi_id && (
            <div className="flex flex-col items-center p-3 bg-brand-50 rounded-xl border border-brand-100">
              <QRCodeSVG value={buildUpiUri(shop.upi_id, shop.name, grandTotal, 'NEW')} size={130} />
              <p className="text-xs text-slate-600 mt-2">
                Scan &amp; pay {formatINR(grandTotal)}, then confirm below
              </p>
            </div>
          )}

          <input
            className="w-full px-3 py-2 border rounded-xl text-sm"
            placeholder="Customer WhatsApp (optional)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />

          <button
            disabled={!isAdmin || !cart.length || saving}
            onClick={handleCheckout}
            className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-bold flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />{' '}
            {!isAdmin
              ? 'Admin Only — Checkout Disabled'
              : saving
              ? 'Saving...'
              : `Confirm & Save ${formatINR(grandTotal)}`}
          </button>

          {doneBill && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-sm">
              <span className="font-semibold text-emerald-800">Saved {doneBill.bill_number}</span>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="p-1.5 bg-white rounded-lg border">
                  <Printer className="w-4 h-4" />
                </button>
                {customerPhone && (
                  <a
                    href={buildWhatsAppReceipt(
                      customerPhone,
                      shop.name,
                      doneBill.bill_number,
                      doneBill.lines,
                      doneBill.gstTotal,
                      doneBill.grandTotal
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 bg-emerald-600 text-white rounded-lg"
                  >
                    <Share2 className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}