import { useEffect, useState } from 'react';
import { Coffee, Receipt, ChefHat, AlertTriangle, CheckSquare, MessageSquare, Wallet, BarChart3, LogOut, ShieldCheck, BookOpen } from 'lucide-react';
import DayClosing from './pages/DayClosing';
import Reports from './pages/Reports';
import { supabase } from './lib/supabase';
import Login from './pages/Login';
import Billing from './pages/Billing';
import Orders from './pages/Orders';
import StockAlerts from './pages/StockAlerts';
import Udhaar from './pages/Udhaar';
import { LABELS, type Lang } from './lib/i18n';
import Tasks from './pages/Tasks';
import TeamChat from './pages/TeamChat';

type Tab = 'billing' | 'orders' | 'alerts' | 'tasks' | 'chat' | 'udhaar' | 'closing' | 'reports';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [shop, setShop] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('billing');
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      setShop(null);
      return;
    }
    (async () => {
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('auth_user_id', session.user.id)
        .single();
      if (prof) {
        setProfile(prof);
        const { data: s } = await supabase
          .from('shops')
          .select('*')
          .eq('id', prof.shop_id)
          .single();
        setShop(s);
      }
    })();
  }, [session]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Loading DukanFlow...
      </div>
    );
  }

  if (!session && !profile) {
  return (
    <Login
      onPinSuccess={async (pinProfile) => {
        setProfile(pinProfile);
        const { data: s } = await supabase
          .from('shops')
          .select('*')
          .eq('id', pinProfile.shop_id)
          .single();
        setShop(s);
      }}
    />
  );
}

  if (!profile || !shop) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-4 text-center">
        <p className="text-sm text-slate-700 font-medium">
          Your login worked, but no shop profile is linked yet.
        </p>
        <p className="text-xs text-slate-500">
          Run the Step 1 SQL snippet with your User UID in Supabase.
        </p>
        <button
          onClick={() => supabase.auth.signOut()}
          className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
        >
          Sign Out
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-6">
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight">{shop.name}</h1>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
              {profile.full_name} · <span className="uppercase">{profile.role}</span>
            </p>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-1">
          {[
              { id: 'billing', label: LABELS[lang].billing, icon: Receipt },
              { id: 'orders', label: LABELS[lang].orders, icon: ChefHat },
              { id: 'alerts', label: LABELS[lang].alerts, icon: AlertTriangle },
              { id: 'tasks', label: LABELS[lang].tasks, icon: CheckSquare },
              { id: 'chat', label: LABELS[lang].chat, icon: MessageSquare },
              { id: 'closing', label: LABELS[lang].closing, icon: Wallet },
              { id: 'reports', label: LABELS[lang].reports, icon: BarChart3 },
              { id: 'udhaar', label: LABELS[lang].udhaar, icon: BookOpen },
            ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as Tab)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                tab === id ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white outline-none focus:border-brand-500"
          >
            <option value="en">EN</option>
            <option value="hi">हिन्दी</option>
            <option value="kn">ಕನ್ನಡ</option>
          </select>

          <button
            onClick={() => supabase.auth.signOut()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:border-rose-400 hover:text-rose-600"
          >
            <LogOut className="w-4 h-4" /> {LABELS[lang].logout}
          </button>
        </div>
      </header>

      <main>
        {tab === 'billing' && <Billing shop={shop} role={profile.role} />}
        {tab === 'orders' && <Orders shopId={shop.id} />}
        {tab === 'alerts' && <StockAlerts shopId={shop.id} role={profile.role} />}
        {tab === 'tasks' && <Tasks shopId={shop.id} profile={profile} />}
        {tab === 'chat' && <TeamChat shopId={shop.id} profile={profile} />}
        {tab === 'closing' && <DayClosing shopId={shop.id} profile={profile} />}
        {tab === 'reports' && <Reports shopId={shop.id} role={profile.role} />}
        {tab === 'udhaar' && <Udhaar shop={shop}/>}
        </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around py-2 px-1 z-20 overflow-x-auto">
        {[
  { id: 'billing', label: LABELS[lang].billing, icon: Receipt },
  { id: 'orders', label: LABELS[lang].orders, icon: ChefHat },
  { id: 'alerts', label: LABELS[lang].alerts, icon: AlertTriangle },
  { id: 'tasks', label: LABELS[lang].tasks, icon: CheckSquare },
  { id: 'chat', label: LABELS[lang].chat, icon: MessageSquare },
  { id: 'closing', label: LABELS[lang].closing, icon: Wallet },
  { id: 'reports', label: LABELS[lang].reports, icon: BarChart3 },
  { id: 'udhaar', label: LABELS[lang].udhaar, icon: BookOpen },
].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as Tab)}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold px-2 shrink-0 ${
              tab === id ? 'text-brand-600' : 'text-slate-500'
            }`}
          >
            <Icon className="w-5 h-5" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}