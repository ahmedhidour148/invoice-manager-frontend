import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, fetchAll } from '../api';
import {
  CardSkeleton,
  Field,
  GhostButton,
  PrimaryButton,
  STATUS_OPTIONS,
  fieldError,
  formatMoney,
  inputCls,
  itemError,
  parseMoney,
  useToast,
} from '../components/ui';

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (d, n) => {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
};

const newItem = () => ({ item_name: '', quantity: 1, price: '' });

export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [originalItemIds, setOriginalItemIds] = useState([]);
  const [form, setForm] = useState({
    client_id: '',
    title: '',
    status: 'draft',
    issue_date: today(),
    due_date: plusDays(today(), 14),
    notes: '',
  });
  const [items, setItems] = useState([newItem()]);
  const [errors, setErrors] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const allClients = await fetchAll('/clients');
        setClients(allClients);
        if (isEdit) {
          const res = await api(`/invoices/${id}`);
          const inv = res.data;
          setForm({
            // InvoiceResource has no client_id — take it from the embedded client.
            client_id: inv.client?.id ? String(inv.client.id) : '',
            title: inv.title || '',
            status: inv.status || 'draft',
            issue_date: inv.issue_date || today(),
            due_date: inv.due_date || plusDays(today(), 14),
            notes: inv.notes || '',
          });
          const loaded = (inv.items || []).map((it) => ({
            id: it.id,
            item_name: it.item_name || '',
            quantity: it.quantity ?? 1,
            price: parseMoney(it.price),
          }));
          setItems(loaded.length ? loaded : [newItem()]);
          setOriginalItemIds(loaded.map((it) => it.id).filter(Boolean));
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const setItem = (idx, k, v) => {
    const next = [...items];
    next[idx] = { ...next[idx], [k]: v };
    setItems(next);
  };

  const addItem = () => setItems([...items, newItem()]);
  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const grandTotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.quantity) || 0) * (parseMoney(it.price) || 0), 0),
    [items]
  );

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors(null);
    // Send exactly the fields the backend validates — totals are computed
    // server-side, so we never send `total` / `total_ammount`.
    const body = {
      client_id: Number(form.client_id),
      title: form.title.trim() || null,
      status: form.status,
      issue_date: form.issue_date,
      due_date: form.due_date,
      notes: form.notes.trim() || null,
      items: items.map((it) => {
        const row = {
          item_name: it.item_name,
          quantity: Number(it.quantity),
          price: parseMoney(it.price),
        };
        if (isEdit && it.id) row.id = it.id;
        return row;
      }),
    };
    try {
      if (isEdit) {
        const res = await api(`/invoices/${id}`, { method: 'PUT', body });
        // Items removed in the form are deleted through the dedicated
        // endpoint (invoice update does not delete omitted items). The PUT
        // above runs first so newly added items keep the count >= 1.
        const keptIds = new Set(items.map((it) => it.id).filter(Boolean));
        const removedIds = originalItemIds.filter((oid) => !keptIds.has(oid));
        for (const rid of removedIds) {
          await api(`/invoices/${id}/${rid}`, { method: 'DELETE' });
        }
        toast.success(res?.msg || 'Invoice updated.');
        navigate(`/invoices/${id}`);
      } else {
        const res = await api('/invoices', { method: 'POST', body });
        toast.success(res?.msg || 'Invoice created.');
        navigate(res?.data?.id ? `/invoices/${res.data.id}` : '/invoices');
      }
    } catch (err) {
      setErrors(err.errors);
      if (!err.errors) toast.error(err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <CardSkeleton className="h-16" />
        <CardSkeleton className="h-96" />
      </div>
    );
  }

  return (
    <div>
      <Link to="/invoices" className="mb-4 inline-block text-sm font-medium text-slate-400 transition hover:text-slate-700">
        ← All invoices
      </Link>
      <h1 className="mb-6 text-[22px] font-bold tracking-tight text-slate-900">
        {isEdit ? 'Edit invoice' : 'New invoice'}
      </h1>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Client" error={fieldError(errors, 'client_id')}>
              <select className={inputCls} value={form.client_id} onChange={set('client_id')}>
                <option value="">Select a client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status" error={fieldError(errors, 'status')}>
              <select className={inputCls} value={form.status} onChange={set('status')}>
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title (optional)" error={fieldError(errors, 'title')}>
              <input className={inputCls} value={form.title} onChange={set('title')} placeholder="e.g. Website redesign — phase 1" maxLength={255} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Issue date" error={fieldError(errors, 'issue_date')}>
                <input type="date" className={inputCls} value={form.issue_date} onChange={set('issue_date')} />
              </Field>
              <Field label="Due date" error={fieldError(errors, 'due_date')}>
                <input type="date" className={inputCls} value={form.due_date} onChange={set('due_date')} />
              </Field>
            </div>
          </div>
        </div>

        {/* Line items */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Line items</h2>
            <span className="text-xs text-slate-400">Totals are calculated by the server on save.</span>
          </div>

          <div className="flex flex-col gap-3">
            {items.map((it, idx) => {
              const lineTotal = (Number(it.quantity) || 0) * (parseMoney(it.price) || 0);
              return (
                <div
                  key={idx}
                  className="rise grid grid-cols-12 items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                  style={{ animationDelay: `${Math.min(idx, 6) * 40}ms` }}
                >
                  <div className="col-span-12 sm:col-span-5">
                    <input
                      className={inputCls}
                      placeholder="Item description"
                      value={it.item_name}
                      maxLength={255}
                      onChange={(e) => setItem(idx, 'item_name', e.target.value)}
                    />
                    {itemError(errors, idx, 'item_name') && (
                      <span className="mt-1 block text-xs font-medium text-red-600">{itemError(errors, idx, 'item_name')}</span>
                    )}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={inputCls}
                      placeholder="Qty"
                      value={it.quantity}
                      onChange={(e) => setItem(idx, 'quantity', e.target.value)}
                    />
                    {itemError(errors, idx, 'quantity') && (
                      <span className="mt-1 block text-xs font-medium text-red-600">{itemError(errors, idx, 'quantity')}</span>
                    )}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputCls}
                      placeholder="Price"
                      value={it.price}
                      onChange={(e) => setItem(idx, 'price', e.target.value)}
                    />
                    {itemError(errors, idx, 'price') && (
                      <span className="mt-1 block text-xs font-medium text-red-600">{itemError(errors, idx, 'price')}</span>
                    )}
                  </div>
                  <div className="col-span-3 flex h-[38px] items-center justify-end text-sm font-semibold text-slate-700 sm:col-span-2">
                    {formatMoney(lineTotal)}
                  </div>
                  <div className="col-span-1 flex h-[38px] items-center justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={items.length <= 1}
                      title={items.length <= 1 ? 'An invoice needs at least one item' : 'Remove item'}
                      className="text-slate-300 transition hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-300"
                    >
                      <svg className="h-[18px] w-[18px]" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {fieldError(errors, 'items') && (
            <p className="mt-3 text-xs font-medium text-red-600">{fieldError(errors, 'items')}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addItem}
              className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
            >
              + Add item
            </button>
            <p className="text-sm text-slate-500">
              Grand total: <span className="text-base font-bold text-slate-900">{formatMoney(grandTotal)}</span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          <Field label="Notes (optional)" error={fieldError(errors, 'notes')}>
            <textarea
              className={`${inputCls} min-h-[84px] resize-y`}
              value={form.notes}
              onChange={set('notes')}
              placeholder="Payment terms, thank-you note…"
            />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pb-4">
          <Link to={isEdit ? `/invoices/${id}` : '/invoices'}>
            <GhostButton type="button">Cancel</GhostButton>
          </Link>
          <PrimaryButton type="submit" loading={saving} className="px-6">
            {isEdit ? 'Save changes' : 'Create invoice'}
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}
