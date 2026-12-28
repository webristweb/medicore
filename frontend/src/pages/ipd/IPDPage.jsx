import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, BedDouble, LogOut as DischargeIcon,
  LayoutGrid, List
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
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const WARDS = ['General Ward', 'Private Ward', 'ICU', 'Emergency'];
const WARD_PREFIX = { 'General Ward': 'GW', 'Private Ward': 'PW', ICU: 'ICU', Emergency: 'ER' };
const EMPTY_FORM = {
  patient: '', doctor: '', ward: 'General Ward', bed_number: '',
  diagnosis: '', admission_reason: '', room_charge_per_day: '1500', status: 'Admitted',
};

export default function IPDPage() {
  const [admissions, setAdmissions] = useState([]);
  const [bedBoard, setBedBoard] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('board');
  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [dischargeSummary, setDischargeSummary] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (wardFilter) params.set('ward', wardFilter);
      const [admRes, boardRes, patRes, docRes] = await Promise.all([
        api.get(`/ipd/?${params.toString()}`),
        api.get('/ipd/bed_occupancy/'),
        api.get('/patients/'),
        api.get('/doctors/'),
      ]);
      setAdmissions(admRes.data);
      setBedBoard(boardRes.data);
      setPatients(patRes.data);
      setDoctors(docRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load IPD data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, wardFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/ipd/${editing.id}/`, form);
        toast.success('Admission updated.');
      } else {
        await api.post('/ipd/', form);
        toast.success('Patient admitted successfully!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not admit patient.'));
    }
  };

  const handleDischarge = async (e) => {
    e.preventDefault();
    if (!dischargeTarget) return;
    try {
      await api.post(`/ipd/${dischargeTarget.id}/discharge/`, {
        discharge_summary: dischargeSummary,
      });
      toast.success(`${dischargeTarget.patient_name} discharged.`);
      setDischargeTarget(null);
      setDischargeSummary('');
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Discharge failed.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/ipd/${deleteTarget.id}/`);
      toast.success('Admission record deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const openAdmitForBed = (ward, bedCode, rate) => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, ward, bed_number: bedCode, room_charge_per_day: String(rate) });
    setModalOpen(true);
  };

  const totalBeds = bedBoard.reduce((acc, w) => acc + w.total_beds, 0);
  const totalOccupied = bedBoard.reduce((acc, w) => acc + w.occupied, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="IPD & Bed Management"
        description="Interactive ward bed board, inpatient admissions, stay billing, and discharge workflow"
        badge={`${totalOccupied}/${totalBeds} Beds Occupied`}
        actions={
          <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> Admit Patient
          </button>
        }
      />

      <AccessNotice user={user} moduleKey="ipd" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
          <button
            onClick={() => setTab('board')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${tab === 'board' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Visual Bed Board
          </button>
          <button
            onClick={() => setTab('list')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${tab === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            <List className="w-3.5 h-3.5" /> Admissions List ({admissions.length})
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" /> Available</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sky-100 border border-sky-400" /> Occupied</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-100 border border-rose-400" /> Critical</span>
        </div>
      </div>

      {tab === 'board' ? (
        <div className="space-y-5">
          {bedBoard.map((w) => {
            const prefix = WARD_PREFIX[w.ward] || 'B';
            const beds = Array.from({ length: w.total_beds }).map((_, idx) => {
              const pad = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
              const code = w.ward === 'ICU' || w.ward === 'Emergency' ? `${prefix}-${pad}` : `${prefix}-1${pad}`;
              // Match any occupied bed in that ward starting with or matching code
              return { code, occupant: w.beds[code] || null };
            });

            // Include custom bed labels that might not follow default numbering
            const defaultSet = new Set(beds.map((b) => b.code));
            Object.entries(w.beds || {}).forEach(([bedKey, occ]) => {
              if (!defaultSet.has(bedKey)) {
                beds.unshift({ code: bedKey, occupant: occ });
              }
            });

            return (
              <div key={w.ward} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{w.ward}</h2>
                    <p className="text-xs text-slate-500">
                      {formatCurrency(w.rate_per_day)} / day • {w.occupied} occupied • {w.available} available
                    </p>
                  </div>
                  <Badge
                    label={`${w.total_beds ? Math.round((w.occupied / w.total_beds) * 100) : 0}% Full`}
                    variant={w.total_beds && w.occupied / w.total_beds > 0.75 ? 'bg-rose-50 text-rose-700 ring-rose-200' : 'bg-blue-50 text-blue-700 ring-blue-200'}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8 gap-2.5">
                  {beds.map((b) => {
                    const occ = b.occupant;
                    const style = !occ
                      ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100 text-emerald-800'
                      : occ.status === 'Critical'
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-sky-50 border-sky-300 text-sky-900';
                    return (
                      <button
                        key={b.code}
                        onClick={() => {
                          if (!occ) {
                            openAdmitForBed(w.ward, b.code, w.rate_per_day);
                          } else if (canEditRecord(user, 'ipd', occ)) {
                            const full = admissions.find((a) => a.id === occ.id) || occ;
                            setDischargeTarget(full);
                            setDischargeSummary(full.discharge_summary || '');
                          } else {
                            toast.info('Only Super Admin, record owner, or permitted staff can discharge this bed.');
                          }
                        }}
                        className={`p-3 rounded-xl border text-left transition ${style}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold">{b.code}</span>
                          <BedDouble className="w-3.5 h-3.5 opacity-60" />
                        </div>
                        {occ ? (
                          <div className="mt-1.5">
                            <p className="text-[11px] font-bold truncate">{occ.patient_name}</p>
                            <p className="text-[10px] opacity-75 truncate">{occ.diagnosis || occ.status}</p>
                          </div>
                        ) : (
                          <p className="text-[10px] font-semibold mt-2 opacity-75">+ Admit</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admission ID, patient, bed..." className={`${inputCls} pl-10`} />
            </div>
            <select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
              <option value="">All Wards</option>
              {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 font-semibold">Admission</th>
                  <th className="px-4 py-3 font-semibold">Patient</th>
                  <th className="px-4 py-3 font-semibold">Ward / Bed</th>
                  <th className="px-4 py-3 font-semibold">Doctor</th>
                  <th className="px-4 py-3 font-semibold">Stay & Est. Bill</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableSkeleton rows={6} cols={7} />
                ) : admissions.length === 0 ? (
                  <tr><td colSpan={7}><EmptyState icon={BedDouble} title="No IPD admissions" /></td></tr>
                ) : (
                  admissions.map((ad) => (
                    <tr key={ad.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-blue-600">{ad.admission_id}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(ad.admitted_at)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{ad.patient_name}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{ad.diagnosis || ad.admission_reason || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">{ad.ward}</p>
                        <p className="text-slate-500">Bed {ad.bed_number}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">Dr. {ad.doctor_name}</td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-bold text-slate-900">{formatCurrency(ad.estimated_room_bill)}</p>
                        <p className="text-slate-400">{ad.stay_days} day(s) @ {formatCurrency(ad.room_charge_per_day)}</p>
                      </td>
                      <td className="px-4 py-3"><Badge label={ad.status} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {ad.status !== 'Discharged' && canEditRecord(user, 'ipd', ad) && (
                          <button onClick={() => { setDischargeTarget(ad); setDischargeSummary(ad.discharge_summary || ''); }} title="Discharge Patient" className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <DischargeIcon className="w-4 h-4" />
                          </button>
                        )}
                        {canEditRecord(user, 'ipd', ad) && (
                          <button
                            onClick={() => {
                              setEditing(ad);
                              setForm({
                                patient: ad.patient, doctor: ad.doctor, ward: ad.ward,
                                bed_number: ad.bed_number, diagnosis: ad.diagnosis || '',
                                admission_reason: ad.admission_reason || '',
                                room_charge_per_day: String(ad.room_charge_per_day), status: ad.status,
                              });
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canDeleteRecord(user, 'ipd', ad) && (
                          <button onClick={() => setDeleteTarget(ad)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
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
      )}

      {/* Admit / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Admission — ${editing.admission_id}` : 'Admit Patient to IPD'} size="md">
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
              <label className={labelCls}>Attending Doctor *</label>
              <select required value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} className={inputCls}>
                <option value="">Select Doctor</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Ward *</label>
              <select value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className={inputCls}>
                {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Bed Number *</label><input required value={form.bed_number} onChange={(e) => setForm({ ...form, bed_number: e.target.value })} className={inputCls} placeholder="e.g. ICU-03" /></div>
            <div><label className={labelCls}>Room Charge / Day (₹)</label><input type="number" min={0} value={form.room_charge_per_day} onChange={(e) => setForm({ ...form, room_charge_per_day: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                <option value="Admitted">Admitted</option>
                <option value="Critical">Critical</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>
          </div>
          <div><label className={labelCls}>Primary Diagnosis</label><input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Admission Reason / Notes</label><textarea rows={2} value={form.admission_reason} onChange={(e) => setForm({ ...form, admission_reason: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Admission' : 'Confirm Admission'}</button>
          </div>
        </form>
      </Modal>

      {/* Discharge Modal */}
      <Modal
        open={!!dischargeTarget}
        onClose={() => setDischargeTarget(null)}
        title={dischargeTarget ? `Discharge Patient — ${dischargeTarget.patient_name}` : 'Discharge'}
        subtitle={dischargeTarget ? `${dischargeTarget.ward} • Bed ${dischargeTarget.bed_number} • Estimated Room Bill: ${formatCurrency(dischargeTarget.estimated_room_bill)} (${dischargeTarget.stay_days} day(s))` : ''}
      >
        <form onSubmit={handleDischarge} className="space-y-4">
          <div>
            <label className={labelCls}>Discharge Summary & Follow-Up Advice *</label>
            <textarea
              required
              rows={4}
              value={dischargeSummary}
              onChange={(e) => setDischargeSummary(e.target.value)}
              className={inputCls}
              placeholder="Patient condition at discharge, medications advised, follow-up date..."
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setDischargeTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">
              <DischargeIcon className="w-4 h-4" /> Complete Discharge
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        message={`Delete admission record ${deleteTarget?.admission_id}?`}
      />
    </div>
  );
}
