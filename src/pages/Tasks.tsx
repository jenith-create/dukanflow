import { useEffect, useState } from 'react';
import { CheckSquare, Square, Plus, Clock, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface TaskTemplate {
  id: string;
  title: string;
  shift: string;
  requires_photo: boolean;
}

interface TaskLog {
  id: string;
  template_id: string;
  completed_by: string | null;
  completed_at: string;
}

export default function Tasks({ shopId, profile }: { shopId: string; profile: any }) {
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const today = new Date().toISOString().slice(0, 10);

  const loadData = async () => {
    setLoading(true);
    const [{ data: t }, { data: l }] = await Promise.all([
      supabase.from('task_templates').select('*').eq('is_active', true).order('created_at'),
      supabase.from('task_logs').select('*').eq('task_date', today),
    ]);
    setTemplates((t || []) as TaskTemplate[]);
    setLogs((l || []) as TaskLog[]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    const channel = supabase
      .channel('tasks-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_logs' }, () => loadData())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const toggleTask = async (tpl: TaskTemplate) => {
    const existing = logs.find((l) => l.template_id === tpl.id);
    if (existing) {
      if (profile.role !== 'admin') return; // Only admin can undo a ticked task
      await supabase.from('task_logs').delete().eq('id', existing.id);
      return;
    }
    const { error } = await supabase.from('task_logs').insert({
      shop_id: shopId,
      template_id: tpl.id,
      task_date: today,
      completed_by: profile.id,
    });
    if (error) alert(error.message);
  };

  const addTemplate = async () => {
    if (!newTitle.trim()) return;
    const { error } = await supabase.from('task_templates').insert({
      shop_id: shopId,
      title: newTitle.trim(),
      shift: 'any',
    });
    if (error) return alert(error.message);
    setNewTitle('');
    loadData();
  };

  const deleteTemplate = async (id: string) => {
    await supabase.from('task_templates').update({ is_active: false }).eq('id', id);
    loadData();
  };

  const doneCount = logs.length;

  return (
    <div className="p-4 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-brand-600" /> Daily Tasks
          </h2>
          <p className="text-xs text-slate-500">Resets automatically every day · {today}</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold">
          {doneCount} / {templates.length} Done
        </span>
      </div>

      {profile.role === 'admin' && (
        <div className="bg-white p-3 rounded-2xl border border-slate-200 flex gap-2 shadow-sm">
          <input
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Add a daily task (e.g. Clean grinder)..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addTemplate()}
          />
          <button
            onClick={addTemplate}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400 text-center py-6">Loading checklist...</p>
      ) : (
        <div className="space-y-2">
          {templates.map((tpl) => {
            const log = logs.find((l) => l.template_id === tpl.id);
            return (
              <div
                key={tpl.id}
                className={`bg-white p-4 rounded-2xl border flex items-center justify-between gap-3 transition ${
                  log ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200'
                }`}
              >
                <button
                  onClick={() => toggleTask(tpl)}
                  className="flex items-start gap-3 text-left flex-1"
                >
                  {log ? (
                    <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className={`font-semibold text-sm ${log ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                      {tpl.title}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <span className="uppercase">{tpl.shift} shift</span>
                      {log && (
                        <span className="flex items-center gap-1 text-emerald-700 font-medium">
                          <Clock className="w-3 h-3" />
                          Done at {new Date(log.completed_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {profile.role === 'admin' && (
                  <button
                    onClick={() => deleteTemplate(tpl.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                    title="Remove task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}