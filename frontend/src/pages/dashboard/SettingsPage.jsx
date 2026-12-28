import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Building2, User, Lock, Shield, Plus, Save, KeyRound, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { updateUser } from '../../store/authSlice';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { Badge, PageHeader, btnPrimary, btnSecondary, inputCls, labelCls } from '../../components/ui/UI';
import { extractErrorMessage } from '../../utils/format';
import {
  PERMISSION_MODULES,
  isSuperAdmin,
  summarizePermissions,
} from '../../utils/permissions';

const ROLES = [
  'SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'NURSE',
  'PHARMACIST', 'LAB_TECHNICIAN', 'RADIOLOGIST', 'ACCOUNTANT',
  'HR_MANAGER', 'INVENTORY_MANAGER', 'PATIENT',
];

export default function SettingsPage() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const toast = useToast();

  const superAdmin = isSuperAdmin(user);
  const [tab, setTab] = useState('hospital');

  // Hospital Settings
  const [hospital, setHospital] = useState({
    hospital_name: '', tagline: '', registration_number: '', gstin: '',
    phone: '', emergency_phone: '', email: '', website: '',
    address: '', currency_symbol: '₹', default_tax_percent: '0', invoice_footer: '',
  });
  const [savingHospital, setSavingHospital] = useState(false);

  // My Profile
  const [profile, setProfile] = useState({
    first_name: user?.first_name || '', last_name: user?.last_name || '',
    username: user?.username || '', phone: user?.phone || '',
  });
  const [pwdForm, setPwdForm] = useState({ old_password: '', new_password: '' });

  // Users & Permissions (Super Admin only)
  const [users, setUsers] = useState([]);
  const [userModal, setUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    email: '', username: '', password: '', first_name: '', last_name: '', role: 'RECEPTIONIST', phone: '',
  });
  const [permTarget, setPermTarget] = useState(null);
  const [permDraft, setPermDraft] = useState({});
  const [savingPerms, setSavingPerms] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);

  const loadUsers = () =>
    api.get('/auth/users/').then((r) => setUsers(r.data)).catch(() => {});

  useEffect(() => {
    api.get('/reports/settings/').then((r) => setHospital(r.data)).catch(() => {});
    api.get('/auth/profile/').then((r) => {
      dispatch(updateUser(r.data));
      setProfile({
        first_name: r.data.first_name || '',
        last_name: r.data.last_name || '',
        username: r.data.username || '',
        phone: r.data.phone || '',
      });
    }).catch(() => {});
    if (superAdmin) {
      loadUsers();
    }
  }, [superAdmin, dispatch]);

  const saveHospital = async (e) => {
    e.preventDefault();
    setSavingHospital(true);
    try {
      const res = await api.patch('/reports/settings/', hospital);
      setHospital(res.data);
      toast.success('Hospital profile saved to database.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save hospital settings.'));
    } finally {
      setSavingHospital(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/auth/profile/', profile);
      dispatch(updateUser(res.data));
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Profile update failed.'));
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password/', pwdForm);
      setPwdForm({ old_password: '', new_password: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Password change failed.'));
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/users/', newUser);
      toast.success('User account created.');
      setUserModal(false);
      setNewUser({ email: '', username: '', password: '', first_name: '', last_name: '', role: 'RECEPTIONIST', phone: '' });
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create user.'));
    }
  };

  const toggleUserActive = async (u) => {
    try {
      await api.patch(`/auth/users/${u.id}/`, { is_active: !u.is_active });
      loadUsers();
      toast.success(`User ${u.is_active ? 'deactivated' : 'activated'}.`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const changeUserRole = async (u, role) => {
    try {
      await api.patch(`/auth/users/${u.id}/`, { role });
      loadUsers();
      toast.success(`Role updated to ${role.replaceAll('_', ' ')}.`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const openPermissions = (u) => {
    const draft = {};
    PERMISSION_MODULES.forEach(({ key }) => {
      draft[key] = {
        can_edit: Boolean(u.custom_permissions?.[key]?.can_edit),
        can_delete: Boolean(u.custom_permissions?.[key]?.can_delete),
      };
    });
    setPermDraft(draft);
    setPermTarget(u);
  };

  const togglePerm = (moduleKey, action) => {
    setPermDraft((prev) => ({
      ...prev,
      [moduleKey]: {
        can_edit: Boolean(prev[moduleKey]?.can_edit),
        can_delete: Boolean(prev[moduleKey]?.can_delete),
        [action]: !prev[moduleKey]?.[action],
      },
    }));
  };

  const setAllPerms = (action, value) => {
    setPermDraft((prev) => {
      const next = {};
      PERMISSION_MODULES.forEach(({ key }) => {
        next[key] = {
          can_edit: action === 'can_edit' || action === 'both' ? value : Boolean(prev[key]?.can_edit),
          can_delete: action === 'can_delete' || action === 'both' ? value : Boolean(prev[key]?.can_delete),
        };
      });
      return next;
    });
  };

  const savePermissions = async () => {
    if (!permTarget) return;
    setSavingPerms(true);
    try {
      await api.patch(`/auth/users/${permTarget.id}/permissions/`, {
        custom_permissions: permDraft,
      });
      toast.success(`Permissions updated for ${permTarget.full_name}.`);
      setPermTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update permissions.'));
    } finally {
      setSavingPerms(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    try {
      await api.delete(`/auth/users/${deleteUserTarget.id}/`);
      toast.success('User deleted.');
      setDeleteUserTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete user.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings & Access Control"
        description="Manage hospital profile, account security, users, and module-level edit/delete permissions"
      />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: 'hospital', label: 'Hospital Profile', icon: Building2 },
          { key: 'profile', label: 'My Account', icon: User },
          { key: 'security', label: 'Security & Password', icon: Lock },
          ...(superAdmin ? [{ key: 'users', label: 'Users & Permissions', icon: Shield }] : []),
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                tab === t.key ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'hospital' && (
        <form onSubmit={saveHospital} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 max-w-4xl">
          {!superAdmin && (
            <div className="px-4 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600">
              <strong className="text-slate-800">Read-Only:</strong> Only Super Admin can modify hospital profile settings.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelCls}>Hospital Name</label><input disabled={!superAdmin} required value={hospital.hospital_name || ''} onChange={(e) => setHospital({ ...hospital, hospital_name: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Tagline</label><input disabled={!superAdmin} value={hospital.tagline || ''} onChange={(e) => setHospital({ ...hospital, tagline: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Registration Number</label><input disabled={!superAdmin} value={hospital.registration_number || ''} onChange={(e) => setHospital({ ...hospital, registration_number: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Primary Phone</label><input disabled={!superAdmin} value={hospital.phone || ''} onChange={(e) => setHospital({ ...hospital, phone: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Emergency Helpline</label><input disabled={!superAdmin} value={hospital.emergency_phone || ''} onChange={(e) => setHospital({ ...hospital, emergency_phone: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Official Email</label><input disabled={!superAdmin} type="email" value={hospital.email || ''} onChange={(e) => setHospital({ ...hospital, email: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Website</label><input disabled={!superAdmin} value={hospital.website || ''} onChange={(e) => setHospital({ ...hospital, website: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>GSTIN</label><input disabled={!superAdmin} value={hospital.gstin || ''} onChange={(e) => setHospital({ ...hospital, gstin: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div><label className={labelCls}>Default Tax (%)</label><input disabled={!superAdmin} type="number" step="0.01" value={hospital.default_tax_percent || '0'} onChange={(e) => setHospital({ ...hospital, default_tax_percent: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Hospital Address</label><textarea disabled={!superAdmin} rows={2} value={hospital.address || ''} onChange={(e) => setHospital({ ...hospital, address: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Invoice Footer Note</label><textarea disabled={!superAdmin} rows={2} value={hospital.invoice_footer || ''} onChange={(e) => setHospital({ ...hospital, invoice_footer: e.target.value })} className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-500`} /></div>
          </div>
          {superAdmin && (
            <div className="flex justify-end">
              <button type="submit" disabled={savingHospital} className={btnPrimary}>
                <Save className="w-4 h-4" /> {savingHospital ? 'Saving...' : 'Save Hospital Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'profile' && (
        <div className="space-y-4 max-w-xl">
          <form onSubmit={saveProfile} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className={labelCls}>First Name</label><input value={profile.first_name} onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Last Name</label><input value={profile.last_name} onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Username</label><input value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Phone</label><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className={inputCls} /></div>
            </div>
            <div><label className={labelCls}>Email (Read-Only)</label><input disabled value={user?.email || ''} className={`${inputCls} bg-slate-100 text-slate-500`} /></div>
            <div className="flex justify-end"><button type="submit" className={btnPrimary}><Save className="w-4 h-4" /> Save Profile</button></div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">My Access Level</p>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge label={(user?.role || 'PATIENT').replaceAll('_', ' ')} variant="bg-blue-50 text-blue-700 ring-blue-200" />
              <Badge label={summarizePermissions(user)} variant="bg-slate-100 text-slate-700 ring-slate-200" />
            </div>
            {!superAdmin && (
              <p className="text-xs text-slate-500 mt-2">
                By default, you can view all hospital data and edit/delete only records you created. Ask Super Admin for additional module permissions.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <form onSubmit={changePassword} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 max-w-md">
          <div><label className={labelCls}>Current Password</label><input type="password" required value={pwdForm.old_password} onChange={(e) => setPwdForm({ ...pwdForm, old_password: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>New Password (min 8 chars)</label><input type="password" required minLength={8} value={pwdForm.new_password} onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end"><button type="submit" className={btnPrimary}>Update Password</button></div>
        </form>
      )}

      {tab === 'users' && superAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Users &amp; Delegated Permissions</h2>
              <p className="text-xs text-slate-500">
                Non-Super Admins can only edit/delete their own records unless you explicitly grant access below.
              </p>
            </div>
            <button onClick={() => setUserModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Add User</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Access Scope</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const targetIsSA = isSuperAdmin(u);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{u.full_name}</p>
                        <p className="text-xs text-slate-500">{u.email} • @{u.username}</p>
                      </td>
                      <td className="px-4 py-3">
                        {u.id === user?.id ? (
                          <Badge label={u.role.replaceAll('_', ' ')} variant="bg-blue-50 text-blue-700 ring-blue-200" />
                        ) : (
                          <select
                            value={u.role}
                            onChange={(e) => changeUserRole(u, e.target.value)}
                            className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {ROLES.map((r) => <option key={r} value={r}>{r.replaceAll('_', ' ')}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          label={summarizePermissions(u)}
                          variant={targetIsSA ? 'bg-blue-50 text-blue-700 ring-blue-200' : 'bg-slate-100 text-slate-700 ring-slate-200'}
                        />
                      </td>
                      <td className="px-4 py-3"><Badge label={u.is_active ? 'Active' : 'Inactive'} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {!targetIsSA && (
                          <button
                            onClick={() => openPermissions(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 mr-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Permissions
                          </button>
                        )}
                        {u.id !== user?.id && (
                          <>
                            <button
                              onClick={() => toggleUserActive(u)}
                              className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-blue-600"
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              onClick={() => setDeleteUserTarget(u)}
                              title="Delete User"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title="Create Staff User Account" size="md">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelCls}>First Name</label><input value={newUser.first_name} onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Last Name</label><input value={newUser.last_name} onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Email *</label><input type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Username *</label><input required value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Phone</label><input value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} className={inputCls} placeholder="+91 98765 43210" /></div>
            <div><label className={labelCls}>Password *</label><input type="password" required minLength={8} value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Role</label>
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className={inputCls}>
                {ROLES.map((r) => <option key={r} value={r}>{r.replaceAll('_', ' ')}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            New users start with <strong>Own Data Only</strong> access. After creating, use the <strong>Permissions</strong> button to grant Edit/Delete access per module.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setUserModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Create Account</button>
          </div>
        </form>
      </Modal>

      {/* Permission Matrix Modal */}
      <Modal
        open={!!permTarget}
        onClose={() => setPermTarget(null)}
        title={permTarget ? `Manage Permissions — ${permTarget.full_name}` : 'Permissions'}
        subtitle={permTarget ? `${permTarget.email} • Unchecked = Own records only` : ''}
        size="lg"
        footer={
          <>
            <button onClick={() => setPermTarget(null)} className={btnSecondary}>Cancel</button>
            <button onClick={savePermissions} disabled={savingPerms} className={btnPrimary}>
              <Save className="w-4 h-4" /> {savingPerms ? 'Saving...' : 'Save Permissions'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAllPerms('can_edit', true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100">
              Grant All Edit
            </button>
            <button type="button" onClick={() => setAllPerms('can_delete', true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100">
              Grant All Delete
            </button>
            <button type="button" onClick={() => setAllPerms('both', false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200">
              Revoke All (Own Data Only)
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Module</th>
                  <th className="px-4 py-2.5 font-semibold text-center">View &amp; Create Own</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Edit Any Record</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Delete Any Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_MODULES.map(({ key, label }) => (
                  <tr key={key} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-800">{label}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-emerald-700 font-semibold">Allowed</td>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(permDraft[key]?.can_edit)}
                        onChange={() => togglePerm(key, 'can_edit')}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(permDraft[key]?.can_delete)}
                        onChange={() => togglePerm(key, 'can_delete')}
                        className="w-4 h-4 accent-rose-600"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteUserTarget}
        onClose={() => setDeleteUserTarget(null)}
        onConfirm={handleDeleteUser}
        title="Delete User Account"
        message={`Delete account ${deleteUserTarget?.email}? Their created records will remain safely in the database.`}
      />
    </div>
  );
}
