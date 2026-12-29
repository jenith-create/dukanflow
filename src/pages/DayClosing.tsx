import { useEffect, useState } from 'react';
import { Wallet, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatINR } from '../lib/format';

export default function DayClosing({ shopId, profile }: { shopId: string; profile: any }) {
  const [expectedCash, setExpectedCash] = useState(0);
  const [countedCash, setCountedCash] = useState('');
  const [note, setNote] = useState('');
  const [closings, setClosings] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  const loadData = async () => {
    const [{ data: bills }, { data: hist }] = await Promise.all([
      supabase
        .from('bills')
        .select('grand_total')
        .eq('payment_mode', 'cash')
        .eq('status', 'completed')
        .gte('created_at', `${today}T00:00:00`),
      supabase.from('day_closings').select('*').order('created_at', { ascending: false }).limit(10),
    ]);
    const sum = (bills || []).reduce((s: number, b: any) => s + Number(b.grand_total), 0);
    setExpectedCash(sum);
    setClosings(hist || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const countedNum = Number(countedCash) || 0;
  const diff = countedNum - expectedCash;

  const handleSave = async () => {
    if (!countedCash) return;
    setSaving(true);
    const { error } = await supabase.from('day_closings').insert({
      shop_id: shopId,
      closed_by: profile.id,
      closing_date: today,
      expected_cash: expectedCash,
      counted_cash: countedNum,
      note: note.trim() || null,
    });
    setSaving(false);
    if (error) return alert(error.message);
    setCountedCash('');
    setNote('');
    loadData();
  };

  return (
    <div className="p-4 max-w-3xl mx-auto space-y-4">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Wallet className="w-6 h-6 text-brand-600" /> Day Closing
        </h2>
        <p className="text-xs text-slate-500">Count your cash drawer and check for shortage or extra · {today}</p>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
          <span className="text-sm font-medium text-slate-600">Expected Cash (Today's Cash Bills)</span>
          <span className="text-lg font-extrabold text-slate-900">{formatINR(expectedCash)}</span>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">Actual Cash Counted (₹)</label>
          <input
            type="number"
            className="w-full mt-1 px-4 py-3 rounded-xl border border-slate-200 text-lg font-bold outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="0"
            value={countedCash}
            onChange={(e) => setCountedCash(e.target.value)}
          />
        </div>

        {countedCash !== '' && (
          <div
            className={`p-3 rounded-xl border flex items-center justify-between text-sm font-bold ${
              diff === 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : diff > 0
                ? 'bg-sky-50 border-sky-200 text-sky-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {diff === 0 ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {diff === 0 ? 'Perfect Match!' : diff > 0 ? 'Extra Cash in Drawer' : 'Cash Shortage'}
            </span>
            <span>{formatINR(Math.abs(diff))}</span>
          </div>
        )}

        <input
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Optional note (e.g. paid ₹100 for ice)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <button
          disabled={!countedCash || saving}
          onClick={handleSave}
          className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-bold text-sm"
        >
          {saving ? 'Saving...' : 'Save Day Closing'}
        </button>
      </div>

      {closings.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700">Recent Closings</h3>
          {closings.map((c) => (
            <div key={c.id} className="bg-white p-3.5 rounded-xl border border-slate-200 flex justify-between items-center text-sm">
              <div>
                <div className="font-semibold">{c.closing_date}</div>
                {c.note && <div className="text-xs text-slate-500">{c.note}</div>}
              </div>
              <div className="text-right">
                <div className="font-bold">Counted: {formatINR(c.counted_cash)}</div>
                <div className={`text-xs font-semibold ${Number(c.difference) < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  Diff: {formatINR(c.difference)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}