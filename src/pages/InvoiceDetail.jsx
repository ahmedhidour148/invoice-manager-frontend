import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import {
  CardSkeleton,
  ConfirmModal,
  GhostButton,
  PrimaryButton,
  StatusBadge,
  formatMoney,
  parseMoney,
  useToast,
} from '../components/ui';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = async () => {
    const res = await api(`/invoices/${id}`);
    setInvoice(res.data);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const changeStatus = async (status) => {
    setStatusBusy(true);
    try {
      const res = await api(`/invoices/${id}`, { method: 'PUT', body: { status } });
      toast.success(res?.msg || 'Status updated.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setStatusBusy(false);
    }
  };

  const deleteInvoice = async () => {
    setDeleting(true);
    try {
      const res = await api(`/invoices/${id}`, { method: 'DELETE' });
      toast.success(res?.msg || 'Invoice deleted.');
      navigate('/invoices');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  // DELETE /invoices/{invoiceId}/{itemId} — backend refuses to remove the
  // last remaining item (422) and recalculates the invoice total itself.
  const deleteItem = async () => {
    if (!itemToDelete) return;
    setDeletingItem(true);
    try {
      const res = await api(`/invoices/${id}/${itemToDelete.id}`, { method: 'DELETE' });
      toast.success(res?.msg || 'Item deleted.');
      setItemToDelete(null);
      await load();
    } catch (err) {
      toast.error(err.message);
      setItemToDelete(null);
    } finally {
      setDeletingItem(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <CardSkeleton className="h-16" />
        <CardSkeleton className="h-64" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white px-6 py-14 text-center">
        <p className="text-sm font-semibold text-slate-700">Invoice not found</p>
        <Link to="/invoices" className="mt-2 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700">
          ← Back to invoices
        </Link>
      </div>
    );
  }

  const items = invoice.items || [];
  const nextStatuses = {
    draft: ['sent', 'paid'],
    sent: ['paid', 'overdue'],
    overdue: ['paid'],
    paid: [],
  }[invoice.status] || [];

  return (
    <div>
      <Link to="/invoices" className="mb-4 inline-block text-sm font-medium text-slate-400 transition hover:text-slate-700">
        ← All invoices
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{invoice.invoice_number}</h1>
              <StatusBadge status={invoice.status} />
            </div>
            <p className="mt-1 text-sm text-slate-500">{invoice.title || 'Untitled invoice'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((s) => (
              <GhostButton key={s} onClick={() => changeStatus(s)} disabled={statusBusy}>
                Mark as {s}
              </GhostButton>
            ))}
            <Link to={`/invoices/${invoice.id}/edit`}>
              <PrimaryButton>Edit invoice</PrimaryButton>
            </Link>
            <button
              onClick={() => setConfirmDelete(true)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              Delete
            </button>
          </div>
        </div>

        {/* Meta */}
        <div className="grid grid-cols-2 gap-5 border-b border-slate-100 px-6 py-5 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Client</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{invoice.client?.name || '—'}</p>
            {invoice.client?.email && <p className="text-[13px] text-slate-400">{invoice.client.email}</p>}
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Issue date</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{invoice.issue_date || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Due date</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{invoice.due_date || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Total</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{formatMoney(invoice.total_ammount)}</p>
          </div>
        </div>

        {/* Items */}
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
              <th className="px-6 py-3 font-semibold">Item</th>
              <th className="px-6 py-3 text-right font-semibold">Qty</th>
              <th className="px-6 py-3 text-right font-semibold">Price</th>
              <th className="px-6 py-3 text-right font-semibold">Total</th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {items.map((item) => (
              <tr key={item.id} className="group transition-colors hover:bg-slate-50">
                <td className="px-6 py-3.5 font-medium text-slate-800">{item.item_name}</td>
                <td className="px-6 py-3.5 text-right text-slate-500">{item.quantity}</td>
                <td className="px-6 py-3.5 text-right text-slate-500">{formatMoney(parseMoney(item.price))}</td>
                <td className="px-6 py-3.5 text-right font-semibold text-slate-800">{formatMoney(parseMoney(item.total))}</td>
                <td className="px-6 py-3.5 text-right">
                  <button
                    onClick={() => setItemToDelete(item)}
                    title="Delete item"
                    className="text-slate-300 opacity-0 transition hover:text-red-600 group-hover:opacity-100"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-100 bg-slate-50/60">
              <td colSpan={3} className="px-6 py-3.5 text-right text-sm font-medium text-slate-500">
                Invoice total
              </td>
              <td className="px-6 py-3.5 text-right text-[15px] font-bold text-slate-900">
                {formatMoney(invoice.total_ammount)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>

        {invoice.notes && (
          <div className="border-t border-slate-100 px-6 py-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{invoice.notes}</p>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDelete}
        title="Delete this invoice?"
        body={`Invoice ${invoice.invoice_number} and its items will be removed permanently.`}
        busy={deleting}
        onConfirm={deleteInvoice}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmModal
        open={!!itemToDelete}
        title="Delete this item?"
        body={`“${itemToDelete?.item_name}” will be removed and the invoice total recalculated. An invoice must keep at least one item.`}
        busy={deletingItem}
        onConfirm={deleteItem}
        onCancel={() => setItemToDelete(null)}
      />
    </div>
  );
}
