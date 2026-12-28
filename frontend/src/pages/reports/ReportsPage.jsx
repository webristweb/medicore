import { useEffect, useState } from 'react';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { Printer, RefreshCw, TrendingUp, Wallet, Package, Users } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, StatCard, btnPrimary, btnSecondary } from '../../components/ui/UI';
import { formatCurrency } from '../../utils/format';

const COLORS = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#64748b'];

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/analytics/');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const counts = data?.counts || {};
  const fin = data?.financials || {};
  const dist = data?.distributions || {};

  const moduleCards = [
    ['Patients', counts.patients],
    ['Doctors', counts.doctors],
    ['Departments', counts.departments],
    ['Appointments', counts.appointments],
    ['OPD Visits', counts.opd],
    ['IPD Admissions', counts.ipd],
    ['EMR Records', counts.medical_records],
    ['Medicines', counts.pharmacy],
    ['Lab Orders', counts.lab],
    ['Radiology Scans', counts.radiology],
    ['Invoices', counts.invoices],
    ['Inventory SKUs', counts.inventory],
    ['Staff Members', counts.staff],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Executive Analytics"
        description="Real-time hospital financials, operational volume, valuations, and demographics"
        badge={loading ? 'Refreshing...' : 'Live Database'}
        actions={
          <>
            <button onClick={loadAnalytics} className={btnSecondary}>
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
            <button onClick={() => window.print()} className={btnPrimary}>
              <Printer className="w-4 h-4" /> Print Report
            </button>
          </>
        }
      />

      {/* Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Collection Rate" value={`${fin.collection_rate ?? 0}%`} subtitle={`Collected ${formatCurrency(fin.total_collected)}`} icon={TrendingUp} color="emerald" />
        <StatCard title="Pending Receivables" value={formatCurrency(fin.total_pending)} subtitle={`Out of ${formatCurrency(fin.total_billed)} billed`} icon={Wallet} color="amber" />
        <StatCard title="Pharmacy + Store Value" value={formatCurrency((fin.pharmacy_valuation || 0) + (fin.inventory_valuation || 0))} subtitle={`Pharma: ${formatCurrency(fin.pharmacy_valuation)}`} icon={Package} color="blue" />
        <StatCard title="Monthly Payroll" value={formatCurrency(fin.monthly_payroll)} subtitle="Active hospital staff" icon={Users} color="violet" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Revenue by Department / Type</h2>
          <p className="text-xs text-slate-500 mb-4">Net billed amount breakdown</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fin.revenue_by_type || []} margin={{ left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <Tooltip formatter={(v) => formatCurrency(v)} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
                <Bar dataKey="value" name="Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Collections by Payment Method</h2>
          <p className="text-xs text-slate-500 mb-4">Paid amount share by channel</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={fin.revenue_by_method || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={95}
                  paddingAngle={3}
                  isAnimationActive={false}
                >
                  {(fin.revenue_by_method || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Appointment Status Breakdown</h2>
          <p className="text-xs text-slate-500 mb-4">Operational funnel efficiency</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dist.appointment_status || []} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="status" tick={{ fontSize: 11 }} width={95} />
                <Tooltip />
                <Bar dataKey="count" name="Bookings" fill="#0ea5e9" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Patient Blood Group Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Useful for blood bank readiness</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dist.blood_groups || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="blood_group" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Patients" fill="#dc2626" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Entity Counts */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-4">Live Module Record Summary</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3">
          {moduleCards.map(([label, val]) => (
            <div key={label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-center">
              <p className="text-[11px] font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-extrabold text-blue-600 mt-1">{val ?? '—'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
