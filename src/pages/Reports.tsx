import { useEffect, useState } from 'react';
import { BarChart3, Plus, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatINR } from '../lib/format';

export default function Reports({ shopId, role }: { shopId: string; role: 'admin' | 'employee' }) {
  const [salesExGst, setSalesExGst] = useState(0);
  const [cogs, setCogs] = useState(0);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [salariesPaid, setSalariesPaid] = useState(0);

  const [cat, setCat] = useState('rent');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');

  const loadReports = async () => {
    if (role !== 'admin') return;
    const [{ data: bills }, { data: billItems }, { data: exp }, { data: sal }] = await Promise.all([
      supabase.from('bills').select('subtotal, discount').eq('status', 'completed'),
      supabase.from('bill_items').select('qty, cost_price_snapshot'),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }).limit(20),
      supabase.from('salaries').select('net_payable').eq('status', 'paid'),
    ]);

    const netSales = (bills || []).reduce((s: number, b: any) => s + Number(b.subtotal) - Number(b.discount), 0);
    const totalCogs = (billItems || []).reduce((s: number, i: any) => s + Number(i.qty) * Number(i.cost_price_snapshot), 0);
    const totalSal = (sal || []).reduce((s: number, x: any) => s + Number(x.net_payable), 0);

    setSalesExGst(netSales);
    setCogs(totalCogs);
    setExpenses(exp || []);
    setSalariesPaid(totalSal);
  };

  useEffect(() => {
    loadReports();
  }, [role]);

  if (role !== 'admin') {
    return (
      <div className="p-10 max-w-md mx-auto text-center space-y-2">
        <Lock className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">Admin Access Only</h2>
        <p className="text-xs text-slate-500">Reports, profit, expenses, and salaries are protected by database security.</p>
      </div>
    );
  }

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const netProfit = salesExGst - cogs - totalExpenses - salariesPaid;

  const addExpense = async () => {
    if (!amount) return;
    const { error } = await supabase.from('expenses').insert({
      shop_id: shopId,
      category: cat,
      description: desc.trim() || null,
      amount: Number(amount),
    });
    if (error) return alert(error.message);
    setDesc('');
    setAmount('');
    loadReports();
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-brand-600" /> Profit & Expenses
        </h2>
        <p className="text-xs text-slate-500">Net Profit = Sales (ex-GST) − Cost of Items − Expenses − Salaries</p>
      </div>

      {/* Profit Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs text-slate-500">Sales (ex-GST)</div>
          <div className="text-lg font-extrabold text-slate-900 mt-1">{formatINR(salesExGst)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs text-slate-500">Item Cost (COGS)</div>
          <div className="text-lg font-extrabold text-slate-900 mt-1">{formatINR(cogs)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs text-slate-500">Expenses + Salaries</div>
          <div className="text-lg font-extrabold text-rose-600 mt-1">{formatINR(totalExpenses + salariesPaid)}</div>
        </div>
        <div className={`p-4 rounded-2xl border ${netProfit >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
          <div className="text-xs text-slate-600 font-semibold">Net Profit</div>
          <div className={`text-xl font-extrabold mt-1 ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {formatINR(netProfit)}
          </div>
        </div>
      </div>

      {/* Add Expense */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-sm">
        <h3 className="text-sm font-bold">Add Expense</h3>
        <div className="flex flex-wrap gap-2">
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="rent">Rent</option>
            <option value="electricity">Electricity</option>
            <option value="supplies">Supplies</option>
            <option value="advertising">Advertising</option>
            <option value="other">Other</option>
          </select>
          <input
            className="flex-1 min-w-[150px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
            placeholder="Note (e.g. Dec shop rent)"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <input
            type="number"
            className="w-28 px-3 py-2 rounded-xl border border-slate-200 text-sm"
            placeholder="₹ Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            onClick={addExpense}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      </div>

      {/* Recent Expenses */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-700">Recent Expenses</h3>
        {expenses.length === 0 ? (
          <p className="text-xs text-slate-400">No expenses logged yet.</p>
        ) : (
          expenses.map((e) => (
            <div key={e.id} className="bg-white p-3.5 rounded-xl border border-slate-200 flex justify-between items-center text-sm">
              <div>
                <span className="font-bold uppercase text-xs text-brand-600 mr-2">{e.category}</span>
                <span className="text-slate-700">{e.description || '—'}</span>
                <div className="text-[11px] text-slate-400">{e.expense_date}</div>
              </div>
              <div className="font-bold text-slate-900">{formatINR(e.amount)}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}