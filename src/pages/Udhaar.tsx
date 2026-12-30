import { useEffect, useState } from 'react';
import { BookOpen, Plus, MessageCircle, IndianRupee } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatINR } from '../lib/format';

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  balance: number;
}

type PayMode = 'cash' | 'upi' | 'card';

export default function Udhaar({ shop }: { shop: any }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [payModes, setPayModes] = useState<Record<string, PayMode>>({});
  const [payingId, setPayingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const loadCustomers = async () => {
    if (!shop?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('shop_id', shop.id)
      .order('balance', { ascending: false });

    if (error) {
      console.error('Failed to load customers:', error.message);
    }
    setCustomers((data || []) as Customer[]);
    setLoading(false);
  };

  useEffect(() => {
    loadCustomers();
  }, [shop?.id]);

  const addCustomer = async () => {
    if (!name.trim()) return;
    setAdding(true);
    const { error } = await supabase.from('customers').insert({
      shop_id: shop.id,
      name: name.trim(),
      phone: phone.trim() || null,
      balance: Number(openingBalance) || 0,
    });
    setAdding(false);
    if (error) return alert(`Failed to add customer: ${error.message}`);
    setName('');
    setPhone('');
    setOpeningBalance('');
    loadCustomers();
  };

  const recordPayment = async (cust: Customer) => {
    const amt = Number(payAmounts[cust.id]);
    if (!amt || amt <= 0) {
      return alert('Please enter a valid payment amount greater than ₹0.');
    }

    const mode = payModes[cust.id] || 'cash';
    setPayingId(cust.id);

    const { error } = await supabase.rpc('record_udhaar_payment', {
      p_customer_id: cust.id,
      p_amount: amt,
      p_mode: mode,
      p_note: `Payment recorded via ${mode.toUpperCase()} in Udhaar ledger`,
    });

    setPayingId(null);

    if (error) {
      return alert(`Udhaar payment error: ${error.message}`);
    }

    setPayAmounts((p) => ({ ...p, [cust.id]: '' }));
    loadCustomers();
  };

  const whatsappReminder = (c: Customer) => {
    const clean = (c.phone || '').replace(/\D/g, '');
    const target = clean.startsWith('91') ? clean : `91${clean}`;
    const msg = encodeURIComponent(
      `Namaste ${c.name}, a gentle reminder that your pending balance at *${shop.name}* is *${formatINR(c.balance)}*. Thank you!`
    );
    return `https://wa.me/${target}?text=${msg}`;
  };

  const totalPending = customers.reduce((s, c) => s + Number(c.balance), 0);

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-brand-600" /> Udhaar (Customer Credit)
          </h2>
          <p className="text-xs text-slate-500">
            Track pending balances, record part payments &amp; send WhatsApp reminders
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
          Total Pending: {formatINR(totalPending)}
        </div>
      </div>

      {/* Add Customer */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-2 shadow-sm">
        <input
          className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-brand-500"
          placeholder="Customer name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="w-36 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-brand-500"
          placeholder="WhatsApp phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          type="number"
          className="w-28 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-brand-500"
          placeholder="₹ Balance"
          value={openingBalance}
          onChange={(e) => setOpeningBalance(e.target.value)}
        />
        <button
          onClick={addCustomer}
          disabled={adding || !name.trim()}
          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center gap-1"
        >
          <Plus className="w-4 h-4" /> {adding ? 'Adding...' : 'Add'}
        </button>
      </div>

      {/* Customer List */}
      <div className="space-y-2">
        {loading ? (
          <div className="p-8 bg-white border border-slate-200 rounded-2xl text-center text-slate-500 text-sm">
            Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="p-8 bg-white border border-dashed border-slate-300 rounded-2xl text-center text-slate-500 text-sm">
            No credit customers yet.
          </div>
        ) : (
          customers.map((c) => (
            <div
              key={c.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">{c.name}</div>
                <div className="text-xs text-slate-500">{c.phone || 'No phone saved'}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`font-extrabold text-base mr-2 ${
                    Number(c.balance) > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {formatINR(c.balance)}
                </span>

                {Number(c.balance) > 0 && (
                  <>
                    <select
                      value={payModes[c.id] || 'cash'}
                      onChange={(e) =>
                        setPayModes((p) => ({ ...p, [c.id]: e.target.value as PayMode }))
                      }
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white outline-none focus:border-brand-500"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                    </select>

                    <input
                      type="number"
                      className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-brand-500"
                      placeholder="₹ Received"
                      value={payAmounts[c.id] || ''}
                      onChange={(e) => setPayAmounts((p) => ({ ...p, [c.id]: e.target.value }))}
                    />

                    <button
                      onClick={() => recordPayment(c)}
                      disabled={payingId === c.id}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <IndianRupee className="w-3.5 h-3.5" />
                      {payingId === c.id ? 'Saving...' : 'Pay'}
                    </button>

                    {c.phone && (
                      <a
                        href={whatsappReminder(c)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Remind
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}