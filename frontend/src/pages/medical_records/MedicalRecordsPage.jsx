import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, FileHeart, Printer, HeartPulse
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { extractErrorMessage, formatDate } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const VISIT_TYPES = ['OPD', 'IPD', 'Emergency', 'Follow-Up'];
const EMPTY_FORM = {
  patient: '', doctor: '', visit_type: 'OPD',
  record_date: new Date().toISOString().split('T')[0],
  chief_complaint: '', diagnosis: '', treatment_plan: '', prescription: '',
  vitals_bp: '', vitals_pulse: '', vitals_temp: '', vitals_spo2: '', weight_kg: '',
  notes: '', follow_up_date: '',
};

export default function MedicalRecordsPage() {
  const [records, setRecords] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [printTarget, setPrintTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (typeFilter) params.set('visit_type', typeFilter);
      const [rRes, pRes, dRes] = await Promise.all([
        api.get(`/medical-records/?${params.toString()}`),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setRecords(rRes.data);
      setPatients(pRes.data);
      setDoctors(dRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load EMR records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, typeFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      doctor: form.doctor || null,
      follow_up_date: form.follow_up_date || null,
    };
    try {
      if (editing) {
        await api.patch(`/medical-records/${editing.id}/`, payload);
        toast.success('Medical record updated.');
      } else {
        await api.post('/medical-records/', payload);
        toast.success('EMR record created!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save medical record.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/medical-records/${deleteTarget.id}/`);
      toast.success('Medical record deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Electronic Medical Records (EMR)"
        description="Clinical notes, vitals, diagnoses, treatment plans, and printable patient summaries"
        badge={`${records.length} records`}
        actions={
          <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> New EMR Record
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="medical_records" />

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search EMR ID, patient, diagnosis, complaint..." className={`${inputCls} pl-10`} />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
            <option value="">All Visit Types</option>
            {VISIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Record ID</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Doctor</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Complaint / Diagnosis</th>
                <th className="px-4 py-3 font-semibold">Vitals</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={7} />
              ) : records.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={FileHeart} title="No medical records yet" /></td></tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-blue-600">{r.record_id}</p>
                      <p className="text-[11px] text-slate-400">{formatDate(r.record_date)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{r.patient_code}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.doctor_name ? `Dr. ${r.doctor_name}` : '—'}</td>
                    <td className="px-4 py-3"><Badge label={r.visit_type} variant="bg-indigo-50 text-indigo-700 ring-indigo-200" /></td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <p className="font-semibold text-slate-800 truncate">{r.chief_complaint}</p>
                      <p className="text-xs text-slate-500 truncate">{r.diagnosis}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1"><HeartPulse className="w-3 h-3 text-rose-500" /> {r.vitals_bp || '—'}</span>
                      <p className="text-[11px] text-slate-400">SpO2: {r.vitals_spo2 || '—'} • {r.weight_kg || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setPrintTarget(r)} title="Print EMR Summary" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"><Printer className="w-4 h-4" /></button>
                      {canEditRecord(user, 'medical_records', r) && (
                        <button onClick={() => { setEditing(r); setForm({ ...r, doctor: r.doctor || '', follow_up_date: r.follow_up_date || '' }); setModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"><Edit3 className="w-4 h-4" /></button>
                      )}
                      {canDeleteRecord(user, 'medical_records', r) && (
                        <button onClick={() => setDeleteTarget(r)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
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
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit EMR — ${editing.record_id}` : 'Create Medical Record'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Patient *</label>
              <select required value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} className={inputCls}>
                <option value="">Select Patient</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_id})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Doctor</label>
              <select value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} className={inputCls}>
                <option value="">Select Doctor</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Visit Type</label>
              <select value={form.visit_type} onChange={(e) => setForm({ ...form, visit_type: e.target.value })} className={inputCls}>
                {VISIT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <div><label className={labelCls}>BP</label><input value={form.vitals_bp} onChange={(e) => setForm({ ...form, vitals_bp: e.target.value })} className={inputCls} placeholder="120/80" /></div>
            <div><label className={labelCls}>Pulse</label><input value={form.vitals_pulse} onChange={(e) => setForm({ ...form, vitals_pulse: e.target.value })} className={inputCls} placeholder="76" /></div>
            <div><label className={labelCls}>Temp</label><input value={form.vitals_temp} onChange={(e) => setForm({ ...form, vitals_temp: e.target.value })} className={inputCls} placeholder="98.6°F" /></div>
            <div><label className={labelCls}>SpO2</label><input value={form.vitals_spo2} onChange={(e) => setForm({ ...form, vitals_spo2: e.target.value })} className={inputCls} placeholder="98%" /></div>
            <div><label className={labelCls}>Weight</label><input value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} className={inputCls} placeholder="70 kg" /></div>
          </div>

          <div><label className={labelCls}>Chief Complaint *</label><input required value={form.chief_complaint} onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Diagnosis *</label><textarea required rows={2} value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Treatment Plan</label><textarea rows={2} value={form.treatment_plan} onChange={(e) => setForm({ ...form, treatment_plan: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Prescription (Rx)</label><textarea rows={3} value={form.prescription} onChange={(e) => setForm({ ...form, prescription: e.target.value })} className={inputCls} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelCls}>Record Date</label><input type="date" value={form.record_date} onChange={(e) => setForm({ ...form, record_date: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Follow-Up Date</label><input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update EMR' : 'Save EMR Record'}</button>
          </div>
        </form>
      </Modal>

      {/* Print EMR */}
      <Modal
        open={!!printTarget}
        onClose={() => setPrintTarget(null)}
        title="Clinical Summary Sheet"
        size="md"
        footer={
          <>
            <button onClick={() => setPrintTarget(null)} className={btnSecondary}>Close</button>
            <button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Summary</button>
          </>
        }
      >
        {printTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">MediCore Hospital — EMR Summary</h3>
                <p className="text-slate-500">{printTarget.record_id} • {printTarget.visit_type}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900">{formatDate(printTarget.record_date)}</p>
                <p className="text-slate-500">{printTarget.doctor_name ? `Dr. ${printTarget.doctor_name}` : ''}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg">
              <div><strong>Patient:</strong> {printTarget.patient_name} ({printTarget.patient_code})</div>
              <div><strong>BP / Pulse:</strong> {printTarget.vitals_bp || '—'} / {printTarget.vitals_pulse || '—'}</div>
              <div><strong>Temp / SpO2:</strong> {printTarget.vitals_temp || '—'} / {printTarget.vitals_spo2 || '—'}</div>
              <div><strong>Weight:</strong> {printTarget.weight_kg || '—'}</div>
            </div>
            <div><strong className="uppercase text-slate-400">Chief Complaint</strong><p className="mt-0.5 text-slate-900">{printTarget.chief_complaint}</p></div>
            <div><strong className="uppercase text-slate-400">Diagnosis</strong><p className="mt-0.5 font-semibold text-slate-900">{printTarget.diagnosis}</p></div>
            <div><strong className="uppercase text-slate-400">Treatment Plan</strong><p className="mt-0.5 text-slate-700 whitespace-pre-line">{printTarget.treatment_plan || '—'}</p></div>
            <div className="pt-2 border-t border-slate-100"><strong className="uppercase text-blue-700">Prescription</strong><p className="mt-0.5 text-slate-900 whitespace-pre-line">{printTarget.prescription || '—'}</p></div>
            {printTarget.follow_up_date && <p className="text-blue-700 font-semibold">Follow-Up Date: {formatDate(printTarget.follow_up_date)}</p>}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        message={`Delete medical record ${deleteTarget?.record_id}?`}
      />
    </div>
  );
}
