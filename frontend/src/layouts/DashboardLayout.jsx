import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Stethoscope, Calendar, Activity,
  BedDouble, FileHeart, Pill, FlaskConical, ScanLine, Receipt,
  Package, UserCog, BarChart3, Bell, Settings, LogOut,
  Search, Menu, X, ShieldCheck, CheckCheck, ChevronRight
} from 'lucide-react';
import { logout, updateUser } from '../store/authSlice';
import api from '../services/api';
import { formatDateTime, getInitials } from '../utils/format';
import { hasDelegatedPermission } from '../utils/permissions';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { label: 'Reports & Analytics', path: '/reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Clinical Care',
    items: [
      { label: 'Patients', path: '/patients', icon: Users },
      { label: 'Doctors & Depts', path: '/doctors', icon: Stethoscope },
      { label: 'Appointments', path: '/appointments', icon: Calendar },
      { label: 'OPD Queue', path: '/opd', icon: Activity },
      { label: 'IPD & Beds', path: '/ipd', icon: BedDouble },
      { label: 'Medical Records', path: '/medical-records', icon: FileHeart },
    ],
  },
  {
    label: 'Diagnostics & Pharmacy',
    items: [
      { label: 'Pharmacy', path: '/pharmacy', icon: Pill },
      { label: 'Laboratory', path: '/laboratory', icon: FlaskConical },
      { label: 'Radiology', path: '/radiology', icon: ScanLine },
    ],
  },
  {
    label: 'Operations & Admin',
    items: [
      { label: 'Billing & Invoices', path: '/billing', icon: Receipt },
      { label: 'Inventory', path: '/inventory', icon: Package },
      { label: 'Staff & HR', path: '/staff', icon: UserCog },
      { label: 'Notifications', path: '/notifications', icon: Bell },
      { label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

export default function DashboardLayout({ children }) {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState({
    patients: [], doctors: [], appointments: [], medicines: [],
  });
  const [searching, setSearching] = useState(false);

  const notifRef = useRef(null);
  const searchRef = useRef(null);

  const fetchNotifications = async () => {
    try {
      const [countRes, listRes] = await Promise.all([
        api.get('/notifications/unread_count/'),
        api.get('/notifications/'),
      ]);
      setUnreadCount(countRes.data.unread_count || 0);
      setNotifications((listRes.data || []).slice(0, 6));
    } catch {
      // silent
    }
  };

  useEffect(() => {
    // Sync latest role & delegated permissions from backend so Super Admin changes apply immediately
    api.get('/auth/profile/')
      .then((res) => dispatch(updateUser(res.data)))
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 45000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults({ patients: [], doctors: [], appointments: [], medicines: [] });
      return;
    }
    const handle = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get(`/reports/search/?q=${encodeURIComponent(q)}`);
        setSearchResults(res.data);
        setSearchOpen(true);
      } catch {
        // silent
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/mark_all_read/');
      fetchNotifications();
    } catch {
      // silent
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const totalHits =
    searchResults.patients.length +
    searchResults.doctors.length +
    searchResults.appointments.length +
    searchResults.medicines.length;

  const displayName =
    user?.full_name ||
    `${user?.first_name || ''} ${user?.last_name || ''}`.trim() ||
    user?.username ||
    user?.email ||
    'Administrator';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none border-r border-slate-800">
      {/* Brand */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 shrink-0">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white block leading-none">
              Medi<span className="text-blue-400">Core</span>
            </span>
            <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase">
              Hospital HMS
            </span>
          </div>
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto sidebar-scroll py-4 px-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] font-medium ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.path === '/notifications' && unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white leading-none">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User & Logout */}
      <div className="p-3 border-t border-slate-800 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-slate-800/70">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{displayName}</p>
            <p className="text-[10px] font-medium text-slate-400 truncate">
              {(user?.role || 'SUPER_ADMIN').replaceAll('_', ' ')}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-slate-800"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6f9] text-slate-800">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full shadow-xl z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Solid Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between gap-3 px-4 sm:px-6 sticky top-0 z-30 shrink-0 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Working Global Search */}
            <div ref={searchRef} className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => searchQuery.trim().length >= 2 && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patients, doctors, medicines..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {searchOpen && (
                <div className="absolute top-11 left-0 right-0 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-50 max-h-[70vh] overflow-y-auto">
                  {searching ? (
                    <div className="p-4 text-center text-xs text-slate-500">Searching...</div>
                  ) : totalHits === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500">
                      No matches found for &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.patients.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Patients
                          </p>
                          {searchResults.patients.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => { navigate('/patients'); setSearchOpen(false); setSearchQuery(''); }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">{p.full_name}</p>
                                <p className="text-xs text-slate-500">{p.patient_id} • {p.phone}</p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.doctors.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Doctors
                          </p>
                          {searchResults.doctors.map((d) => (
                            <button
                              key={d.id}
                              onClick={() => { navigate('/doctors'); setSearchOpen(false); setSearchQuery(''); }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">Dr. {d.full_name}</p>
                                <p className="text-xs text-slate-500">{d.doctor_id} • {d.specialization}</p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.appointments.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Appointments
                          </p>
                          {searchResults.appointments.map((a) => (
                            <button
                              key={a.id}
                              onClick={() => { navigate('/appointments'); setSearchOpen(false); setSearchQuery(''); }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">{a.appointment_id} — {a.patient__full_name}</p>
                                <p className="text-xs text-slate-500">Dr. {a.doctor__full_name} • {a.appointment_date}</p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.medicines.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Medicines
                          </p>
                          {searchResults.medicines.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => { navigate('/pharmacy'); setSearchOpen(false); setSearchQuery(''); }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-left text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">{m.name}</p>
                                <p className="text-xs text-slate-500">{m.category} • Stock: {m.stock_quantity}</p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div ref={notifRef} className="relative">
              <button
                onClick={() => { setNotifOpen(!notifOpen); fetchNotifications(); }}
                className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
                      <p className="text-[11px] text-slate-500">{unreadCount} unread alerts</p>
                    </div>
                    {unreadCount > 0 && hasDelegatedPermission(user, 'notifications', 'can_edit') && (
                      <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">All caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.is_read && hasDelegatedPermission(user, 'notifications', 'can_edit')) {
                              await api.post(`/notifications/${n.id}/mark_read/`).catch(() => {});
                              fetchNotifications();
                            }
                            if (n.link) navigate(n.link);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 ${!n.is_read ? 'bg-blue-50/40' : ''}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                                n.priority === 'Critical'
                                  ? 'bg-rose-500'
                                  : n.priority === 'High'
                                  ? 'bg-amber-500'
                                  : !n.is_read
                                  ? 'bg-blue-600'
                                  : 'bg-slate-300'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900 truncate">{n.title}</p>
                              <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{n.message}</p>
                              <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    onClick={() => { navigate('/notifications'); setNotifOpen(false); }}
                    className="w-full py-2.5 text-xs font-semibold text-center text-blue-600 hover:bg-slate-50 border-t border-slate-200"
                  >
                    View all notifications
                  </button>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900 leading-tight">{displayName}</p>
                <p className="text-[11px] font-medium text-slate-500 leading-tight">
                  {(user?.role || 'SUPER_ADMIN').replaceAll('_', ' ')}
                </p>
              </div>
              <button
                onClick={() => navigate('/settings')}
                className="w-9 h-9 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center hover:bg-slate-800"
              >
                {getInitials(displayName)}
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 sm:p-6 flex-1">{children}</main>
      </div>
    </div>
  );
}
