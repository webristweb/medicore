import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Search, Trash2, Edit3, UserCog, Download, IndianRupee, Clock, Users } from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, StatCard, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { exportToCSV, extractErrorMessage, formatCurrency, getInitials } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const SHIFTS = ['Morning', 'Evening', 'Night'];
const STATUSES = ['Active', 'On Leave', 'Inactive'];
const EMPTY_FORM = {
  full_name: '', role: '', department: '', qualification: '',
  phone: '', email: '', emergency_contact: '', address: '',
  shift: 'Morning', status: 'Active', salary: '30000',
};

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
      if (shiftFilter) params.set('shift', shiftFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await api.get(`/staff/?${params.toString()}`);
      setStaff(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load staff directory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, shiftFilter, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/staff/${editing.id}/`, form);
        toast.success('Staff profile updated.');
      } else {
        await api.post('/staff/', form);
        toast.success('Staff member added!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save staff member.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/staff/${deleteTarget.id}/`);
      toast.success('Staff member removed.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const monthlyPayroll = staff.filter((s) => s.status === 'Active').reduce((sum, s) => sum + Number(s.salary || 0), 0);
  const activeCount = staff.filter((s) => s.status === 'Active').length;
  const onLeaveCount = staff.filter((s) => s.status === 'On Leave').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff & HR Management"
        description="Manage employees, duty shifts, departments, leave status, and monthly payroll"
        actions={
          <>
            <button
              onClick={() => {
                exportToCSV('medicore-staff', staff, [
                  { label: 'Emp ID', key: 'employee_id' }, { label: 'Name', key: 'full_name' },
                  { label: 'Role', key: 'role' }, { label: 'Department', key: 'department' },
                  { label: 'Shift', key: 'shift' }, { label: 'Status', key: 'status' },
                  { label: 'Phone', key: 'phone' }, { label: 'Salary', key: 'salary' },
                ]);
                toast.info('Staff directory exported to CSV.');
              }}
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Add Staff
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="staff" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Active Employees" value={activeCount} subtitle={`${onLeaveCount} currently on leave`} icon={Users} color="blue" />
        <StatCard title="Monthly Payroll" value={formatCurrency(monthlyPayroll)} subtitle="Active staff salary total" icon={IndianRupee} color="emerald" />
        <StatCard title="Shift Rosters" value={SHIFTS.length} subtitle="Morning • Evening • Night" icon={Clock} color="violet" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search emp ID, name, role, department..." className={`${inputCls} pl-10`} />
          </div>
          <select value={shiftFilter} onChange={(e) => setShiftFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
            <option value="">All Shifts</option>
            {SHIFTS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Role / Dept</th>
                <th className="px-4 py-3 font-semibold">Shift</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Salary</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={7} />
              ) : staff.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={UserCog} title="No staff found" /></td></tr>
              ) : (
                staff.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(s.full_name)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{s.full_name}</p>
                          <p className="text-[11px] font-medium text-blue-600">{s.employee_id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{s.role}</p>
                      <p className="text-[11px] text-slate-400">{s.department}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={s.shift} variant="bg-indigo-50 text-indigo-700 ring-indigo-200" /></td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{s.phone}</p>
                      {s.email && <p className="text-slate-400">{s.email}</p>}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatCurrency(s.salary)}</td>
                    <td className="px-4 py-3"><Badge label={s.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canEditRecord(user, 'staff', s) && (
                        <button onClick={() => { setEditing(s); setForm({ ...s }); setModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"><Edit3 className="w-4 h-4" /></button>
                      )}
                      {canDeleteRecord(user, 'staff', s) && (
                        <button onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.full_name}` : 'Add Staff Member'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelCls}>Full Name *</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Role / Designation *</label><input required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputCls} placeholder="e.g. Senior Nurse" /></div>
            <div><label className={labelCls}>Department *</label><input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputCls} placeholder="e.g. ICU, Pharmacy" /></div>
            <div><label className={labelCls}>Qualification</label><input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Phone *</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Shift</label>
              <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} className={inputCls}>
                {SHIFTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Monthly Salary (₹)</label><input type="number" min={0} value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Emergency Contact</label><input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Staff' : 'Save Staff'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete employee ${deleteTarget?.full_name}?`} />
    </div>
  );
}
