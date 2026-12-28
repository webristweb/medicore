import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Search, Trash2, Edit3, Package, Download, PackagePlus, PackageMinus, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, StatCard, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { exportToCSV, extractErrorMessage, formatCurrency } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const CATEGORIES = ['Consumables', 'PPE & Safety', 'Equipment', 'Diagnostics', 'Housekeeping', 'Surgical'];
const EMPTY_FORM = {
  name: '', category: 'Consumables', quantity: '50', unit: 'Boxes',
  unit_cost: '100', supplier: '', location: 'Central Store', reorder_level: '15',
};

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (catFilter) params.set('category', catFilter);
      const res = await api.get(`/inventory/?${params.toString()}`);
      setItems(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load inventory.'));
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
        await api.patch(`/inventory/${editing.id}/`, form);
        toast.success('Inventory item updated.');
      } else {
        await api.post('/inventory/', form);
        toast.success('Inventory item added!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save item.'));
    }
  };

  const quickAdjust = async (item, delta) => {
    try {
      await api.post(`/inventory/${item.id}/adjust_stock/`, { delta });
      toast.success(`Updated stock for ${item.name}.`);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not adjust stock.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/inventory/${deleteTarget.id}/`);
      toast.success('Item deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const lowCount = items.filter((i) => i.is_low_stock).length;
  const totalValue = items.reduce((s, i) => s + Number(i.total_value || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hospital Inventory & Supplies"
        description="Track equipment, consumables, PPE, reorder thresholds, and central store valuation"
        actions={
          <>
            <button
              onClick={() => {
                exportToCSV('medicore-inventory', items, [
                  { label: 'Item', key: 'name' }, { label: 'Category', key: 'category' },
                  { label: 'Qty', key: 'quantity' }, { label: 'Unit', key: 'unit' },
                  { label: 'Unit Cost', key: 'unit_cost' }, { label: 'Total Value', key: 'total_value' },
                  { label: 'Supplier', key: 'supplier' }, { label: 'Location', key: 'location' },
                ]);
                toast.info('Inventory exported to CSV.');
              }}
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Add Item
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="inventory" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Stock SKUs" value={items.length} icon={Package} color="blue" />
        <StatCard title="Total Valuation" value={formatCurrency(totalValue)} icon={PackagePlus} color="emerald" />
        <StatCard title="Low Stock Items" value={lowCount} subtitle="Require purchase order" icon={AlertTriangle} color="amber" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search item, supplier, store location..." className={`${inputCls} pl-10`} />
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
                <th className="px-4 py-3 font-semibold">Item / Category</th>
                <th className="px-4 py-3 font-semibold">Quantity</th>
                <th className="px-4 py-3 font-semibold">Unit Cost / Value</th>
                <th className="px-4 py-3 font-semibold">Supplier / Location</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Adjust & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={6} />
              ) : items.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={Package} title="No inventory items found" /></td></tr>
              ) : (
                items.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{i.name}</p>
                      <p className="text-[11px] text-slate-400">{i.category}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900">{i.quantity} {i.unit}</span>
                      <p className="text-[11px] text-slate-400">Min: {i.reorder_level}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-bold text-slate-800">{formatCurrency(i.total_value)}</p>
                      <p className="text-slate-400">{formatCurrency(i.unit_cost)} / {i.unit}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-700">{i.supplier || '—'}</p>
                      <p className="text-slate-400">{i.location || 'Central Store'}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={i.is_low_stock ? 'Low Stock' : 'In Stock'} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canEditRecord(user, 'inventory', i) && (
                        <>
                          <button onClick={() => quickAdjust(i, 10)} title="Add 10" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"><PackagePlus className="w-4 h-4" /></button>
                          <button onClick={() => quickAdjust(i, -5)} title="Issue 5" className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><PackageMinus className="w-4 h-4" /></button>
                          <button onClick={() => { setEditing(i); setForm({ ...i }); setModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"><Edit3 className="w-4 h-4" /></button>
                        </>
                      )}
                      {canDeleteRecord(user, 'inventory', i) && (
                        <button onClick={() => setDeleteTarget(i)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add Inventory Item'} size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelCls}>Item Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Unit</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputCls} placeholder="Boxes / Packs / Units" /></div>
            <div><label className={labelCls}>Quantity *</label><input type="number" min={0} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Reorder Level</label><input type="number" min={0} value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Unit Cost (₹)</label><input type="number" step="0.01" min={0} value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Store Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Supplier Name</label><input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Item' : 'Save Item'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete ${deleteTarget?.name}?`} />
    </div>
  );
}
