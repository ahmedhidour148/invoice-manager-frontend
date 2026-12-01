import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import AuthShell from '../components/AuthShell';
import { PrimaryButton, useToast } from '../components/ui';

const RESEND_COOLDOWN = 60; // backend resend limiter: 1 request / minute
const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  // Two-step flow: 1) enter email and request a code, 2) enter the code.
  // Arriving from Register means the backend already sent a code, so we land
  // directly on step 2. Arriving from Login (unverified) or directly shows
  // step 1 with the email prefilled when we have it.
  const [step, setStep] = useState(location.state?.sent ? 'code' : 'email');
  const [email, setEmail] = useState(location.state?.email || localStorage.getItem('pendingEmail') || '');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(location.state?.sent ? RESEND_COOLDOWN : 0);
  const inputsRef = useRef([]);

  useEffect(() => {
    if (location.state?.email) localStorage.setItem('pendingEmail', location.state.email);
  }, [location.state]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 'code') inputsRef.current[0]?.focus();
  }, [step]);

  const setDigit = (i, v) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 5) inputsRef.current[i + 1]?.focus();
  };

  const onPaste = (e) => {
    const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    text.split('').forEach((ch, i) => (next[i] = ch));
    setDigits(next);
    inputsRef.current[Math.min(text.length, 5)]?.focus();
  };

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputsRef.current[i - 1]?.focus();
  };

  // Ask the backend to (re)send a code to the entered email, then show the
  // code step. Used by the step-1 "Send code" button and by "Resend code".
  const sendCode = async () => {
    if (!email.trim()) {
      toast.error('Please enter your email address first.');
      return;
    }
    if (cooldown > 0 || sending) return;
    setSending(true);
    try {
      const res = await api('/resend-code', { method: 'POST', body: { email: email.trim() } });
      if ((res?.msg || '').includes('alredy verified')) {
        toast.success('This email is already verified. You can log in.');
        navigate('/login');
        return;
      }
      localStorage.setItem('pendingEmail', email.trim());
      toast.success(res?.msg || 'A new code has been sent to your email.');
      setCooldown(RESEND_COOLDOWN);
      setStep('code');
    } catch (err) {
      if (err.status === 429) {
        // A code was sent less than a minute ago (e.g. at registration) —
        // it is still valid, so move on to the code step anyway.
        toast.success('A code was already sent a moment ago. Check your inbox.');
        setCooldown(RESEND_COOLDOWN);
        setStep('code');
      } else {
        toast.error(err.message);
      }
    } finally {
      setSending(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < 6) {
      toast.error('Please enter the full 6-digit code.');
      return;
    }
    setBusy(true);
    try {
      const res = await api('/verify-email', { method: 'POST', body: { email: email.trim(), code } });
      localStorage.removeItem('pendingEmail');
      toast.success(res?.msg || 'Email verified. You can now log in.');
      navigate('/login');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Verify your email"
      subtitle={
        step === 'email'
          ? 'Enter your email address and we will send you a 6-digit verification code.'
          : 'Enter the 6-digit code we sent to your inbox. It expires in 10 minutes.'
      }
      footer={
        <Link to="/login" className="font-semibold text-indigo-600 transition hover:text-indigo-700">
          ← Back to log in
        </Link>
      }
    >
      {step === 'email' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendCode();
          }}
          className="flex flex-col gap-5"
          noValidate
        >
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-600">Email address</span>
            <input
              type="email"
              autoFocus
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <PrimaryButton type="submit" loading={sending} className="w-full py-2.5">
            Send code
          </PrimaryButton>
        </form>
      ) : (
        <form onSubmit={submitCode} className="flex flex-col gap-5" noValidate>
          <p className="rounded-lg bg-indigo-50 px-3 py-2 text-center text-sm text-slate-600">
            Code sent to <span className="font-semibold text-slate-800">{email}</span>{' '}
            <button
              type="button"
              onClick={() => setStep('email')}
              className="font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              Change
            </button>
          </p>

          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-slate-600">Verification code</span>
            <div className="flex justify-between gap-2" onPaste={onPaste}>
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => (inputsRef.current[i] = el)}
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  aria-label={`Digit ${i + 1}`}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white text-center text-lg font-bold text-slate-800 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              ))}
            </div>
          </div>

          <PrimaryButton type="submit" loading={busy} className="w-full py-2.5">
            Verify email
          </PrimaryButton>

          <p className="text-center text-sm text-slate-500">
            Didn't get the code?{' '}
            <button
              type="button"
              onClick={sendCode}
              disabled={cooldown > 0 || sending}
              className="font-semibold text-indigo-600 transition hover:text-indigo-700 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              {sending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
