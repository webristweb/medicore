import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Stethoscope, Calendar, BedDouble, IndianRupee,
  FlaskConical, AlertTriangle, Plus, ArrowRight, RefreshCw,
  Clock, Activity, ShieldAlert, TrendingUp
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import api from '../../services/api';
import { Badge, PageHeader, StatCard, btnPrimary, btnSecondary } from '../../components/ui/UI';
import { formatCurrency, formatDate } from '../../utils/format';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/dashboard/');
      setData(res.data);
    } catch (err) {
      console.error('Dashboard load failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api.get('/reports/dashboard/')
      .then((res) => { if (active) setData(res.data); })
      .catch((err) => console.error('Dashboard load failed:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const kpis = data?.kpis || {};
  const trend = data?.monthly_trend || [];
  const wards = data?.ward_occupancy || [];
  const depts = data?.department_distribution || [];
  const recentApts = data?.recent_appointments || [];
  const alerts = data?.alerts || { low_stock_medicines: [], expiring_medicines: [], low_stock_inventory: [] };

  const totalAlertItems =
    (alerts.low_stock_medicines?.length || 0) +
    (alerts.expiring_medicines?.length || 0) +
    (alerts.low_stock_inventory?.length || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Overview"
        description="Live summary of patients, appointments, beds, diagnostics, and revenue"
        badge={loading ? 'Loading...' : 'Live'}
        actions={
          <>
            <button onClick={fetchDashboard} className={btnSecondary}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
            <button onClick={() => navigate('/appointments')} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Book Appointment
            </button>
          </>
        }
      />

      {/* Simple Clean Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Register Patient', path: '/patients', icon: Users, tone: 'bg-blue-50 text-blue-700' },
          { label: 'New OPD Token', path: '/opd', icon: Activity, tone: 'bg-cyan-50 text-cyan-700' },
          { label: 'Admit to IPD', path: '/ipd', icon: BedDouble, tone: 'bg-indigo-50 text-indigo-700' },
          { label: 'Create Invoice', path: '/billing', icon: IndianRupee, tone: 'bg-emerald-50 text-emerald-700' },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.label}
              onClick={() => navigate(q.path)}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-left"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 min-w-0">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${q.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{q.label}</span>
              </span>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Patients"
          value={kpis.total_patients ?? '—'}
          subtitle={`${kpis.opd_waiting ?? 0} waiting in OPD queue`}
          icon={Users}
          color="blue"
        />
        <StatCard
          title="Active Doctors"
          value={kpis.active_doctors ?? '—'}
          subtitle={`Across ${kpis.total_departments ?? 0} departments`}
          icon={Stethoscope}
          color="emerald"
        />
        <StatCard
          title="Today's Appointments"
          value={kpis.todays_appointments ?? '—'}
          subtitle={`${kpis.pending_appointments ?? 0} upcoming / active`}
          icon={Calendar}
          color="amber"
        />
        <StatCard
          title="Bed Occupancy"
          value={`${kpis.bed_occupancy_pct ?? 0}%`}
          subtitle={`${kpis.active_ipd ?? 0}/${kpis.total_beds ?? 0} occupied • ${kpis.critical_ipd ?? 0} critical`}
          icon={BedDouble}
          color="violet"
        />
        <StatCard
          title="Revenue Collected"
          value={formatCurrency(kpis.total_collected)}
          subtitle={`Pending dues: ${formatCurrency(kpis.total_due)}`}
          icon={IndianRupee}
          color="cyan"
        />
        <StatCard
          title="Diagnostics & Alerts"
          value={(kpis.pending_labs ?? 0) + (kpis.pending_radiology ?? 0)}
          subtitle={`${kpis.pending_labs ?? 0} labs • ${kpis.pending_radiology ?? 0} scans • ${kpis.low_stock_count ?? 0} low stock`}
          icon={FlaskConical}
          color="rose"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Patient Flow (Last 6 Months)</h2>
              <p className="text-xs text-slate-500">Monthly OPD visits vs IPD admissions</p>
            </div>
            <Activity className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-68">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 5, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="opd" name="OPD Visits" fill="#2563eb" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="ipd" name="IPD Admissions" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Revenue Trend</h2>
              <p className="text-xs text-slate-500">Collected payments over last 6 months</p>
            </div>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-68">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 5, right: 8, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                />
                <Tooltip
                  formatter={(v) => [formatCurrency(v), 'Collected']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="#d1fae5"
                  fillOpacity={0.5}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Ward Occupancy + Departments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Ward & Bed Occupancy</h2>
              <p className="text-xs text-slate-500">Inpatient capacity across hospital wards</p>
            </div>
            <button onClick={() => navigate('/ipd')} className="text-xs font-semibold text-blue-600 hover:underline">
              Open Bed Board
            </button>
          </div>
          {wards.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No ward data available.</p>
          ) : (
            <div className="space-y-4">
              {wards.map((w) => {
                const barColor =
                  w.percent >= 80 ? 'bg-rose-500' : w.percent >= 50 ? 'bg-amber-500' : 'bg-blue-600';
                return (
                  <div key={w.ward}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-semibold text-slate-800">{w.ward}</span>
                      <span className="text-xs text-slate-500">
                        <strong className="text-slate-900">{w.occupied}</strong>/{w.total} beds ({w.available} free)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.min(100, w.percent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Department Workload</h2>
              <p className="text-xs text-slate-500">Active doctors & appointments per specialty</p>
            </div>
            <button onClick={() => navigate('/doctors')} className="text-xs font-semibold text-blue-600 hover:underline">
              Manage
            </button>
          </div>
          {depts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No departments configured yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {depts.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{d.name}</p>
                    <p className="text-xs text-slate-500">{d.doctors_count} Doctors</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-xs font-semibold shrink-0">
                    {d.appointments_count} apts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Appointments</h2>
              <p className="text-xs text-slate-500">Latest scheduled consultations</p>
            </div>
            <button onClick={() => navigate('/appointments')} className="text-xs font-semibold text-blue-600 hover:underline">
              View All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Token</th>
                  <th className="px-4 py-3 font-semibold">Patient</th>
                  <th className="px-4 py-3 font-semibold">Doctor</th>
                  <th className="px-4 py-3 font-semibold">Slot</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                      No appointments yet.
                    </td>
                  </tr>
                ) : (
                  recentApts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-blue-700">#{a.token_number}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{a.patient__full_name}</p>
                        <p className="text-[11px] text-slate-400">{a.appointment_id}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">Dr. {a.doctor__full_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDate(a.appointment_date)} • {a.time_slot}
                        </span>
                      </td>
                      <td className="px-4 py-3"><Badge label={a.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">Stock & Expiry Alerts</h2>
            </div>
            <Badge
              label={`${totalAlertItems} items`}
              variant={totalAlertItems > 0 ? 'bg-amber-50 text-amber-700 ring-amber-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}
            />
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {totalAlertItems === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                All pharmacy & hospital supplies are healthy.
              </p>
            ) : (
              <>
                {alerts.expiring_medicines.map((m) => (
                  <button
                    key={`exp-${m.id}`}
                    onClick={() => navigate('/pharmacy')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-rose-50/60 border border-rose-200 hover:bg-rose-50 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-rose-900 truncate">{m.name}</p>
                      <p className="text-[11px] text-rose-700">
                        {m.is_expired ? 'Expired' : 'Expiring'}: {formatDate(m.expiry_date)}
                      </p>
                    </div>
                    <Badge label={m.is_expired ? 'Expired' : 'Expiring Soon'} />
                  </button>
                ))}
                {alerts.low_stock_medicines.map((m) => (
                  <button
                    key={`med-${m.id}`}
                    onClick={() => navigate('/pharmacy')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-amber-50/60 border border-amber-200 hover:bg-amber-50 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-amber-900 truncate">{m.name}</p>
                      <p className="text-[11px] text-amber-700">
                        Batch {m.batch_number} • Reorder at {m.reorder_level}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-amber-800 shrink-0">
                      {m.stock_quantity} left
                    </span>
                  </button>
                ))}
                {alerts.low_stock_inventory.map((i) => (
                  <button
                    key={`inv-${i.id}`}
                    onClick={() => navigate('/inventory')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate">{i.name}</p>
                        <p className="text-[11px] text-slate-500">Reorder level: {i.reorder_level}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-700 shrink-0">
                      {i.quantity} {i.unit}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
