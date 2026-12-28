import { STATUS_BADGE_STYLES } from '../../utils/format';

export function Badge({ label, variant, className = '' }) {
  const style =
    variant ||
    STATUS_BADGE_STYLES[label] ||
    'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset whitespace-nowrap ${style} ${className}`}
    >
      {label || '—'}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, color = 'blue', trend }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    violet: 'bg-violet-50 text-violet-700',
    cyan: 'bg-cyan-50 text-cyan-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 truncate">
            {title}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 tracking-tight">
            {value}
          </p>
          {(subtitle || trend) && (
            <div className="flex items-center gap-2 mt-1.5">
              {trend && (
                <span className="text-xs font-semibold text-emerald-600">{trend}</span>
              )}
              {subtitle && (
                <span className="text-xs text-slate-500 truncate">{subtitle}</span>
              )}
            </div>
          )}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tones[color] || tones.blue}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions, badge }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 no-print">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          {badge && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
              {badge}
            </span>
          )}
        </div>
        {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title = 'No records found', description, action }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-4 py-3.5">
              <div className="h-3.5 bg-slate-100 rounded w-3/4" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function AccessNotice({ user, moduleKey }) {
  if (!user || user.is_super_admin || user.is_superuser || user.role === 'SUPER_ADMIN') {
    return null;
  }
  const mod = user.custom_permissions?.[moduleKey];
  if (mod?.can_edit && mod?.can_delete) return null;

  let text = 'View all records. You can edit or delete only your own records unless granted access by Super Admin.';
  if (mod?.can_edit && !mod?.can_delete) {
    text = 'Super Admin granted Edit access for this module. You can delete only your own records.';
  } else if (!mod?.can_edit && mod?.can_delete) {
    text = 'Super Admin granted Delete access for this module. You can edit only your own records.';
  }

  return (
    <div className="px-4 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600 no-print">
      <strong className="text-slate-800">Access Policy:</strong> {text}
    </div>
  );
}

export const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600';

export const labelCls = 'block text-xs font-semibold text-slate-700 mb-1';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 disabled:opacity-60';
