import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Search, Trash2, Edit3, ScanLine, Printer } from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { extractErrorMessage, formatCurrency, formatDateTime } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const SCANS = ['X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'Mammography', 'ECG/Echo'];
const STATUSES = ['Scheduled', 'In Progress', 'Completed'];
const PRIORITIES = ['Routine', 'Urgent', 'STAT'];
const EMPTY_FORM = {
  patient: '', ordered_by: '', scan_type: 'X-Ray', body_part: '',
  priority: 'Routine', charge: '1200', report_notes: '', impression: '', status: 'Scheduled',
};

export default function RadiologyPage() {
  const [orders, setOrders] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scanFilter, setScanFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [reportTarget, setReportTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (scanFilter) params.set('scan_type', scanFilter);
      const [rRes, pRes, dRes] = await Promise.all([
        api.get(`/radiology/?${params.toString()}`),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setOrders(rRes.data);
      setPatients(pRes.data);
      setDoctors(dRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load radiology orders.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, scanFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = { ...form, ordered_by: form.ordered_by || null };
    try {
      if (editing) {
        await api.patch(`/radiology/${editing.id}/`, payload);
        toast.success('Radiology report updated.');
      } else {
        await api.post('/radiology/', payload);
        toast.success('Scan order scheduled!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save scan order.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/radiology/${deleteTarget.id}/`);
      toast.success('Scan order deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Radiology & Imaging"
        description="X-Ray, Ultrasound, CT, MRI scheduling, findings, and printable imaging reports"
        actions={
          <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> New Scan Order
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="radiology" />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['', ...SCANS].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setScanFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              scanFilter === s ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {s || 'All Modalities'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order ID, patient, scan, body part..." className={`${inputCls} pl-10`} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Modality & Part</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">Impression</th>
                <th className="px-4 py-3 font-semibold">Charge</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={8} />
              ) : orders.length === 0 ? (
                <tr><td colSpan={8}><EmptyState icon={ScanLine} title="No radiology scans found" /></td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-semibold text-blue-600">{o.order_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{o.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{o.doctor_name ? `Ref: Dr. ${o.doctor_name}` : 'Walk-in'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{o.scan_type}</p>
                      <p className="text-[11px] text-slate-500">{o.body_part}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={o.priority} /></td>
                    <td className="px-4 py-3 max-w-[200px] text-xs text-slate-600 truncate">{o.impression || o.report_notes || 'Pending report'}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(o.charge)}</td>
                    <td className="px-4 py-3"><Badge label={o.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setReportTarget(o)} title="Print Report" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"><Printer className="w-4 h-4" /></button>
                      {canEditRecord(user, 'radiology', o) && (
                        <button onClick={() => { setEditing(o); setForm({ ...o, ordered_by: o.ordered_by || '' }); setModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"><Edit3 className="w-4 h-4" /></button>
                      )}
                      {canDeleteRecord(user, 'radiology', o) && (
                        <button onClick={() => setDeleteTarget(o)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Imaging Order — ${editing.order_id}` : 'Schedule Scan Order'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Patient *</label>
              <select required value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} className={inputCls}>
                <option value="">Select Patient</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_id})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Referring Doctor</label>
              <select value={form.ordered_by} onChange={(e) => setForm({ ...form, ordered_by: e.target.value })} className={inputCls}>
                <option value="">Walk-in</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Scan Type</label>
              <select value={form.scan_type} onChange={(e) => setForm({ ...form, scan_type: e.target.value })} className={inputCls}>
                {SCANS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Body Part *</label><input required value={form.body_part} onChange={(e) => setForm({ ...form, body_part: e.target.value })} className={inputCls} placeholder="e.g. Chest PA, Right Knee" /></div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Charge (₹)</label><input type="number" min={0} value={form.charge} onChange={(e) => setForm({ ...form, charge: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>Findings / Report Notes</label><textarea rows={3} value={form.report_notes} onChange={(e) => setForm({ ...form, report_notes: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Impression / Conclusion</label><textarea rows={2} value={form.impression} onChange={(e) => setForm({ ...form, impression: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Save Report' : 'Schedule Scan'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!reportTarget}
        onClose={() => setReportTarget(null)}
        title="Radiology Report"
        size="md"
        footer={<><button onClick={() => setReportTarget(null)} className={btnSecondary}>Close</button><button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Report</button></>}
      >
        {reportTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div><h3 className="text-base font-extrabold text-slate-900">MediCore Imaging Center</h3><p className="text-slate-500">{reportTarget.order_id} • {reportTarget.scan_type}</p></div>
              <div className="text-right"><Badge label={reportTarget.status} /><p className="text-slate-400 mt-1">{formatDateTime(reportTarget.created_at)}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg">
              <div><strong>Patient:</strong> {reportTarget.patient_name}</div>
              <div><strong>Region:</strong> {reportTarget.body_part}</div>
              <div><strong>Ref. Doctor:</strong> {reportTarget.doctor_name ? `Dr. ${reportTarget.doctor_name}` : 'Walk-in'}</div>
              <div><strong>Priority:</strong> {reportTarget.priority}</div>
            </div>
            <div><strong className="uppercase text-slate-400">Findings</strong><p className="mt-1 text-slate-800 whitespace-pre-line">{reportTarget.report_notes || 'Pending reporting.'}</p></div>
            <div className="pt-2 border-t border-slate-100"><strong className="uppercase text-blue-700">Impression</strong><p className="mt-1 text-sm font-semibold text-slate-900">{reportTarget.impression || '—'}</p></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete radiology order ${deleteTarget?.order_id}?`} />
    </div>
  );
}
