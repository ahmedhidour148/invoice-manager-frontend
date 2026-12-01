import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import AuthShell from '../components/AuthShell';
import { Field, PrimaryButton, fieldError, inputCls, useToast } from '../components/ui';

export default function Login() {
  const navigate = useNavigate();
  const toast = useToast();
  const { saveSession } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors(null);
    try {
      const res = await api('/login', { method: 'POST', body: form });
      saveSession(res.token, form.email);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      // Backend contract: unverified email -> 403 "please verfiy email first".
      if (err.status === 403) {
        localStorage.setItem('pendingEmail', form.email);
        toast.error('Your email is not verified yet. Please enter the verification code.');
        navigate('/verify-email', { state: { email: form.email } });
        return;
      }
      setErrors(err.errors);
      if (!err.errors) toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your billing workspace."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 transition hover:text-indigo-700">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Email address" error={fieldError(errors, 'email')}>
          <input type="email" className={inputCls} value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Password" error={fieldError(errors, 'password')}>
          <input type="password" className={inputCls} value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="current-password" />
        </Field>
        <PrimaryButton type="submit" loading={busy} className="mt-1 w-full py-2.5">
          Log in
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}
