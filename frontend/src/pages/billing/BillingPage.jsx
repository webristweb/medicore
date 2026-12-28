import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Plus, Search, Trash2, Edit3, Receipt, Download,
  Printer, IndianRupee, CheckCircle2, Clock, Wallet
} from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import {
  AccessNotice, Badge, EmptyState, PageHeader, StatCard, TableSkeleton,
  btnPrimary, btnSecondary, inputCls, labelCls
} from '../../components/ui/UI';
import { exportToCSV, extractErrorMessage, formatCurrency, formatDate } from '../../utils/format';
import { canDeleteRecord, canEditRecord } from '../../utils/permissions';

const METHODS = ['UPI', 'Cash', 'Card', 'Bank Transfer', 'Insurance'];
const TYPES = ['OPD', 'IPD', 'Pharmacy', 'Laboratory', 'Radiology', 'Consultation', 'Other'];
const EMPTY_FORM = {
  patient: '', invoice_type: 'OPD', service_description: '',
  amount: '', discount: '0', tax: '0', paid_amount: '0',
  payment_method: 'UPI', status: 'Pending', notes: '',
};

export default function BillingPage() {
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [payTarget, setPayTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');

  const [printTarget, setPrintTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const { user } = useSelector((state) => state.auth);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const [iRes, pRes] = await Promise.all([
        api.get(`/billing/?${params.toString()}`),
        api.get('/patients/'),
      ]);
      setInvoices(iRes.data);
      setPatients(pRes.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load invoices.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchData, 180);
    return () => clearTimeout(t);
  }, [search, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      amount: form.amount || '0',
      discount: form.discount === '' ? '0' : form.discount,
      tax: form.tax === '' ? '0' : form.tax,
      paid_amount: form.paid_amount === '' ? '0' : form.paid_amount,
    };
    try {
      if (editing) {
        await api.patch(`/billing/${editing.id}/`, payload);
        toast.success('Invoice updated.');
      } else {
        await api.post('/billing/', payload);
        toast.success('Invoice generated!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save invoice.'));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      await api.post(`/billing/${payTarget.id}/record_payment/`, {
        amount: payAmount,
        payment_method: payMethod,
      });
      toast.success('Payment recorded successfully!');
      setPayTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Payment failed.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/billing/${deleteTarget.id}/`);
      toast.success('Invoice deleted.');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const totalBilled = invoices.reduce((s, i) => s + Number(i.net_amount || 0), 0);
  const totalCollected = invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
  const totalDue = invoices.reduce((s, i) => s + Number(i.due_amount || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Billing & Invoices"
        description="OPD/IPD invoicing, partial payment collection, and printable GST-ready receipts"
        actions={
          <>
            <button
              onClick={() => {
                exportToCSV('medicore-invoices', invoices, [
                  { label: 'Invoice ID', key: 'invoice_id' }, { label: 'Patient', key: 'patient_name' },
                  { label: 'Type', key: 'invoice_type' }, { label: 'Service', key: 'service_description' },
                  { label: 'Net Amount', key: 'net_amount' }, { label: 'Paid', key: 'paid_amount' },
                  { label: 'Due', key: 'due_amount' }, { label: 'Method', key: 'payment_method' },
                  { label: 'Status', key: 'status' },
                ]);
                toast.info('Invoices exported to CSV.');
              }}
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => { setEditing(null); setForm(EMPTY_FORM); setModalOpen(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Create Invoice
            </button>
          </>
        }
      />

      <AccessNotice user={user} moduleKey="billing" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Billed" value={formatCurrency(totalBilled)} icon={Receipt} color="blue" />
        <StatCard title="Collected" value={formatCurrency(totalCollected)} icon={CheckCircle2} color="emerald" />
        <StatCard title="Outstanding Due" value={formatCurrency(totalDue)} icon={Clock} color="amber" />
        <StatCard title="Invoices Count" value={invoices.length} icon={Wallet} color="violet" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice ID, patient, service..." className={`${inputCls} pl-10`} />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl">
            <option value="">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Service / Type</th>
                <th className="px-4 py-3 font-semibold">Net Amount</th>
                <th className="px-4 py-3 font-semibold">Paid / Due</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={6} cols={8} />
              ) : invoices.length === 0 ? (
                <tr><td colSpan={8}><EmptyState icon={Receipt} title="No invoices found" /></td></tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-blue-600">{inv.invoice_id}</p>
                      <p className="text-[11px] text-slate-400">{formatDate(inv.created_at)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{inv.patient_name}</p>
                      <p className="text-[11px] text-slate-400">{inv.patient_code}</p>
                    </td>
                    <td className="px-4 py-3 max-w-[220px]">
                      <p className="font-medium text-slate-800 truncate">{inv.service_description}</p>
                      <p className="text-[11px] text-slate-400">{inv.invoice_type}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">{formatCurrency(inv.net_amount)}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-emerald-700">Paid: {formatCurrency(inv.paid_amount)}</p>
                      {Number(inv.due_amount) > 0 && <p className="text-rose-600 font-semibold">Due: {formatCurrency(inv.due_amount)}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{inv.payment_method}</td>
                    <td className="px-4 py-3"><Badge label={inv.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {inv.status !== 'Paid' && canEditRecord(user, 'billing', inv) && (
                        <button
                          onClick={() => { setPayTarget(inv); setPayAmount(String(inv.due_amount)); setPayMethod(inv.payment_method); }}
                          title="Record Payment"
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                        >
                          <IndianRupee className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => setPrintTarget(inv)} title="Print Receipt" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50">
                        <Printer className="w-4 h-4" />
                      </button>
                      {canEditRecord(user, 'billing', inv) && (
                        <button onClick={() => { setEditing(inv); setForm({ ...inv }); setModalOpen(true); }} className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteRecord(user, 'billing', inv) && (
                        <button onClick={() => setDeleteTarget(inv)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Invoice Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Invoice — ${editing.invoice_id}` : 'Create New Invoice'} size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Patient *</label>
              <select required value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} className={inputCls}>
                <option value="">Select Patient</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_id})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Category / Type</label>
              <select value={form.invoice_type} onChange={(e) => setForm({ ...form, invoice_type: e.target.value })} className={inputCls}>
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>Service Description *</label><input required value={form.service_description} onChange={(e) => setForm({ ...form, service_description: e.target.value })} className={inputCls} placeholder="e.g. Cardiology Consultation & ECG" /></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className={labelCls}>Subtotal (₹) *</label><input type="number" step="0.01" min={0} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Discount (₹)</label><input type="number" step="0.01" min={0} value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Tax (₹)</label><input type="number" step="0.01" min={0} value={form.tax} onChange={(e) => setForm({ ...form, tax: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Paid Now (₹)</label><input type="number" step="0.01" min={0} value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Payment Method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className={inputCls}>
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                <option>Pending</option><option>Partial</option><option>Paid</option>
              </select>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 flex justify-between text-sm">
            <span className="font-medium text-blue-800">Estimated Net Payable</span>
            <strong className="text-blue-900">
              {formatCurrency(Math.max(0, Number(form.amount || 0) - Number(form.discount || 0) + Number(form.tax || 0)))}
            </strong>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Update Invoice' : 'Generate Invoice'}</button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Record Payment — ${payTarget?.invoice_id}`}
        subtitle={`Patient: ${payTarget?.patient_name} • Remaining due: ${formatCurrency(payTarget?.due_amount)}`}
        size="sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className={labelCls}>Payment Amount (₹)</label>
            <input type="number" step="0.01" min={1} max={payTarget?.due_amount} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Payment Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={inputCls}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setPayTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">
              <CheckCircle2 className="w-4 h-4" /> Confirm Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice Receipt */}
      <Modal
        open={!!printTarget}
        onClose={() => setPrintTarget(null)}
        title="Hospital Invoice Receipt"
        size="md"
        footer={<><button onClick={() => setPrintTarget(null)} className={btnSecondary}>Close</button><button onClick={() => window.print()} className={btnPrimary}><Printer className="w-4 h-4" /> Print Invoice</button></>}
      >
        {printTarget && (
          <div className="print-sheet border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">MediCore Multi-Specialty Hospital</h3>
                <p className="text-slate-500">Sector 14, Healthcare Avenue, Navi Mumbai</p>
                <p className="text-slate-400">GSTIN: 27AABCM1234A1Z5 • Ph: +91 98765 43210</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-extrabold text-blue-700">{printTarget.invoice_id}</p>
                <p className="text-slate-500">{formatDate(printTarget.created_at)}</p>
                <div className="mt-1"><Badge label={printTarget.status} /></div>
              </div>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg grid grid-cols-2 gap-2">
              <div><strong>Billed To:</strong> {printTarget.patient_name}</div>
              <div><strong>Patient ID:</strong> {printTarget.patient_code}</div>
              <div><strong>Payment Method:</strong> {printTarget.payment_method}</div>
              <div><strong>Category:</strong> {printTarget.invoice_type}</div>
            </div>
            <table className="w-full text-left border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-100">
                <tr><th className="p-2.5">Description</th><th className="p-2.5 text-right">Amount</th></tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200">
                  <td className="p-2.5 font-medium">{printTarget.service_description}</td>
                  <td className="p-2.5 text-right">{formatCurrency(printTarget.amount)}</td>
                </tr>
              </tbody>
            </table>
            <div className="ml-auto max-w-[220px] space-y-1">
              <div className="flex justify-between"><span className="text-slate-500">Discount:</span><span>- {formatCurrency(printTarget.discount)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Tax / GST:</span><span>+ {formatCurrency(printTarget.tax)}</span></div>
              <div className="flex justify-between font-bold text-sm border-t border-slate-200 pt-1.5"><span>Net Total:</span><span>{formatCurrency(printTarget.net_amount)}</span></div>
              <div className="flex justify-between text-emerald-700 font-semibold"><span>Amount Paid:</span><span>{formatCurrency(printTarget.paid_amount)}</span></div>
              <div className="flex justify-between text-rose-600 font-semibold"><span>Balance Due:</span><span>{formatCurrency(printTarget.due_amount)}</span></div>
            </div>
            <p className="text-[10px] text-center text-slate-400 border-t border-dashed border-slate-200 pt-3">
              Thank you for choosing MediCore Hospital. This is a computer-generated receipt.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message={`Delete invoice ${deleteTarget?.invoice_id}?`} />
    </div>
  );
}
