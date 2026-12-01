import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import AuthShell from '../components/AuthShell';
import { Field, PrimaryButton, fieldError, inputCls, useToast } from '../components/ui';

export default function Register() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '' });
  const [errors, setErrors] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors(null);
    try {
      const res = await api('/register', { method: 'POST', body: form });
      toast.success(res?.msg?.replace(/\s+/g, ' ').trim() || 'Account created. Check your email for the verification code.');
      navigate('/verify-email', { state: { email: form.email, sent: true } });
    } catch (err) {
      setErrors(err.errors);
      if (!err.errors) toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start managing clients and invoices in minutes."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 transition hover:text-indigo-700">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Full name" error={fieldError(errors, 'name')}>
          <input className={inputCls} value={form.name} onChange={set('name')} placeholder="Your name" autoComplete="name" />
        </Field>
        <Field label="Email address" error={fieldError(errors, 'email')}>
          <input type="email" className={inputCls} value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Password" error={fieldError(errors, 'password')} hint="At least 8 characters.">
          <input type="password" className={inputCls} value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" error={fieldError(errors, 'password_confirmation')}>
          <input type="password" className={inputCls} value={form.password_confirmation} onChange={set('password_confirmation')} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <PrimaryButton type="submit" loading={busy} className="mt-1 w-full py-2.5">
          Create account
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}
