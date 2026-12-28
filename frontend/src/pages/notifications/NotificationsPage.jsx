import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Check, ExternalLink } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { AccessNotice, Badge, EmptyState, PageHeader, btnPrimary, btnSecondary } from '../../components/ui/UI';
import { extractErrorMessage, formatDateTime } from '../../utils/format';
import { canDeleteRecord, canEditRecord, hasDelegatedPermission } from '../../utils/permissions';

const CATEGORIES = ['', 'Appointment', 'IPD', 'Lab', 'Radiology', 'Inventory', 'Billing', 'System'];

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (catFilter) params.set('category', catFilter);
      if (unreadOnly) params.set('is_read', 'false');
      const res = await api.get(`/notifications/?${params.toString()}`);
      setItems(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [catFilter, unreadOnly]);

  const markRead = async (id) => {
    try {
      await api.post(`/notifications/${id}/mark_read/`);
      fetchData();
    } catch {
      // silent
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/mark_all_read/');
      toast.success('All notifications marked as read.');
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteNotif = async (id) => {
    try {
      await api.delete(`/notifications/${id}/`);
      toast.success('Notification removed.');
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications Center"
        description="Clinical alerts, stock warnings, lab completion notices, and system updates"
        badge={`${unreadCount} unread`}
        actions={
          <>
            <button onClick={() => setUnreadOnly(!unreadOnly)} className={btnSecondary}>
              {unreadOnly ? 'Show All' : 'Unread Only'}
            </button>
            {hasDelegatedPermission(user, 'notifications', 'can_edit') && (
              <button onClick={markAllRead} className={btnPrimary}>
                <CheckCheck className="w-4 h-4" /> Mark All Read
              </button>
            )}
          </>
        }
      />

      <AccessNotice user={user} moduleKey="notifications" />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c || 'all'}
            onClick={() => setCatFilter(c)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              catFilter === c ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {c || 'All Categories'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading alerts...</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up!" description="No notifications match your current filters." />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                !n.is_read ? 'bg-blue-50/40' : 'hover:bg-slate-50/60'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-2.5 h-2.5 rounded-full mt-2 shrink-0 ${
                    n.priority === 'Critical'
                      ? 'bg-rose-500'
                      : n.priority === 'High'
                      ? 'bg-amber-500'
                      : !n.is_read
                      ? 'bg-blue-600'
                      : 'bg-slate-300'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <Badge label={n.priority} />
                    <Badge label={n.category} variant="bg-slate-100 text-slate-600 ring-slate-200" />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {n.link && (
                  <button
                    onClick={() => { if (!n.is_read) markRead(n.id); navigate(n.link); }}
                    className="p-2 rounded-xl text-blue-600 hover:bg-blue-100/70 transition"
                    title="Open module"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                )}
                {!n.is_read && canEditRecord(user, 'notifications', n) && (
                  <button onClick={() => markRead(n.id)} className="p-2 rounded-xl text-emerald-600 hover:bg-emerald-50 transition" title="Mark read">
                    <Check className="w-4 h-4" />
                  </button>
                )}
                {canDeleteRecord(user, 'notifications', n) && (
                  <button onClick={() => deleteNotif(n.id)} className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
