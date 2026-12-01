import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import {
  EmptyState,
  PageHeader,
  Pager,
  PrimaryButton,
  StatusBadge,
  TableSkeleton,
  formatMoney,
  inputCls,
  useToast,
} from '../components/ui';

const STATUS_FILTERS = [
  { label: 'All statuses', value: '' },
  { label: 'Draft', value: 'draft' },
  { label: 'Sent', value: 'sent' },
  { label: 'Paid', value: 'paid' },
  { label: 'Overdue', value: 'overdue' },
];

export default function Invoices() {
  const toast = useToast();
  const [invoices, setInvoices] = useState([]);
  const [links, setLinks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paging, setPaging] = useState(false);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const searchTimer = useRef(null);

  const buildPath = useCallback((st, q) => {
    const params = new URLSearchParams();
    if (st) params.set('status', st);
    if (q) params.set('search', q);
    const qs = params.toString();
    return qs ? `/invoices?${qs}` : '/invoices';
  }, []);

  const load = useCallback(
    async (path) => {
      const res = await api(path);
      setInvoices(res.data || []);
      setLinks(res.links || null);
    },
    []
  );

  useEffect(() => {
    (async () => {
      try {
        await load('/invoices');
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [load]);

  const reload = async (st, q) => {
    setPaging(true);
    try {
      await load(buildPath(st, q));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPaging(false);
    }
  };

  const onStatus = (value) => {
    setStatus(value);
    reload(value, search);
  };

  // Backend supports ?search= (number / title / client name) and ?status=.
  const onSearch = (value) => {
    setSearch(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => reload(status, value), 350);
  };

  const paginate = async (url) => {
    setPaging(true);
    try {
      await load(url.replace(/^.*\/api/, ''));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPaging(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle="Track what you have billed and what is still owed."
        action={
          <Link to="/invoices/new">
            <PrimaryButton>+ New invoice</PrimaryButton>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.328a.75.75 0 11-1.06 1.06l-3.328-3.328A7 7 0 012 9z" clipRule="evenodd" />
          </svg>
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search number, title or client…"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => onStatus(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-150 ${
                status === f.value
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        {loading ? (
          <TableSkeleton cols={5} />
        ) : invoices.length === 0 ? (
          <EmptyState
            title={status || search ? 'No invoices match' : 'No invoices yet'}
            body={status || search ? 'Try clearing the filters.' : 'Create an invoice and send it to your client.'}
            action={
              !status && !search ? (
                <Link to="/invoices/new">
                  <PrimaryButton>+ New invoice</PrimaryButton>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className={`transition-opacity duration-200 ${paging ? 'opacity-50' : 'opacity-100'}`}>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-semibold">Number</th>
                  <th className="px-5 py-3 font-semibold">Title</th>
                  <th className="hidden px-5 py-3 font-semibold md:table-cell">Client</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="hidden px-5 py-3 font-semibold lg:table-cell">Due date</th>
                  <th className="px-5 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-semibold text-slate-500">{inv.invoice_number}</td>
                    <td className="px-5 py-3.5">
                      <Link to={`/invoices/${inv.id}`} className="font-medium text-indigo-600 transition hover:text-indigo-800 hover:underline">
                        {inv.title || 'Untitled invoice'}
                      </Link>
                    </td>
                    <td className="hidden px-5 py-3.5 text-slate-500 md:table-cell">{inv.client?.name || '—'}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="hidden px-5 py-3.5 text-slate-500 lg:table-cell">{inv.due_date || '—'}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-800">{formatMoney(inv.total_ammount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pager links={links} onNavigate={paginate} busy={paging} />
    </div>
  );
}
