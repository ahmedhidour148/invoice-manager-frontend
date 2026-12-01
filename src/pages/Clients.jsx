import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import {
  ConfirmModal,
  EmptyState,
  Field,
  GhostButton,
  PageHeader,
  Pager,
  PrimaryButton,
  TableSkeleton,
  fieldError,
  inputCls,
  useToast,
} from '../components/ui';

const emptyForm = { name: '', email: '', phone: '', address: '' };

export default function Clients() {
  const toast = useToast();
  const [clients, setClients] = useState([]);
  const [links, setLinks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paging, setPaging] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // client being edited
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const searchTimer = useRef(null);

  const load = useCallback(async (path = '/clients') => {
    const res = await api(path);
    setClients(res.data || []);
    setLinks(res.links || null);
  }, []);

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
  }, [load]);

  // Backend supports ?search= on the clients index (name / email / phone).
  const onSearch = (value) => {
    setSearch(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      setPaging(true);
      try {
        await load(value ? `/clients?search=${encodeURIComponent(value)}` : '/clients');
      } catch (err) {
        toast.error(err.message);
      } finally {
        setPaging(false);
      }
    }, 350);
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

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors(null);
    setShowForm(true);
  };

  const openEdit = (client) => {
    setEditing(client);
    setForm({
      name: client.name || '',
      email: client.email || '',
      phone: client.phone || '',
      address: client.address || '',
    });
    setErrors(null);
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors(null);
    // phone/address are optional in the backend rules but must be strings
    // when present — omit them entirely when left blank.
    const body = { name: form.name, email: form.email };
    if (form.phone.trim()) body.phone = form.phone.trim();
    if (form.address.trim()) body.address = form.address.trim();
    try {
      if (editing) {
        const res = await api(`/clients/${editing.id}`, { method: 'PUT', body });
        toast.success(res?.msg || 'Client updated.');
      } else {
        const res = await api('/clients', { method: 'POST', body });
        toast.success(res?.msg || 'Client added.');
      }
      setShowForm(false);
      await load(search ? `/clients?search=${encodeURIComponent(search)}` : '/clients');
    } catch (err) {
      setErrors(err.errors);
      if (!err.errors) toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await api(`/clients/${toDelete.id}`, { method: 'DELETE' });
      toast.success(res?.msg || 'Client deleted.');
      setToDelete(null);
      await load();
    } catch (err) {
      // e.g. 422 "client has invoices, delete them first"
      toast.error(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle="Everyone you bill — contact details in one place."
        action={<PrimaryButton onClick={openCreate}>+ Add client</PrimaryButton>}
      />

      <div className="mb-4 max-w-sm">
        <div className="relative">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.328a.75.75 0 11-1.06 1.06l-3.328-3.328A7 7 0 012 9z" clipRule="evenodd" />
          </svg>
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search by name, email or phone…"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        {loading ? (
          <TableSkeleton cols={4} />
        ) : clients.length === 0 ? (
          <EmptyState
            title={search ? 'No clients match your search' : 'No clients yet'}
            body={search ? 'Try a different search term.' : 'Add your first client, then you can invoice them.'}
            action={!search && <PrimaryButton onClick={openCreate}>+ Add client</PrimaryButton>}
          />
        ) : (
          <div className={`transition-opacity duration-200 ${paging ? 'opacity-50' : 'opacity-100'}`}>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="hidden px-5 py-3 font-semibold lg:table-cell">Phone</th>
                  <th className="hidden px-5 py-3 font-semibold xl:table-cell">Address</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {clients.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <span className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-600">
                          {(c.name || '?').charAt(0).toUpperCase()}
                        </span>
                        <span className="font-medium text-slate-800">{c.name}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{c.email}</td>
                    <td className="hidden px-5 py-3.5 text-slate-500 lg:table-cell">{c.phone || '—'}</td>
                    <td className="hidden max-w-[220px] truncate px-5 py-3.5 text-slate-500 xl:table-cell">{c.address || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span className="flex justify-end gap-3">
                        <button onClick={() => openEdit(c)} className="font-medium text-indigo-600 transition hover:text-indigo-800">
                          Edit
                        </button>
                        <button onClick={() => setToDelete(c)} className="font-medium text-slate-400 transition hover:text-red-600">
                          Delete
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pager links={links} onNavigate={paginate} busy={paging} />

      {/* Create / edit panel */}
      {showForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="modal-overlay absolute inset-0 bg-slate-900/40" onClick={() => !saving && setShowForm(false)} />
          <form
            onSubmit={submit}
            className="modal-panel relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            noValidate
          >
            <h3 className="text-base font-semibold text-slate-900">{editing ? 'Edit client' : 'Add client'}</h3>
            <p className="mt-0.5 text-sm text-slate-400">
              {editing ? 'Update the client’s details below.' : 'A new client you can invoice later.'}
            </p>
            <div className="mt-5 flex flex-col gap-4">
              <Field label="Name" error={fieldError(errors, 'name')}>
                <input className={inputCls} value={form.name} onChange={set('name')} placeholder="Client name" maxLength={60} />
              </Field>
              <Field label="Email" error={fieldError(errors, 'email')}>
                <input type="email" className={inputCls} value={form.email} onChange={set('email')} placeholder="client@example.com" />
              </Field>
              <Field label="Phone (optional)" error={fieldError(errors, 'phone')}>
                <input className={inputCls} value={form.phone} onChange={set('phone')} placeholder="+963 …" maxLength={15} />
              </Field>
              <Field label="Address (optional)" error={fieldError(errors, 'address')}>
                <input className={inputCls} value={form.address} onChange={set('address')} placeholder="City, street…" />
              </Field>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <GhostButton type="button" onClick={() => setShowForm(false)} disabled={saving}>
                Cancel
              </GhostButton>
              <PrimaryButton type="submit" loading={saving}>
                {editing ? 'Save changes' : 'Add client'}
              </PrimaryButton>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Delete this client?"
        body={`“${toDelete?.name}” will be removed permanently. Clients with invoices cannot be deleted.`}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
