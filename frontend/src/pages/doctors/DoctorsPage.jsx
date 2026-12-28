import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Trash2, Edit3, Building2, Stethoscope, Search,
  Phone, Clock, LayoutGrid, List, MapPin
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { extractErrorMessage, formatCurrency, getInitials } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const EMPTY_DOC = {
  full_name: '', department: '', specialization: '', qualification: '',
  experience_years: 5, consultation_fee: '700', phone: '', email: '',
  room_number: '', available_days: 'Mon-Sat', available_time: '09:30 AM - 05:30 PM',
  bio: '', is_active: true,
};
const EMPTY_DEPT = { name: '', head_name: '', floor: '', description: '', is_active: true };

export default function DoctorsPage() {
  const [tab, setTab] = useState('doctors');
  const [viewMode, setViewMode] = useState('cards');
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [docModal, setDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docForm, setDocForm] = useState(EMPTY_DOC);

  const [deptModal, setDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState(EMPTY_DEPT);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (deptFilter) params.set('department', deptFilter);
      const [docRes, deptRes] = await Promise.all([
        api.get(`/doctors/?${params.toString()}`),
        api.get('/doctors/departments/'),
      ]);
      setDoctors(docRes.data);
      setDepartments(deptRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load doctors.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, deptFilter]);

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    const payload = { ...docForm, department: docForm.department || null };
    try {
      if (editingDoc) {
        await api.patch(`/doctors/${editingDoc.id}/`, payload);
        toast.success('Doctor profile updated.');
      } else {
        await api.post('/doctors/', payload);
        toast.success('Doctor added successfully!');
      }
      setDocModal(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save doctor.'));
    }
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    try {
      if (editingDept) {
        await api.patch(`/doctors/departments/${editingDept.id}/`, deptForm);
        toast.success('Department updated.');
      } else {
        await api.post('/doctors/departments/', deptForm);
        toast.success('Department created!');
      }
      setDeptModal(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save department.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const url = deleteTarget.type === 'dept'
        ? `/doctors/departments/${deleteTarget.item.id}/`
        : `/doctors/${deleteTarget.item.id}/`;
      await api.delete(url);
      toast.success(deleteTarget.type === 'dept' ? 'Department deleted.' : 'Doctor removed.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Doctors & Departments"
        description="Manage specialists, schedules, consultation fees, and clinical departments"
        badge={`${doctors.length} doctors • ${departments.length} depts`}
        actions={
          <>
            <button onClick={() => { setEditingDept(null); setDeptForm(EMPTY_DEPT); setDeptModal(true); }} className={btnSecondary}>
              <Building2 className="w-4 h-4" /> Add Department
            </button>
            <button onClick={() => { setEditingDoc(null); setDocForm(EMPTY_DOC); setDocModal(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Add Doctor
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="doctors" />

      {/* Tabs + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-xl w-fit">
          <button
            onClick={() => setTab('doctors')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${tab === 'doctors' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            Doctors ({doctors.length})
          </button>
          <button
            onClick={() => setTab('departments')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${tab === 'departments' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            Departments ({departments.length})
          </button>
        </div>

        {tab === 'doctors' && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor or specialty..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl w-56 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            >
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl">
              <button onClick={() => setViewMode('cards')} className={`p-1.5 rounded-lg ${viewMode === 'cards' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('table')} className={`p-1.5 rounded-lg ${viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Doctors View */}
      {tab === 'doctors' ? (
        loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">Loading doctors...</div>
        ) : doctors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200">
            <EmptyState icon={Stethoscope} title="No doctors found" description="Add a specialist to start scheduling appointments." />
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {doctors.map((d) => (
              <div key={d.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 font-bold text-sm flex items-center justify-center shrink-0">
                      {getInitials(d.full_name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 truncate">Dr. {d.full_name}</h3>
                      <p className="text-xs font-semibold text-blue-600 truncate">{d.specialization}</p>
                      <p className="text-[11px] text-slate-400">{d.doctor_id} • {d.department_name || 'General'}</p>
                    </div>
                  </div>
                  <Badge label={d.is_active ? 'Active' : 'Inactive'} />
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600 flex-1">
                  {d.qualification && <p className="font-medium text-slate-700">{d.qualification}</p>}
                  <p className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" /> {d.available_days} • {d.available_time}</p>
                  <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> {d.phone}</p>
                  {d.room_number && <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-slate-400" /> Chamber: {d.room_number}</p>}
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Consultation Fee</span>
                    <span className="text-base font-bold text-slate-900 flex items-center">
                      {formatCurrency(d.consultation_fee)}
                      <span className="text-[11px] font-medium text-slate-400 ml-2">{d.experience_years} yrs exp</span>
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {canEditRecord(user, 'doctors', d) && (
                      <button
                        onClick={() => { setEditingDoc(d); setDocForm({ ...d, department: d.department || '' }); setDocModal(true); }}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    {canDeleteRecord(user, 'doctors', d) && (
                      <button
                        onClick={() => setDeleteTarget({ type: 'doc', item: d })}
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Doctor</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Schedule</th>
                    <th className="px-4 py-3 font-semibold">Fee</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctors.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-semibold text-blue-600">{d.doctor_id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">Dr. {d.full_name}</p>
                        <p className="text-xs text-slate-500">{d.specialization}</p>
                      </td>
                      <td className="px-4 py-3">{d.department_name || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{d.available_days}<br />{d.available_time}</td>
                      <td className="px-4 py-3 font-semibold">{formatCurrency(d.consultation_fee)}</td>
                      <td className="px-4 py-3"><Badge label={d.is_active ? 'Active' : 'Inactive'} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canEditRecord(user, 'doctors', d) && (
                          <button onClick={() => { setEditingDoc(d); setDocForm({ ...d, department: d.department || '' }); setDocModal(true); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-4 h-4" /></button>
                        )}
                        {canDeleteRecord(user, 'doctors', d) && (
                          <button onClick={() => setDeleteTarget({ type: 'doc', item: d })} className="p-1.5 text-slate-500 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        /* Departments Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div key={dept.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{dept.name}</h3>
                    <p className="text-xs text-slate-500">{dept.floor || 'Main Building'}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700">
                  {dept.doctor_count ?? 0} doctors
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-3 leading-relaxed">{dept.description || 'Clinical specialty department.'}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">HOD: <strong className="text-slate-800">{dept.head_name || 'TBA'}</strong></span>
                <div className="flex gap-1">
                  {canEditRecord(user, 'doctors', dept) && (
                    <button onClick={() => { setEditingDept(dept); setDeptForm(dept); setDeptModal(true); }} className="p-1.5 text-slate-500 hover:text-blue-600"><Edit3 className="w-4 h-4" /></button>
                  )}
                  {canDeleteRecord(user, 'doctors', dept) && (
                    <button onClick={() => setDeleteTarget({ type: 'dept', item: dept })} className="p-1.5 text-slate-500 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Doctor Modal */}
      <Modal
        open={docModal}
        onClose={() => setDocModal(false)}
        title={editingDoc ? `Edit Dr. ${editingDoc.full_name}` : 'Add New Doctor'}
        size="lg"
      >
        <form onSubmit={handleSaveDoc} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelCls}>Full Name *</label><input required value={docForm.full_name} onChange={(e) => setDocForm({ ...docForm, full_name: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Department</label>
              <select value={docForm.department} onChange={(e) => setDocForm({ ...docForm, department: e.target.value })} className={inputCls}>
                <option value="">Select Department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Specialization *</label><input required value={docForm.specialization} onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })} className={inputCls} placeholder="e.g. Cardiologist" /></div>
            <div><label className={labelCls}>Qualification</label><input value={docForm.qualification} onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })} className={inputCls} placeholder="MBBS, MD, DM" /></div>
            <div><label className={labelCls}>Experience (Years)</label><input type="number" min={0} value={docForm.experience_years} onChange={(e) => setDocForm({ ...docForm, experience_years: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Consultation Fee (₹) *</label><input type="number" min={0} required value={docForm.consultation_fee} onChange={(e) => setDocForm({ ...docForm, consultation_fee: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Phone *</label><input required value={docForm.phone} onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Email</label><input type="email" value={docForm.email} onChange={(e) => setDocForm({ ...docForm, email: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Chamber / Room No.</label><input value={docForm.room_number} onChange={(e) => setDocForm({ ...docForm, room_number: e.target.value })} className={inputCls} placeholder="301" /></div>
            <div><label className={labelCls}>Available Days</label><input value={docForm.available_days} onChange={(e) => setDocForm({ ...docForm, available_days: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Consultation Timing</label><input value={docForm.available_time} onChange={(e) => setDocForm({ ...docForm, available_time: e.target.value })} className={inputCls} /></div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={docForm.is_active} onChange={(e) => setDocForm({ ...docForm, is_active: e.target.checked })} className="rounded" />
            Active & accepting appointments
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setDocModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editingDoc ? 'Update Doctor' : 'Save Doctor'}</button>
          </div>
        </form>
      </Modal>

      {/* Department Modal */}
      <Modal open={deptModal} onClose={() => setDeptModal(false)} title={editingDept ? 'Edit Department' : 'Add Department'} size="sm">
        <form onSubmit={handleSaveDept} className="space-y-3.5">
          <div><label className={labelCls}>Department Name *</label><input required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className={inputCls} placeholder="e.g. Cardiology" /></div>
          <div><label className={labelCls}>Head of Department (HOD)</label><input value={deptForm.head_name} onChange={(e) => setDeptForm({ ...deptForm, head_name: e.target.value })} className={inputCls} placeholder="Dr. Rajesh Mehta" /></div>
          <div><label className={labelCls}>Floor / Wing</label><input value={deptForm.floor} onChange={(e) => setDeptForm({ ...deptForm, floor: e.target.value })} className={inputCls} placeholder="Floor 3 - Wing A" /></div>
          <div><label className={labelCls}>Description</label><textarea rows={2} value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setDeptModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Department</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Confirm Delete"
        message={`Delete ${deleteTarget?.type === 'dept' ? deleteTarget?.item?.name : `Dr. ${deleteTarget?.item?.full_name}`}?`}
      />
    </div>
  );
}
