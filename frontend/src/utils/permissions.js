export const PERMISSION_MODULES = [
  { key: 'patients', label: 'Patients' },
  { key: 'doctors', label: 'Doctors & Departments' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'opd', label: 'OPD Queue' },
  { key: 'ipd', label: 'IPD & Beds' },
  { key: 'medical_records', label: 'Medical Records (EMR)' },
  { key: 'pharmacy', label: 'Pharmacy' },
  { key: 'laboratory', label: 'Laboratory' },
  { key: 'radiology', label: 'Radiology' },
  { key: 'billing', label: 'Billing & Invoices' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'staff', label: 'Staff & HR' },
  { key: 'notifications', label: 'Notifications' },
];

export const isSuperAdmin = (user) =>
  Boolean(user?.is_super_admin || user?.is_superuser || user?.role === 'SUPER_ADMIN');

export const hasDelegatedPermission = (user, moduleKey, action) => {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  const mod = user.custom_permissions?.[moduleKey];
  return Boolean(mod && mod[action] === true);
};

export const isRecordOwner = (user, record) => {
  if (!user || !record || record.created_by === null || record.created_by === undefined) {
    return false;
  }
  return Number(record.created_by) === Number(user.id);
};

export const canEditRecord = (user, moduleKey, record) =>
  isSuperAdmin(user) || isRecordOwner(user, record) || hasDelegatedPermission(user, moduleKey, 'can_edit');

export const canDeleteRecord = (user, moduleKey, record) =>
  isSuperAdmin(user) || isRecordOwner(user, record) || hasDelegatedPermission(user, moduleKey, 'can_delete');

export const summarizePermissions = (user) => {
  if (isSuperAdmin(user)) return 'Full Access (Super Admin)';
  const perms = user?.custom_permissions || {};
  let editCount = 0;
  let deleteCount = 0;
  Object.values(perms).forEach((entry) => {
    if (entry?.can_edit) editCount += 1;
    if (entry?.can_delete) deleteCount += 1;
  });
  if (editCount === 0 && deleteCount === 0) return 'Own Data Only';
  return `${editCount} Edit • ${deleteCount} Delete`;
};
