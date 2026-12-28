import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import api from '../../services/api';

export default function ResourceCrudPage({ title, description, endpoint, addLabel, fields, columns }) {
  const [items, setItems] = useState([]);
  const [relations, setRelations] = useState({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const initialForm = Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? '']));
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get(endpoint);
      setItems(res.data);
      const relEntries = await Promise.all(
        fields.filter((f) => f.relationEndpoint).map(async (f) => {
          const r = await api.get(f.relationEndpoint);
          return [f.name, r.data];
        })
      );
      setRelations(Object.fromEntries(relEntries));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [endpoint]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(endpoint, form);
      setShowModal(false);
      setForm(initialForm);
      loadData();
    } catch (err) {
      alert('Save failed. Please check all fields.');
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this record?')) return;
    try {
      await api.delete(`${endpoint}${id}/`);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">{title}</h1>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
          <Plus className="w-4 h-4" /> {addLabel}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#E2E8F0]">
              <tr>
                {columns.map((c) => <th key={c.key} className="px-4 py-3 font-medium">{c.label}</th>)}
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-slate-400">Loading data...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-slate-400">No records yet. Click "{addLabel}" to add one.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    {columns.map((c) => (
                      <td key={c.key} className={`px-4 py-3 ${c.primary ? 'font-medium text-[#2563EB]' : ''}`}>
                        {c.prefix || ''}{item[c.key] ?? '-'}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleDelete(item.id)} className="text-red-500 hover:text-red-700 p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#0F172A]">{addLabel}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {fields.map((f) =>
                f.relationEndpoint ? (
                  <select key={f.name} required={f.required !== false} value={form[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm">
                    <option value="">Select {f.label}</option>
                    {(relations[f.name] || []).map((r) => (
                      <option key={r.id} value={r.id}>{r[f.optionLabel]}</option>
                    ))}
                  </select>
                ) : f.options ? (
                  <select key={f.name} value={form[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm">
                    {f.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                ) : (
                  <input key={f.name} type={f.type || 'text'} required={f.required !== false} placeholder={f.label} value={form[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg text-sm" />
                )
              )}
              <button type="submit" className="w-full bg-[#2563EB] hover:bg-blue-700 text-white py-2.5 rounded-lg text-sm font-medium">Save</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
