import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, Calendar, CheckCircle2,
  Play, XCircle, Printer, Clock
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/format';
import { canDeleteRecord, canEditRecord, isRecordOwner } from '../../utils/permissions';

const STATUSES = ['Pending', 'Confirmed', 'Checked-In', 'In Consultation', 'Completed', 'Cancelled', 'No Show'];
const TIME_SLOTS = ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM', '05:00 PM'];

const EMPTY_FORM = {
  patient: '', doctor: '', appointment_date: new Date().toISOString().split('T')[0],
  time_slot: '10:00 AM', status: 'Confirmed', reason: '', notes: '',
};

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [slipTarget, setSlipTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      const [aptRes, patRes, docRes] = await Promise.all([
        api.get(`/appointments/?${params.toString()}`),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setAppointments(aptRes.data);
      setPatients(patRes.data);
      setDoctors(docRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load appointments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, statusFilter, dateFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/appointments/${editing.id}/`, form);
        toast.success('Appointment updated.');
      } else {
        await api.post('/appointments/', form);
        toast.success('Appointment booked & notification sent!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save appointment.'));
    }
  };

  const quickStatus = async (apt, newStatus) => {
    try {
      await api.post(`/appointments/${apt.id}/update_status/`, { status: newStatus });
      toast.success(`${apt.appointment_id} marked as ${newStatus}.`);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/appointments/${deleteTarget.id}/`);
      toast.success('Appointment removed.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Appointment Scheduling"
        description="Manage bookings, auto-assigned tokens, check-ins, and consultation workflows"
        badge={`${appointments.length} bookings`}
        actions={
          <button
            onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }}
            className={btnPrimary}
          >
            <Plus className="w-4 h-4" /> Book Appointment
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="appointments" />

      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
        {['', 'Confirmed', 'Checked-In', 'In Consultation', 'Completed', 'Pending', 'Cancelled'].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              statusFilter === s
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {s || 'All Statuses'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search appointment ID, patient, doctor..."
              className={`${inputCls} pl-10`}
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />
          {dateFilter && (
            <button onClick={() => setDateFilter('')} className={btnSecondary}>Clear Date</button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Token</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Doctor / Dept</th>
                <th className="px-4 py-3 font-semibold">Date & Slot</th>
                <th className="px-4 py-3 font-semibold">Fee</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Workflow & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={6} cols={7} />
              ) : appointments.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icon={Calendar} title="No appointments found" description="Book a new appointment or clear your filters." />
                  </td>
                </tr>
              ) : (
                appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs">
                        #{a.token_number}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{a.appointment_id} • {a.patient_code}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">Dr. {a.doctor_name}</p>
                      <p className="text-[11px] text-slate-400">{a.department_name || a.doctor_specialization}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{formatDate(a.appointment_date)}</p>
                      <p className="inline-flex items-center gap-1 text-slate-500 mt-0.5">
                        <Clock className="w-3 h-3" /> {a.time_slot}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{formatCurrency(a.consultation_fee)}</td>
                    <td className="px-4 py-3"><Badge label={a.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {isRecordOwner(user, a) && (
                        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">Yours</span>
                      )}
                      {canEditRecord(user, 'appointments', a) && a.status === 'Confirmed' && (
                        <button onClick={() => quickStatus(a, 'Checked-In')} title="Check In" className="p-1.5 rounded-lg text-violet-600 hover:bg-violet-50">
                          <Play className="w-4 h-4" />
                        </button>
                      )}
                      {canEditRecord(user, 'appointments', a) && (a.status === 'Checked-In' || a.status === 'In Consultation') && (
                        <button onClick={() => quickStatus(a, 'Completed')} title="Mark Completed" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      {canEditRecord(user, 'appointments', a) && a.status !== 'Cancelled' && a.status !== 'Completed' && (
                        <button onClick={() => quickStatus(a, 'Cancelled')} title="Cancel" className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50">
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => setSlipTarget(a)} title="Print Slip" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50">
                        <Printer className="w-4 h-4" />
                      </button>
                      {canEditRecord(user, 'appointments', a) && (
                        <button
                          onClick={() => {
                            setEditing(a);
                            setForm({
                              patient: a.patient, doctor: a.doctor, appointment_date: a.appointment_date,
                              time_slot: a.time_slot, status: a.status, reason: a.reason || '', notes: a.notes || '',
                            });
                            setModalOpen(true);
                          }}
                          title="Edit"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteRecord(user, 'appointments', a) && (
                        <button onClick={() => setDeleteTarget(a)} title="Delete" className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Appointment — ${editing.appointment_id}` : 'Book New Appointment'}
        subtitle="Token number and department are auto-assigned on creation"
      >
        <form onSubmit={handleSave} className="space-y-4">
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
              {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name} — {d.specialization} ({formatCurrency(d.consultation_fee)})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Date *</label>
              <input type="date" required value={form.appointment_date} onChange={(e) => setForm({ ...form, appointment_date: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Time Slot *</label>
              <select value={form.time_slot} onChange={(e) => setForm({ ...form, time_slot: e.target.value })} className={inputCls}>
                {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Chief Reason / Symptoms</label>
            <textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputCls} placeholder="e.g. Routine checkup, chest pain follow-up" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Booking' : 'Confirm Appointment'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!slipTarget}
        onClose={() => setSlipTarget(null)}
        title="Appointment Slip"
        size="sm"
        footer={
          <>
            <button onClick={() => setSlipTarget(null)} className={btnSecondary}>Close</button>
            <button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Slip</button>
          </>
        }
      >
        {slipTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <p className="text-lg font-extrabold text-slate-900">MediCore Multi-Specialty Hospital</p>
              <p className="text-xs text-slate-500">Appointment Confirmation Slip</p>
              <div className="mt-2 inline-block px-4 py-1 rounded-full bg-blue-600 text-white font-bold text-base">
                TOKEN #{slipTarget.token_number}
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Booking ID:</span><strong className="text-slate-900">{slipTarget.appointment_id}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Patient:</span><strong className="text-slate-900">{slipTarget.patient_name}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Doctor:</span><strong className="text-slate-900">Dr. {slipTarget.doctor_name}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Department:</span><span>{slipTarget.department_name || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Date & Time:</span><strong>{formatDate(slipTarget.appointment_date)} • {slipTarget.time_slot}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Consultation Fee:</span><strong>{formatCurrency(slipTarget.consultation_fee)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Status:</span><Badge label={slipTarget.status} /></div>
            </div>
            <p className="text-[10px] text-center text-slate-400 pt-2 border-t border-dashed border-slate-200">
              Please arrive 15 minutes before your scheduled time slot.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        message={`Delete appointment ${deleteTarget?.appointment_id} for ${deleteTarget?.patient_name}?`}
      />
    </div>
  );
}
