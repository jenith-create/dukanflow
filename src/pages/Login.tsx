import { useEffect, useState } from 'react';
import { Coffee, Lock, Mail, Loader2, KeyRound, Delete } from 'lucide-react';
import { supabase } from '../lib/supabase';

const DEFAULT_SHOP_ID = '00000000-0000-0000-0000-000000000001';

interface StaffOption {
  id: string;
  full_name: string;
  role: string;
}

export default function Login({ onPinSuccess }: { onPinSuccess?: (profile: any) => void }) {
  const [mode, setMode] = useState<'email' | 'pin'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // PIN states
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<StaffOption | null>(null);
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (mode !== 'pin') return;
    (async () => {
      const { data } = await supabase.rpc('get_shop_staff_names', {
        p_shop_id: DEFAULT_SHOP_ID,
      });
      setStaffList((data || []) as StaffOption[]);
    })();
  }, [mode]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (err) setError(err.message);
  };

  const handleDigit = async (digit: string) => {
    if (!selectedStaff || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(null);

    if (next.length === 4) {
      setLoading(true);
      const { data, error: err } = await supabase.rpc('verify_staff_pin', {
        p_profile_id: selectedStaff.id,
        p_pin: next,
      });
      setLoading(false);

      if (err || !data?.ok) {
        setError(err?.message || data?.error || 'Wrong PIN');
        setPin('');
        return;
      }

      onPinSuccess?.(data.profile);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center">
            <Coffee className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">DukanFlow Café</h1>
          <p className="text-xs text-slate-500">Sign in to access your shop</p>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => { setMode('email'); setError(null); }}
            className={`py-2 rounded-lg text-xs font-bold ${mode === 'email' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-600'}`}
          >
            Admin Email
          </button>
          <button
            type="button"
            onClick={() => { setMode('pin'); setError(null); setPin(''); }}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${mode === 'pin' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-600'}`}
          >
            <KeyRound className="w-3.5 h-3.5" /> Staff PIN
          </button>
        </div>

        {mode === 'email' ? (
          <form onSubmit={handleEmailLogin} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Email</label>
              <div className="relative mt-1">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Password</label>
              <div className="relative mt-1">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {staffList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No staff PINs set yet. Set one using SQL or the admin panel.
              </p>
            ) : !selectedStaff ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 text-center">Select your name</p>
                {staffList.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => { setSelectedStaff(s); setPin(''); setError(null); }}
                    className="w-full py-3 px-4 rounded-xl border border-slate-200 hover:border-brand-500 hover:bg-brand-50 text-sm font-bold text-slate-800 flex justify-between items-center"
                  >
                    <span>{s.full_name}</span>
                    <span className="text-[10px] uppercase text-slate-400">{s.role}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">{selectedStaff.full_name}</span>
                  <button
                    onClick={() => { setSelectedStaff(null); setPin(''); setError(null); }}
                    className="text-brand-600 font-semibold"
                  >
                    Switch
                  </button>
                </div>

                {/* 4 PIN Dots */}
                <div className="flex justify-center gap-3 py-1">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`w-4 h-4 rounded-full border-2 ${
                        i < pin.length ? 'bg-brand-600 border-brand-600' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>

                {error && (
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center">
                    {error}
                  </div>
                )}

                {/* Keypad */}
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      disabled={loading}
                      onClick={() => handleDigit(d)}
                      className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-lg font-bold text-slate-900"
                    >
                      {d}
                    </button>
                  ))}
                  <div />
                  <button
                    disabled={loading}
                    onClick={() => handleDigit('0')}
                    className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-lg font-bold text-slate-900"
                  >
                    0
                  </button>
                  <button
                    onClick={() => setPin((p) => p.slice(0, -1))}
                    className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}