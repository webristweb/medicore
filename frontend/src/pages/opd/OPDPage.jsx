import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, Activity, Printer, HeartPulse
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { extractErrorMessage, formatCurrency, formatDate, formatDateTime } from '../../utils/format';
import { canDeleteRecord, canEditRecord, isRecordOwner } from '../../utils/permissions';

const STATUSES = ['Waiting', 'In Consultation', 'Completed', 'Referred to IPD'];
const EMPTY_FORM = {
  patient: '', doctor: '', symptoms: '', diagnosis: '', prescription: '',
  vitals_bp: '', vitals_temp: '', vitals_pulse: '', vitals_spo2: '',
  follow_up_date: '', status: 'Waiting',
};

export default function OPDPage() {
  const [visits, setVisits] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [rxTarget, setRxTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const [oRes, pRes, dRes] = await Promise.all([
        api.get(`/opd/?${params.toString()}`),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setVisits(oRes.data);
      setPatients(pRes.data);
      setDoctors(dRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load OPD visits.'));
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
    const payload = { ...form, follow_up_date: form.follow_up_date || null };
    try {
      if (editing) {
        await api.patch(`/opd/${editing.id}/`, payload);
        toast.success('OPD consultation updated.');
      } else {
        await api.post('/opd/', payload);
        toast.success('OPD visit created!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save OPD visit.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/opd/${deleteTarget.id}/`);
      toast.success('OPD visit deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const waitingCount = visits.filter((v) => v.status === 'Waiting').length;
  const activeCount = visits.filter((v) => v.status === 'In Consultation').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="OPD Queue & Consultations"
        description="Outpatient token queue, vitals recording, diagnosis, and printable prescriptions"
        badge={`${waitingCount} Waiting • ${activeCount} Active`}
        actions={
          <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> New OPD Visit
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="opd" />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['', ...STATUSES].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              statusFilter === s ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {s || 'All Visits'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search visit ID, patient, doctor, diagnosis..."
              className={`${inputCls} pl-10`}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Token</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Doctor</th>
                <th className="px-4 py-3 font-semibold">Vitals</th>
                <th className="px-4 py-3 font-semibold">Diagnosis / Symptoms</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={6} cols={7} />
              ) : visits.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={Activity} title="No OPD visits found" /></td></tr>
              ) : (
                visits.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-cyan-50 text-cyan-700 font-bold text-xs">
                        #{v.token_number}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{v.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{v.visit_id} • {formatDate(v.visit_date)}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">Dr. {v.doctor_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {v.vitals_bp || v.vitals_temp || v.vitals_pulse ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1"><HeartPulse className="w-3 h-3 text-rose-500" /> {v.vitals_bp || '—'} • {v.vitals_pulse || '—'}</span>
                          <p className="text-[11px] text-slate-400">Temp: {v.vitals_temp || '—'} • SpO2: {v.vitals_spo2 || '—'}</p>
                        </div>
                      ) : <span className="text-slate-400">Not recorded</span>}
                    </td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <p className="font-medium text-slate-800 truncate">{v.diagnosis || 'Pending diagnosis'}</p>
                      <p className="text-xs text-slate-500 truncate">{v.symptoms || '—'}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={v.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {isRecordOwner(user, v) && (
                        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">Yours</span>
                      )}
                      <button onClick={() => setRxTarget(v)} title="Print Prescription" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50">
                        <Printer className="w-4 h-4" />
                      </button>
                      {canEditRecord(user, 'opd', v) && (
                        <button
                          onClick={() => {
                            setEditing(v);
                            setForm({
                              patient: v.patient, doctor: v.doctor, symptoms: v.symptoms || '',
                              diagnosis: v.diagnosis || '', prescription: v.prescription || '',
                              vitals_bp: v.vitals_bp || '', vitals_temp: v.vitals_temp || '',
                              vitals_pulse: v.vitals_pulse || '', vitals_spo2: v.vitals_spo2 || '',
                              follow_up_date: v.follow_up_date || '', status: v.status,
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteRecord(user, 'opd', v) && (
                        <button onClick={() => setDeleteTarget(v)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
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
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `OPD Consultation — ${editing.visit_id}` : 'Register New OPD Visit'}
        size="lg"
      >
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
              <label className={labelCls}>Doctor *</label>
              <select required value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} className={inputCls}>
                <option value="">Select Doctor</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name} — {d.specialization}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <div><label className={labelCls}>BP (mmHg)</label><input value={form.vitals_bp} onChange={(e) => setForm({ ...form, vitals_bp: e.target.value })} className={inputCls} placeholder="120/80" /></div>
            <div><label className={labelCls}>Pulse</label><input value={form.vitals_pulse} onChange={(e) => setForm({ ...form, vitals_pulse: e.target.value })} className={inputCls} placeholder="78 bpm" /></div>
            <div><label className={labelCls}>Temp</label><input value={form.vitals_temp} onChange={(e) => setForm({ ...form, vitals_temp: e.target.value })} className={inputCls} placeholder="98.6°F" /></div>
            <div><label className={labelCls}>SpO2</label><input value={form.vitals_spo2} onChange={(e) => setForm({ ...form, vitals_spo2: e.target.value })} className={inputCls} placeholder="98%" /></div>
          </div>

          <div><label className={labelCls}>Symptoms</label><textarea rows={2} value={form.symptoms} onChange={(e) => setForm({ ...form, symptoms: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Diagnosis</label><input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Prescription (Rx)</label><textarea rows={3} value={form.prescription} onChange={(e) => setForm({ ...form, prescription: e.target.value })} className={inputCls} placeholder="e.g. Tab Paracetamol 650mg TDS x 5 days" /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Follow-Up Date</label><input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Consultation' : 'Create OPD Visit'}</button>
          </div>
        </form>
      </Modal>

      {/* Printable Prescription */}
      <Modal
        open={!!rxTarget}
        onClose={() => setRxTarget(null)}
        title="OPD Prescription Slip"
        size="md"
        footer={
          <>
            <button onClick={() => setRxTarget(null)} className={btnSecondary}>Close</button>
            <button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Rx</button>
          </>
        }
      >
        {rxTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-6 space-y-4 text-sm">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">MediCore Hospital</h3>
                <p className="text-xs text-slate-500">Outpatient Prescription • {rxTarget.visit_id}</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-slate-900">Dr. {rxTarget.doctor_name}</p>
                <p className="text-slate-500">{rxTarget.doctor_specialization}</p>
                <p className="text-slate-400">{formatDateTime(rxTarget.visit_date)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
              <div><strong>Patient:</strong> {rxTarget.patient_name} ({rxTarget.patient_code})</div>
              <div><strong>Token:</strong> #{rxTarget.token_number}</div>
              <div><strong>Vitals:</strong> BP {rxTarget.vitals_bp || '—'} | Pulse {rxTarget.vitals_pulse || '—'} | Temp {rxTarget.vitals_temp || '—'} | SpO2 {rxTarget.vitals_spo2 || '—'}</div>
              <div><strong>Fee:</strong> {formatCurrency(rxTarget.consultation_fee)}</div>
            </div>
            <div className="space-y-2 text-xs">
              <div><strong className="uppercase text-slate-400 block">Chief Complaints</strong><p className="text-slate-800">{rxTarget.symptoms || '—'}</p></div>
              <div><strong className="uppercase text-slate-400 block">Clinical Diagnosis</strong><p className="text-slate-900 font-semibold">{rxTarget.diagnosis || '—'}</p></div>
              <div className="pt-2 border-t border-slate-100">
                <strong className="text-base font-serif text-blue-700">℞ Prescription</strong>
                <p className="text-slate-800 whitespace-pre-line mt-1 leading-relaxed">{rxTarget.prescription || 'No medicines prescribed.'}</p>
              </div>
              {rxTarget.follow_up_date && (
                <p className="pt-2 text-xs text-blue-700 font-semibold">Next Follow-Up: {formatDate(rxTarget.follow_up_date)}</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        message={`Delete OPD visit ${deleteTarget?.visit_id}?`}
      />
    </div>
  );
}
