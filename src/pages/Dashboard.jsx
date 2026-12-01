import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAll } from '../api';
import {
  CardSkeleton,
  PageHeader,
  PrimaryButton,
  StatusBadge,
  formatMoney,
  parseMoney,
  useToast,
} from '../components/ui';

function StatCard({ label, value, sub, icon, delay }) {
  return (
    <div
      className="rise rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-shadow hover:shadow-[0_4px_16px_-6px_rgba(15,23,42,0.12)]"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <p className="mt-1.5 text-[26px] font-bold leading-none tracking-tight text-slate-900">{value}</p>
          {sub && <p className="mt-2 text-xs text-slate-400">{sub}</p>}
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            {icon}
          </svg>
        </span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [c, i] = await Promise.all([fetchAll('/clients'), fetchAll('/invoices')]);
        setClients(c);
        setInvoices(i);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totalBilled = invoices.reduce((s, inv) => s + parseMoney(inv.total_ammount), 0);
  const paidTotal = invoices
    .filter((i) => i.status === 'paid')
    .reduce((s, inv) => s + parseMoney(inv.total_ammount), 0);
  const outstanding = invoices
    .filter((i) => i.status === 'sent' || i.status === 'overdue')
    .reduce((s, inv) => s + parseMoney(inv.total_ammount), 0);
  const overdueCount = invoices.filter((i) => i.status === 'overdue').length;
  const recent = [...invoices].sort((a, b) => b.id - a.id).slice(0, 5);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="An overview of your clients and billing."
        action={
          <Link to="/invoices/new">
            <PrimaryButton>+ New invoice</PrimaryButton>
          </Link>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total clients"
              value={clients.length}
              sub="People and companies you bill"
              delay={0}
              icon={<path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />}
            />
            <StatCard
              label="Invoices issued"
              value={invoices.length}
              sub={`${formatMoney(totalBilled)} billed in total`}
              delay={60}
              icon={
                <path
                  fillRule="evenodd"
                  d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z"
                  clipRule="evenodd"
                />
              }
            />
            <StatCard
              label="Collected"
              value={formatMoney(paidTotal)}
              sub="From paid invoices"
              delay={120}
              icon={
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              }
            />
            <StatCard
              label="Outstanding"
              value={formatMoney(outstanding)}
              sub={overdueCount ? `${overdueCount} overdue invoice${overdueCount > 1 ? 's' : ''}` : 'Nothing overdue'}
              delay={180}
              icon={
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                  clipRule="evenodd"
                />
              }
            />
          </div>

          <div className="rise mt-6 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]" style={{ animationDelay: '220ms' }}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-800">Recent invoices</h2>
              <Link to="/invoices" className="text-[13px] font-semibold text-indigo-600 transition hover:text-indigo-700">
                View all →
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-400">
                No invoices yet. Create your first one to get started.
              </p>
            ) : (
              <ul className="divide-y divide-slate-50">
                {recent.map((inv) => (
                  <li key={inv.id}>
                    <Link
                      to={`/invoices/${inv.id}`}
                      className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50"
                    >
                      <span className="w-20 shrink-0 text-[13px] font-semibold text-slate-500">{inv.invoice_number}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                        {inv.title || inv.client?.name || 'Invoice'}
                      </span>
                      <StatusBadge status={inv.status} />
                      <span className="w-24 shrink-0 text-right text-sm font-semibold text-slate-800">
                        {formatMoney(inv.total_ammount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
