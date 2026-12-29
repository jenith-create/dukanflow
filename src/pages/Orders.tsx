import { useEffect, useState } from 'react';
import { Bell, Clock, ChefHat, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatINR } from '../lib/format';
import { requestNotificationPermission, showBrowserAlert } from '../lib/notify';

type OrderStatus = 'new' | 'preparing' | 'ready' | 'completed';

interface Order {
  id: string;
  order_number: string;
  source: 'walk_in' | 'swiggy' | 'zomato' | 'demo';
  status: OrderStatus;
  customer_name: string;
  items_summary: string;
  total_amount: number;
  is_demo: boolean;
  created_at: string;
}

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  new: 'preparing',
  preparing: 'ready',
  ready: 'completed',
  completed: null,
};

const SOURCE_BADGE: Record<string, string> = {
  swiggy: 'bg-orange-100 text-orange-700 border-orange-200',
  zomato: 'bg-rose-100 text-rose-700 border-rose-200',
  walk_in: 'bg-slate-100 text-slate-700 border-slate-200',
  demo: 'bg-purple-100 text-purple-700 border-purple-200',
};

const DEMO_SAMPLES = [
  { source: 'swiggy', items: '2x Cold Coffee, 1x Paneer Roll', amount: 460 },
  { source: 'zomato', items: '1x Cappuccino, 2x Choco Muffin', amount: 340 },
  { source: 'walk_in', items: '1x Masala Chai, 1x Veg Puff', amount: 95 },
] as const;

export default function Orders({ shopId }: { shopId: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [filter, setFilter] = useState<'active' | 'completed'>('active');

  // Tick timer every 15 seconds
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const loadOrders = async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setError(null);
    setOrders((data || []) as Order[]);
  };

  useEffect(() => {
    loadOrders();
    requestNotificationPermission();

    const channel = supabase
      .channel('orders-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          const newOrder = payload.new as Order;
          setOrders((prev) => [newOrder, ...prev]);
          showBrowserAlert(
            `New ${newOrder.source.toUpperCase()} Order!`,
            `${newOrder.order_number} · ${newOrder.items_summary}`
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const advanceStatus = async (order: Order) => {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    const { error: err } = await supabase
      .from('orders')
      .update({ status: next, updated_at: new Date().toISOString() })
      .eq('id', order.id);
    if (err) alert(`Could not update order: ${err.message}`);
  };

  const addDemoOrder = async () => {
    const sample = DEMO_SAMPLES[Math.floor(Math.random() * DEMO_SAMPLES.length)];
    const orderNo = `DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
    const { error: err } = await supabase.from('orders').insert({
      shop_id: shopId,
      order_number: orderNo,
      source: sample.source,
      status: 'new',
      customer_name: 'Demo Customer',
      items_summary: sample.items,
      total_amount: sample.amount,
      is_demo: true,
    });
    if (err) alert(`Demo order failed: ${err.message}`);
  };

  const elapsedMins = (iso: string) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));

  const visible = orders.filter((o) =>
    filter === 'active' ? o.status !== 'completed' : o.status === 'completed'
  );

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ChefHat className="w-6 h-6 text-brand-600" /> Orders Queue
          </h2>
          <p className="text-xs text-slate-500">Live Swiggy, Zomato & Walk-in orders with sound alerts</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => requestNotificationPermission()}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:border-brand-500"
          >
            <Bell className="w-4 h-4 text-brand-600" /> Enable Alerts
          </button>
          <button
            onClick={addDemoOrder}
            className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" /> Demo Order
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {(['active', 'completed'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase border ${
              filter === t ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
          Error loading orders: {error}
        </div>
      )}

      {loading ? (
        <p className="text-slate-400 text-sm py-8 text-center">Loading live orders...</p>
      ) : visible.length === 0 ? (
        <div className="p-10 bg-white border border-dashed border-slate-300 rounded-2xl text-center space-y-2">
          <p className="text-slate-500 font-medium">No {filter} orders right now.</p>
          <p className="text-xs text-slate-400">Tap "Demo Order" above to test live alerts & timer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((order) => {
            const mins = elapsedMins(order.created_at);
            const next = NEXT_STATUS[order.status];
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base">{order.order_number}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${SOURCE_BADGE[order.source]}`}>
                        {order.source}
                      </span>
                      {order.is_demo && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 mt-2 font-medium">{order.items_summary}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-brand-600">{formatINR(order.total_amount)}</div>
                    <div className={`text-xs flex items-center justify-end gap-1 mt-1 ${mins >= 10 ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                      <Clock className="w-3.5 h-3.5" /> {mins}m ago
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs font-bold uppercase text-slate-500">Status: {order.status}</span>
                  {next ? (
                    <button
                      onClick={() => advanceStatus(order)}
                      className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      Move to {next} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Completed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}