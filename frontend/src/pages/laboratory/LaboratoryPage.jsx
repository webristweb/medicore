import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Search, Trash2, Edit3, FlaskConical, Printer } from 'lucide-react';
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

const STATUSES = ['Pending', 'Sample Collected', 'Processing', 'Completed'];
const PRIORITIES = ['Routine', 'Urgent', 'STAT'];
const TEST_PRESETS = [
  { name: 'Complete Blood Count (CBC)', charge: 450, sample: 'Blood', ref: 'Hb 13-17 g/dL, WBC 4k-11k' },
  { name: 'HbA1c (Glycated Hemoglobin)', charge: 650, sample: 'Blood', ref: '4.0% - 5.6%' },
  { name: 'Lipid Profile', charge: 700, sample: 'Serum', ref: 'LDL < 100 mg/dL' },
  { name: 'Liver Function Test (LFT)', charge: 800, sample: 'Serum', ref: 'SGOT 5-40 U/L' },
  { name: 'Renal Function Test (RFT)', charge: 850, sample: 'Serum', ref: 'Creatinine 0.7-1.3 mg/dL' },
  { name: 'Thyroid Panel (TSH/T3/T4)', charge: 950, sample: 'Serum', ref: 'TSH 0.4-4.0 mIU/L' },
  { name: 'Troponin-I (Quantitative)', charge: 1200, sample: 'Serum', ref: '< 0.04 ng/mL' },
];

const EMPTY_FORM = {
  patient: '', ordered_by: '', test_name: '', sample_type: 'Blood',
  priority: 'Routine', charge: '500', result: '', reference_range: '', status: 'Pending',
};

export default function LaboratoryPage() {
  const [orders, setOrders] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
      if (statusFilter) params.set('status', statusFilter);
      const [lRes, pRes, dRes] = await Promise.all([
        api.get(`/laboratory/?${params.toString()}`),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setOrders(lRes.data);
      setPatients(pRes.data);
      setDoctors(dRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load lab orders.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = { ...form, ordered_by: form.ordered_by || null };
    try {
      if (editing) {
        await api.patch(`/laboratory/${editing.id}/`, payload);
        toast.success('Lab order updated.');
      } else {
        await api.post('/laboratory/', payload);
        toast.success('Lab order created!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save lab order.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/laboratory/${deleteTarget.id}/`);
      toast.success('Lab order removed.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pathology & Laboratory"
        description="Diagnostic lab test orders, priority tracking, result entry, and printable reports"
        badge={`${orders.filter((o) => o.status !== 'Completed').length} pending`}
        actions={
          <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> New Lab Order
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="laboratory" />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['', ...STATUSES].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              statusFilter === s ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {s || 'All Orders'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order ID, patient, test name..." className={`${inputCls} pl-10`} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Test / Sample</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">Result</th>
                <th className="px-4 py-3 font-semibold">Charge</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={8} />
              ) : orders.length === 0 ? (
                <tr><td colSpan={8}><EmptyState icon={FlaskConical} title="No lab orders found" /></td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-semibold text-blue-600">{o.order_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{o.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{o.doctor_name ? `Ref: Dr. ${o.doctor_name}` : 'Self / Walk-in'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{o.test_name}</p>
                      <p className="text-[11px] text-slate-400">{o.sample_type}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={o.priority} /></td>
                    <td className="px-4 py-3 max-w-[200px] text-xs text-slate-600 truncate">{o.result || 'Pending entry'}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(o.charge)}</td>
                    <td className="px-4 py-3"><Badge label={o.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setReportTarget(o)} title="Print Report" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"><Printer className="w-4 h-4" /></button>
                      {canEditRecord(user, 'laboratory', o) && (
                        <button onClick={() => { setEditing(o); setForm({ ...o, ordered_by: o.ordered_by || '' }); setModalOpen(true); }} title="Edit / Enter Result" className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"><Edit3 className="w-4 h-4" /></button>
                      )}
                      {canDeleteRecord(user, 'laboratory', o) && (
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Lab Order — ${editing.order_id}` : 'Create Lab Order'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <p className={labelCls}>Quick Test Presets</p>
              <div className="flex flex-wrap gap-1.5">
                {TEST_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setForm({ ...form, test_name: p.name, charge: String(p.charge), sample_type: p.sample, reference_range: p.ref })}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
                  >
                    + {p.name.split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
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
                <option value="">Self / Walk-in</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Test Name *</label><input required value={form.test_name} onChange={(e) => setForm({ ...form, test_name: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Sample Type</label><input value={form.sample_type} onChange={(e) => setForm({ ...form, sample_type: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Charge (₹)</label><input type="number" min={0} value={form.charge} onChange={(e) => setForm({ ...form, charge: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Reference Range</label><input value={form.reference_range} onChange={(e) => setForm({ ...form, reference_range: e.target.value })} className={inputCls} /></div>
          </div>
          <div><label className={labelCls}>Test Result / Findings</label><textarea rows={3} value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} className={inputCls} placeholder="Enter measured values and clinical remarks..." /></div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Save Result / Update' : 'Create Lab Order'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!reportTarget}
        onClose={() => setReportTarget(null)}
        title="Pathology Lab Report"
        size="md"
        footer={<><button onClick={() => setReportTarget(null)} className={btnSecondary}>Close</button><button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Report</button></>}
      >
        {reportTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div><h3 className="text-base font-extrabold text-slate-900">MediCore Diagnostic Lab</h3><p className="text-slate-500">{reportTarget.order_id}</p></div>
              <div className="text-right"><Badge label={reportTarget.status} /><p className="text-slate-400 mt-1">{formatDateTime(reportTarget.created_at)}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg">
              <div><strong>Patient:</strong> {reportTarget.patient_name} ({reportTarget.patient_code})</div>
              <div><strong>Ref. Doctor:</strong> {reportTarget.doctor_name ? `Dr. ${reportTarget.doctor_name}` : 'Self'}</div>
              <div><strong>Test:</strong> {reportTarget.test_name}</div>
              <div><strong>Sample:</strong> {reportTarget.sample_type}</div>
            </div>
            <div className="border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex justify-between"><span className="uppercase text-slate-400 font-semibold">Observed Result</span><span className="text-slate-500">Ref: {reportTarget.reference_range || '—'}</span></div>
              <p className="text-sm font-semibold text-slate-900 whitespace-pre-line">{reportTarget.result || 'Awaiting result entry.'}</p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete lab order ${deleteTarget?.order_id}?`} />
    </div>
  );
}
