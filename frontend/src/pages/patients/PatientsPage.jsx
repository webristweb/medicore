import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, Eye, Download, Users, Phone, Mail,
  ShieldAlert, HeartPulse, Calendar, Activity, BedDouble, FlaskConical,
  ScanLine, Receipt, FileHeart
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { exportToCSV, extractErrorMessage, formatCurrency, formatDate, getInitials } from '../../utils/format';
import { canDeleteRecord, canEditRecord, isRecordOwner } from '../../utils/permissions';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const EMPTY_FORM = {
  full_name: '', date_of_birth: '', gender: 'Male', blood_group: 'O+',
  phone: '', email: '', address: '', emergency_contact: '',
  insurance_provider: '', insurance_policy_no: '',
  allergies: '', medical_conditions: '', notes: '',
};

export default function PatientsPage() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [bloodFilter, setBloodFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');
  const [profileLoading, setProfileLoading] = useState(false);

  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchPatients = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (genderFilter) params.set('gender', genderFilter);
      if (bloodFilter) params.set('blood_group', bloodFilter);
      const res = await api.get(`/patients/?${params.toString()}`);
      setPatients(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load patients'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchPatients, 200);
    return () => clearTimeout(t);
  }, [search, genderFilter, bloodFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      full_name: p.full_name || '',
      date_of_birth: p.date_of_birth || '',
      gender: p.gender || 'Male',
      blood_group: p.blood_group || '',
      phone: p.phone || '',
      email: p.email || '',
      address: p.address || '',
      emergency_contact: p.emergency_contact || '',
      insurance_provider: p.insurance_provider || '',
      insurance_policy_no: p.insurance_policy_no || '',
      allergies: p.allergies || '',
      medical_conditions: p.medical_conditions || '',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = { ...form, date_of_birth: form.date_of_birth || null };
    try {
      if (editing) {
        await api.patch(`/patients/${editing.id}/`, payload);
        toast.success('Patient record updated.');
      } else {
        await api.post('/patients/', payload);
        toast.success('Patient registered successfully!');
      }
      setModalOpen(false);
      fetchPatients();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save patient.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/patients/${deleteTarget.id}/`);
      toast.success('Patient deleted.');
      setDeleteTarget(null);
      fetchPatients();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete patient.'));
    }
  };

  const openProfile = async (p) => {
    setProfileOpen(true);
    setProfileTab('overview');
    setProfileLoading(true);
    try {
      const res = await api.get(`/patients/${p.id}/history/`);
      setProfileData(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load patient history.'));
      setProfileOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleExport = () => {
    exportToCSV('medicore-patients', patients, [
      { label: 'Patient ID', key: 'patient_id' },
      { label: 'Full Name', key: 'full_name' },
      { label: 'Gender', key: 'gender' },
      { label: 'Age', key: 'age' },
      { label: 'Blood Group', key: 'blood_group' },
      { label: 'Phone', key: 'phone' },
      { label: 'Email', key: 'email' },
      { label: 'Insurance', key: 'insurance_provider' },
      { label: 'Allergies', key: 'allergies' },
    ]);
    toast.info('Patients exported to CSV.');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Patient Management"
        description="Register patients, manage demographics, insurance, and view 360° clinical history"
        badge={`${patients.length} records`}
        actions={
          <>
            <button onClick={handleExport} className={btnSecondary}>
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={openAdd} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Register Patient
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="patients" />

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID, name, phone, insurance..."
              className={`${inputCls} pl-10`}
            />
          </div>
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
          <select
            value={bloodFilter}
            onChange={(e) => setBloodFilter(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Age / Gender</th>
                <th className="px-4 py-3 font-semibold">Blood</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Allergies / Conditions</th>
                <th className="px-4 py-3 font-semibold">Insurance</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={6} cols={7} />
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Users}
                      title="No patients found"
                      description="Register a new patient or adjust your search filters."
                      action={<button onClick={openAdd} className={btnPrimary}><Plus className="w-4 h-4" /> Register Patient</button>}
                    />
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(p.full_name)}
                        </div>
                        <div>
                          <button
                            onClick={() => openProfile(p)}
                            className="font-semibold text-slate-900 hover:text-blue-600 transition text-left"
                          >
                            {p.full_name}
                          </button>
                          <p className="text-xs font-medium text-blue-600">{p.patient_id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.age !== null && p.age !== undefined ? `${p.age} yrs` : '—'} • {p.gender}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200">
                        {p.blood_group || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700 flex items-center gap-1 text-xs font-medium">
                        <Phone className="w-3 h-3 text-slate-400" /> {p.phone}
                      </p>
                      {p.email && (
                        <p className="text-slate-400 flex items-center gap-1 text-[11px] mt-0.5 truncate max-w-[180px]">
                          <Mail className="w-3 h-3" /> {p.email}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      {p.allergies && p.allergies.toLowerCase() !== 'none' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-medium mb-1">
                          <ShieldAlert className="w-3 h-3" /> {p.allergies}
                        </span>
                      ) : null}
                      <p className="text-xs text-slate-500 truncate">{p.medical_conditions || 'None reported'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.insurance_provider ? (
                        <div>
                          <p className="font-semibold text-slate-800">{p.insurance_provider}</p>
                          <p className="text-[11px] text-slate-400">{p.insurance_policy_no || '—'}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Self-pay</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {isRecordOwner(user, p) && (
                        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">Yours</span>
                      )}
                      <button
                        onClick={() => openProfile(p)}
                        title="View 360° Profile"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {canEditRecord(user, 'patients', p) && (
                        <button
                          onClick={() => openEdit(p)}
                          title="Edit"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteRecord(user, 'patients', p) && (
                        <button
                          onClick={() => setDeleteTarget(p)}
                          title="Delete"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                        >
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
        title={editing ? `Edit Patient — ${editing.patient_id}` : 'Register New Patient'}
        subtitle="Complete patient demographics, medical alerts, and insurance details"
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Full Name *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className={inputCls} placeholder="e.g. Aarav Sharma" />
            </div>
            <div>
              <label className={labelCls}>Date of Birth</label>
              <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Gender *</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Blood Group</label>
              <select value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} className={inputCls}>
                <option value="">Unknown</option>
                {BLOOD_GROUPS.map((bg) => <option key={bg}>{bg}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Phone Number *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className={labelCls}>Email Address</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} placeholder="patient@example.com" />
            </div>
            <div>
              <label className={labelCls}>Emergency Contact</label>
              <input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} className={inputCls} placeholder="Name & Phone" />
            </div>
            <div>
              <label className={labelCls}>Insurance Provider</label>
              <input value={form.insurance_provider} onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })} className={inputCls} placeholder="e.g. Star Health" />
            </div>
            <div>
              <label className={labelCls}>Policy Number</label>
              <input value={form.insurance_policy_no} onChange={(e) => setForm({ ...form, insurance_policy_no: e.target.value })} className={inputCls} placeholder="SH-12345" />
            </div>
            <div>
              <label className={labelCls}>Known Allergies</label>
              <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} className={inputCls} placeholder="e.g. Penicillin, Sulfa drugs" />
            </div>
          </div>
          <div>
            <label className={labelCls}>Existing Medical Conditions</label>
            <input value={form.medical_conditions} onChange={(e) => setForm({ ...form, medical_conditions: e.target.value })} className={inputCls} placeholder="e.g. Hypertension, Type 2 Diabetes" />
          </div>
          <div>
            <label className={labelCls}>Address</label>
            <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Saving...' : editing ? 'Update Patient' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 360° Patient Profile Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={profileData?.patient ? `${profileData.patient.full_name} (${profileData.patient.patient_id})` : 'Patient 360° Profile'}
        subtitle="Complete clinical timeline across OPD, IPD, EMR, Diagnostics & Billing"
        size="xl"
      >
        {profileLoading || !profileData ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading patient clinical record...</div>
        ) : (
          <div className="space-y-5">
            {/* Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-slate-100">
              {[
                { key: 'overview', label: 'Overview', icon: HeartPulse },
                { key: 'appointments', label: `Appointments (${profileData.appointments.length})`, icon: Calendar },
                { key: 'opd', label: `OPD (${profileData.opd_visits.length})`, icon: Activity },
                { key: 'ipd', label: `IPD (${profileData.ipd_admissions.length})`, icon: BedDouble },
                { key: 'emr', label: `EMR (${profileData.medical_records.length})`, icon: FileHeart },
                { key: 'labs', label: `Labs (${profileData.lab_orders.length})`, icon: FlaskConical },
                { key: 'rads', label: `Radiology (${profileData.radiology_orders.length})`, icon: ScanLine },
                { key: 'billing', label: `Billing (${profileData.invoices.length})`, icon: Receipt },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    onClick={() => setProfileTab(t.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                      profileTab === t.key ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {profileTab === 'overview' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                {[
                  ['Patient ID', profileData.patient.patient_id],
                  ['Age / Gender', `${profileData.patient.age ?? '—'} yrs • ${profileData.patient.gender}`],
                  ['Blood Group', profileData.patient.blood_group || '—'],
                  ['Phone', profileData.patient.phone],
                  ['Email', profileData.patient.email || '—'],
                  ['Emergency Contact', profileData.patient.emergency_contact || '—'],
                  ['Insurance', profileData.patient.insurance_provider || 'Self-pay'],
                  ['Policy No.', profileData.patient.insurance_policy_no || '—'],
                  ['Registered', formatDate(profileData.patient.created_at)],
                ].map(([k, v]) => (
                  <div key={k} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">{k}</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{v}</p>
                  </div>
                ))}
                <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-100">
                  <p className="text-[11px] font-semibold uppercase text-amber-700">Allergies</p>
                  <p className="font-medium text-amber-900 mt-0.5">{profileData.patient.allergies || 'No known allergies'}</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Medical Conditions</p>
                  <p className="font-medium text-slate-800 mt-0.5">{profileData.patient.medical_conditions || 'None recorded'}</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Address</p>
                  <p className="text-slate-700 mt-0.5">{profileData.patient.address || '—'}</p>
                </div>
              </div>
            )}

            {profileTab === 'appointments' && (
              <div className="space-y-2.5">
                {profileData.appointments.length === 0 ? <EmptyState title="No appointments" /> : profileData.appointments.map((a) => (
                  <div key={a.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{a.appointment_id} • Dr. {a.doctor__full_name}</p>
                      <p className="text-xs text-slate-500">{formatDate(a.appointment_date)} • {a.time_slot} • {a.reason || 'Consultation'}</p>
                    </div>
                    <Badge label={a.status} />
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'opd' && (
              <div className="space-y-2.5">
                {profileData.opd_visits.length === 0 ? <EmptyState title="No OPD visits" /> : profileData.opd_visits.map((v) => (
                  <div key={v.id} className="p-4 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-semibold text-slate-900">{v.visit_id} • Dr. {v.doctor__full_name}</p>
                      <Badge label={v.status} />
                    </div>
                    <p className="text-xs text-slate-600"><strong>Diagnosis:</strong> {v.diagnosis || '—'}</p>
                    <p className="text-xs text-slate-600"><strong>Rx:</strong> {v.prescription || '—'}</p>
                    <p className="text-[11px] text-slate-400">BP: {v.vitals_bp || '—'} • Temp: {v.vitals_temp || '—'} • Pulse: {v.vitals_pulse || '—'}</p>
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'ipd' && (
              <div className="space-y-2.5">
                {profileData.ipd_admissions.length === 0 ? <EmptyState title="No IPD admissions" /> : profileData.ipd_admissions.map((ad) => (
                  <div key={ad.id} className="p-4 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-semibold text-slate-900">{ad.admission_id} • {ad.ward} ({ad.bed_number})</p>
                      <Badge label={ad.status} />
                    </div>
                    <p className="text-xs text-slate-600">Doctor: Dr. {ad.doctor__full_name} • {ad.diagnosis || ad.admission_reason || '—'}</p>
                    {ad.discharge_summary && <p className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg mt-1">{ad.discharge_summary}</p>}
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'emr' && (
              <div className="space-y-2.5">
                {profileData.medical_records.length === 0 ? <EmptyState title="No EMR records" /> : profileData.medical_records.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex justify-between">
                      <p className="text-sm font-semibold text-slate-900">{r.record_id} • {r.chief_complaint}</p>
                      <span className="text-xs text-slate-400">{formatDate(r.record_date)}</span>
                    </div>
                    <p className="text-xs text-slate-600"><strong>Diagnosis:</strong> {r.diagnosis}</p>
                    <p className="text-xs text-slate-600 whitespace-pre-line"><strong>Rx:</strong> {r.prescription || '—'}</p>
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'labs' && (
              <div className="space-y-2.5">
                {profileData.lab_orders.length === 0 ? <EmptyState title="No lab orders" /> : profileData.lab_orders.map((l) => (
                  <div key={l.id} className="p-3.5 rounded-xl border border-slate-100 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{l.order_id} • {l.test_name}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{l.result || 'Result pending'}</p>
                    </div>
                    <Badge label={l.status} />
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'rads' && (
              <div className="space-y-2.5">
                {profileData.radiology_orders.length === 0 ? <EmptyState title="No radiology scans" /> : profileData.radiology_orders.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl border border-slate-100 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{r.order_id} • {r.scan_type} ({r.body_part})</p>
                      <p className="text-xs text-slate-600 mt-0.5">{r.impression || r.report_notes || 'Pending report'}</p>
                    </div>
                    <Badge label={r.status} />
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'billing' && (
              <div className="space-y-2.5">
                {profileData.invoices.length === 0 ? <EmptyState title="No invoices" /> : profileData.invoices.map((inv) => (
                  <div key={inv.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{inv.invoice_id} • {inv.service_description}</p>
                      <p className="text-xs text-slate-500">{inv.invoice_type} • Paid: {formatCurrency(inv.paid_amount)} / {formatCurrency(inv.amount)}</p>
                    </div>
                    <Badge label={inv.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Patient Record"
        message={`Delete ${deleteTarget?.full_name} (${deleteTarget?.patient_id})? All associated appointments, records, and invoices will also be removed.`}
      />
    </div>
  );
}
