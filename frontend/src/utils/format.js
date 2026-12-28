export const formatCurrency = (amount, symbol = '₹') => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return `${symbol}0`;
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (!err?.response) {
    if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
      return 'Cannot connect to the backend server. Start the Django API server (run start_backend.bat or .\\venv\\Scripts\\python.exe manage.py runserver) and try again.';
    }
    return err?.message || fallback;
  }
  const data = err.response.data;
  if (!data) return fallback;
  if (typeof data === 'string') {
    if (data.includes('ECONNREFUSED') || data.includes('Proxy error')) {
      return 'Backend server is not reachable on port 8000. Please start the Django backend first.';
    }
    return data;
  }
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    const msg = Array.isArray(val) ? val[0] : String(val);
    return `${firstKey.replaceAll('_', ' ')}: ${msg}`;
  }
  return fallback;
};

export const exportToCSV = (filename, rows, columns) => {
  if (!rows || rows.length === 0) return;
  const headers = columns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
  const lines = rows.map((row) =>
    columns
      .map((c) => {
        const val = typeof c.value === 'function' ? c.value(row) : row[c.key] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  const csv = [headers, ...lines].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'MC';

export const STATUS_BADGE_STYLES = {
  // General / Appointments / OPD
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  Confirmed: 'bg-blue-50 text-blue-700 ring-blue-200',
  'Checked-In': 'bg-violet-50 text-violet-700 ring-violet-200',
  'In Consultation': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Waiting: 'bg-amber-50 text-amber-700 ring-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  'No Show': 'bg-slate-100 text-slate-600 ring-slate-200',
  'Referred to IPD': 'bg-purple-50 text-purple-700 ring-purple-200',
  // IPD
  Admitted: 'bg-sky-50 text-sky-700 ring-sky-200',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-300',
  Discharged: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  // Lab / Rad
  'Sample Collected': 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  Processing: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Scheduled: 'bg-blue-50 text-blue-700 ring-blue-200',
  'In Progress': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Routine: 'bg-slate-100 text-slate-700 ring-slate-200',
  Urgent: 'bg-amber-50 text-amber-700 ring-amber-200',
  STAT: 'bg-rose-50 text-rose-700 ring-rose-300',
  // Billing
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Partial: 'bg-amber-50 text-amber-700 ring-amber-200',
  // Stock
  'In Stock': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Low Stock': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Out of Stock': 'bg-rose-50 text-rose-700 ring-rose-300',
  'Expiring Soon': 'bg-orange-50 text-orange-700 ring-orange-200',
  Expired: 'bg-red-100 text-red-800 ring-red-300',
  // Staff
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'On Leave': 'bg-amber-50 text-amber-700 ring-amber-200',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-200',
  // Priority
  Low: 'bg-slate-100 text-slate-600 ring-slate-200',
  Normal: 'bg-blue-50 text-blue-700 ring-blue-200',
  High: 'bg-amber-50 text-amber-700 ring-amber-200',
};
