import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { showBrowserAlert } from '../lib/notify';

interface StockAlert {
  id: string;
  item_name: string;
  severity: 'low' | 'finished';
  status: 'open' | 'restocked';
  note: string | null;
  created_at: string;
}

export default function StockAlerts({ shopId, role }: { shopId: string; role: 'admin' | 'employee' }) {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [itemName, setItemName] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAlerts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('stock_alerts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40);
    setAlerts((data || []) as StockAlert[]);
    setLoading(false);
  };

  useEffect(() => {
    loadAlerts();
    const channel = supabase
      .channel('alerts-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'stock_alerts' },
        (payload) => {
          const alertRow = payload.new as StockAlert;
          setAlerts((prev) => [alertRow, ...prev]);
          if (role === 'admin') {
            showBrowserAlert(`Stock Alert: ${alertRow.severity.toUpperCase()}`, alertRow.item_name);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'stock_alerts' },
        (payload) => {
          const updated = payload.new as StockAlert;
          setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role]);

  const flagItem = async (severity: 'low' | 'finished') => {
    if (!itemName.trim()) return;
    const { error } = await supabase.from('stock_alerts').insert({
      shop_id: shopId,
      item_name: itemName.trim(),
      severity,
      note: `Flagged ${severity} by staff`,
    });
    if (error) return alert(`Failed to flag item: ${error.message}`);
    setItemName('');
  };

  const markRestocked = async (id: string) => {
    const { error } = await supabase
      .from('stock_alerts')
      .update({ status: 'restocked', resolved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) alert(`Only admin can mark restocked: ${error.message}`);
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-4">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 text-brand-600" /> Stock Alerts
        </h2>
        <p className="text-xs text-slate-500">Auto-triggered at minimum stock or manually flagged by staff</p>
      </div>

      {/* Quick Flag Form */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-2 items-center shadow-sm">
        <input
          className="flex-1 min-w-[180px] px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Item name (e.g. Milk, Coffee Beans)"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
        />
        <button
          onClick={() => flagItem('low')}
          className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1"
        >
          <Plus className="w-4 h-4" /> Mark Low
        </button>
        <button
          onClick={() => flagItem('finished')}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
        >
          <Plus className="w-4 h-4" /> Mark Finished
        </button>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm text-center py-6">Loading stock alerts...</p>
      ) : alerts.length === 0 ? (
        <div className="p-8 bg-white border border-dashed border-slate-300 rounded-2xl text-center text-slate-500 text-sm">
          All stocked up! No open alerts.
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`bg-white p-4 rounded-2xl border flex items-center justify-between ${
                a.status === 'restocked' ? 'border-slate-200 opacity-60' : 'border-amber-200'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{a.item_name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      a.severity === 'finished' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {a.severity}
                  </span>
                </div>
                {a.note && <p className="text-xs text-slate-500 mt-1">{a.note}</p>}
              </div>

              {a.status === 'restocked' ? (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Restocked
                </span>
              ) : role === 'admin' ? (
                <button
                  onClick={() => markRestocked(a.id)}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Mark Restocked
                </button>
              ) : (
                <span className="text-xs font-semibold text-amber-700">Waiting for admin</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}