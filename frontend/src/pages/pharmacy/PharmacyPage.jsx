import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, Pill, Download, PackagePlus, PackageMinus, AlertTriangle
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, StatCard, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { exportToCSV, extractErrorMessage, formatCurrency, formatDate } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const CATEGORIES = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'IV Fluid', 'Inhaler', 'Ointment', 'Drops', 'Other'];
const EMPTY_FORM = {
  name: '', category: 'Tablet', batch_number: '', stock_quantity: '100',
  reorder_level: '20', unit_price: '10', expiry_date: '', manufacturer: '', description: '',
};

export default function PharmacyPage() {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [stockTarget, setStockTarget] = useState(null);
  const [stockMode, setStockMode] = useState('add');
  const [stockDelta, setStockDelta] = useState('10');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (catFilter) params.set('category', catFilter);
      const res = await api.get(`/pharmacy/?${params.toString()}`);
      setMedicines(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load pharmacy inventory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, catFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/pharmacy/${editing.id}/`, form);
        toast.success('Medicine updated.');
      } else {
        await api.post('/pharmacy/', form);
        toast.success('Medicine added to pharmacy!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save medicine.'));
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!stockTarget) return;
    const qty = Math.abs(parseInt(stockDelta, 10) || 0);
    const delta = stockMode === 'add' ? qty : -qty;
    try {
      await api.post(`/pharmacy/${stockTarget.id}/adjust_stock/`, { delta });
      toast.success(stockMode === 'add' ? `Added ${qty} units to ${stockTarget.name}.` : `Dispensed ${qty} units of ${stockTarget.name}.`);
      setStockTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Stock adjustment failed.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/pharmacy/${deleteTarget.id}/`);
      toast.success('Medicine removed.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const lowCount = medicines.filter((m) => m.is_low_stock).length;
  const expiredCount = medicines.filter((m) => m.is_expired).length;
  const totalValue = medicines.reduce((acc, m) => acc + Number(m.unit_price) * Number(m.stock_quantity), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pharmacy Management"
        description="Medicine catalog, batch tracking, expiry monitoring, and quick dispense/restock"
        actions={
          <>
            <button
              onClick={() => {
                exportToCSV('medicore-pharmacy', medicines, [
                  { label: 'Medicine', key: 'name' }, { label: 'Category', key: 'category' },
                  { label: 'Batch', key: 'batch_number' }, { label: 'Stock', key: 'stock_quantity' },
                  { label: 'Unit Price', key: 'unit_price' }, { label: 'Expiry', key: 'expiry_date' },
                  { label: 'Manufacturer', key: 'manufacturer' }, { label: 'Status', key: 'stock_status' },
                ]);
                toast.info('Pharmacy stock exported to CSV.');
              }}
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Add Medicine
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="pharmacy" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={medicines.length} icon={Pill} color="blue" />
        <StatCard title="Stock Valuation" value={formatCurrency(totalValue)} icon={PackagePlus} color="emerald" />
        <StatCard title="Low Stock Alerts" value={lowCount} subtitle="At or below reorder level" icon={AlertTriangle} color="amber" />
        <StatCard title="Expired Batches" value={expiredCount} subtitle="Quarantine immediately" icon={AlertTriangle} color="rose" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search medicine, batch, manufacturer..." className={`${inputCls} pl-10`} />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Medicine</th>
                <th className="px-4 py-3 font-semibold">Batch / Mfg</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Unit Price</th>
                <th className="px-4 py-3 font-semibold">Expiry Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={6} cols={7} />
              ) : medicines.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={Pill} title="No medicines found" /></td></tr>
              ) : (
                medicines.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <p className="text-[11px] text-slate-400">{m.category}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-mono font-semibold text-slate-700">{m.batch_number}</p>
                      <p className="text-slate-400">{m.manufacturer || '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900">{m.stock_quantity}</span>
                      <span className="text-[11px] text-slate-400 ml-1">/ min {m.reorder_level}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{formatCurrency(m.unit_price)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(m.expiry_date)}</td>
                    <td className="px-4 py-3"><Badge label={m.stock_status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canEditRecord(user, 'pharmacy', m) && (
                        <>
                          <button
                            onClick={() => { setStockTarget(m); setStockMode('add'); setStockDelta('20'); }}
                            title="Restock"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          >
                            <PackagePlus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => { setStockTarget(m); setStockMode('dispense'); setStockDelta('5'); }}
                            title="Dispense"
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                          >
                            <PackageMinus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => { setEditing(m); setForm({ ...m }); setModalOpen(true); }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {canDeleteRecord(user, 'pharmacy', m) && (
                        <button onClick={() => setDeleteTarget(m)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add Medicine'} size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelCls}>Medicine Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Batch Number *</label><input required value={form.batch_number} onChange={(e) => setForm({ ...form, batch_number: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Stock Quantity *</label><input type="number" min={0} required value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Reorder Level</label><input type="number" min={0} value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Unit Price (₹) *</label><input type="number" step="0.01" min={0} required value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Expiry Date *</label><input type="date" required value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Manufacturer</label><input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} className={inputCls} placeholder="e.g. Cipla, Sun Pharma" /></div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Medicine' : 'Save Medicine'}</button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={!!stockTarget}
        onClose={() => setStockTarget(null)}
        title={stockMode === 'add' ? `Restock — ${stockTarget?.name}` : `Dispense — ${stockTarget?.name}`}
        subtitle={`Current stock: ${stockTarget?.stock_quantity} units`}
        size="sm"
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setStockMode('add')} className={`py-2 rounded-xl text-xs font-semibold border ${stockMode === 'add' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 text-slate-600'}`}>+ Restock</button>
            <button type="button" onClick={() => setStockMode('dispense')} className={`py-2 rounded-xl text-xs font-semibold border ${stockMode === 'dispense' ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-200 text-slate-600'}`}>- Dispense</button>
          </div>
          <div>
            <label className={labelCls}>Quantity Units</label>
            <input type="number" min={1} required value={stockDelta} onChange={(e) => setStockDelta(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setStockTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{stockMode === 'add' ? 'Add Stock' : 'Confirm Dispense'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete ${deleteTarget?.name} (Batch ${deleteTarget?.batch_number})?`} />
    </div>
  );
}
