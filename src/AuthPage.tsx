import './auth-pages.css';
import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import authShowcaseImg from './assets/images/kingsley_auth_showcase_1796966473717.jpg';

type Mode = 'login' | 'reset';

function BrandMark() {
  return (
    <a className="dm-auth-brand" href="/" aria-label="KINGSLEY COLLECTION home">
      <svg
        className="dm-auth-brand-mark"
        viewBox="0 0 40 40"
        role="img"
        aria-label="KINGSLEY COLLECTION mark"
      >
        <rect x="1" y="1" width="38" height="38" rx="9" fill="#0068B5" />
        <path
          d="M11 10h8.8c6.7 0 11.2 4.1 11.2 10s-4.5 10-11.2 10H11V10Zm8.3 15.6c3.8 0 6.1-2 6.1-5.6s-2.3-5.6-6.1-5.6h-2.8v11.2h2.8Z"
          fill="#ffffff"
        />
        <rect x="28" y="9" width="3.2" height="8" rx="1" fill="#f59e0b" />
      </svg>
      <span className="dm-auth-brand-text">
        <b>KINGSLEY</b>
        <small>Seller Workspace</small>
      </span>
    </a>
  );
}

export function AuthPage({ initial = 'login' }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [emailChangeMode, setEmailChangeMode] = useState(false);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(
    new URLSearchParams(window.location.search).get('emailVerified') === '1'
      ? 'Your email has been verified. You can now sign in.'
      : ''
  );

  async function call(action: string, payload: Record<string, string> = {}) {
    const r = await fetch('/api/auth?action=' + encodeURIComponent(action), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err: any = new Error(d.error || 'Request failed. Please try again.');
      err.code = d.code;
      err.email = d.email;
      throw err;
    }
    return d;
  }

  async function sendCode() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const d = await call('reset-code', { email: email.trim() });
      setSent(true);
      setMessage(d.message || 'Check your email for the 6-digit code.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (mode === 'reset' && !sent) {
      await sendCode();
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await call('login', { phone: phone.trim(), password });
        window.location.href = '/dashboard';
      } else {
        const d = await call('reset-password', { email: email.trim(), code, password });
        setMessage(d.message || 'Password reset. Sign in again.');
        setMode('login');
        setSent(false);
        setCode('');
        setPassword('');
        setShowPassword(false);
      }
    } catch (err: any) {
      if (err?.code === 'EMAIL_NOT_VERIFIED') {
        setEmailVerificationRequired(true);
        setVerificationEmail(err.email || '');
        setEmail(err.email || '');
        setEmailChangeMode(false);
      }
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function resendEmail() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const d = emailChangeMode
        ? await call('set-email-for-verification', { phone: phone.trim(), email: email.trim(), password })
        : await call('resend-email-verification', { phone: phone.trim() });
      if (emailChangeMode) {
        setVerificationEmail(email.trim());
        if (d.phone) setPhone(d.phone);
        setEmailChangeMode(false);
        setPassword('');
      }
      setMessage(d.message || 'Verification email sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setBusy(false);
    }
  }

  function changeMode(next: Mode) {
    setEmailVerificationRequired(false);
    setEmailChangeMode(false);
    setVerificationEmail('');
    setEmail('');
    setMode(next);
    setSent(false);
    setCode('');
    setPassword('');
    setShowPassword(false);
    setError('');
    setMessage('');
  }

  const hasMinLen = password.length >= 8;
  const hasLetterAndNum = /[A-Za-z]/.test(password) && /[0-9]/.test(password);

  return (
    <main className="dm-auth-shell">
      <section className="dm-auth-main">
        <header className="dm-auth-top">
          <BrandMark />
          <a className="dm-auth-home-link" href="/">
            <ArrowLeft size={14} /> Storefront
          </a>
        </header>

        <div className="dm-auth-center">
          {mode === 'reset' && (
            <button type="button" className="dm-auth-reset-back" onClick={() => changeMode('login')}>
              <ArrowLeft size={14} /> Back to sign in
            </button>
          )}

          <div className="dm-auth-heading">
            <h1>{mode === 'login' ? 'Sign in to Seller Workspace' : 'Reset your password'}</h1>
            <p>
              {mode === 'login'
                ? 'Manage inventory, fulfil customer orders, and reconcile M-PESA & Paystack payouts.'
                : 'Enter your registered email address to receive a 6-digit verification code.'}
            </p>
          </div>

          <section className="dm-auth-card">
            {emailVerificationRequired && mode === 'login' ? (
              <div className="dm-auth-verify">
                <div className="dm-auth-verify-ico">
                  <Mail size={20} />
                </div>
                <h2>Verify your email to continue</h2>
                <p>
                  We need to confirm your email address before you can access the seller
                  dashboard.
                </p>

                {emailChangeMode ? (
                  <div className="dm-auth-form">
                    <label className="dm-auth-field">
                      New email address
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value.trim())}
                        required
                        maxLength={254}
                        autoComplete="email"
                        placeholder="name@example.com"
                      />
                    </label>
                    <label className="dm-auth-field">
                      Confirm your password
                      <div className="dm-auth-password-wrap">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={8}
                          maxLength={128}
                          autoComplete="current-password"
                          placeholder="Enter your account password"
                        />
                        <button
                          type="button"
                          className="dm-auth-eye-btn"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </label>
                  </div>
                ) : (
                  <>
                    <div className="dm-auth-verify-address">
                      <span>
                        {verificationEmail
                          ? 'Verification link sent to '
                          : 'No email address is on file. '}
                        <b>{verificationEmail || 'Email unavailable'}</b>
                      </span>
                    </div>
                    <button
                      className="dm-auth-link"
                      type="button"
                      onClick={() => {
                        setEmail(verificationEmail);
                        setEmailChangeMode(true);
                        setError('');
                        setMessage('');
                      }}
                    >
                      Update email address
                    </button>
                  </>
                )}

                {error && (
                  <div className="dm-auth-alert error" role="alert">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="dm-auth-alert notice" role="status">
                    {message}
                  </div>
                )}

                <button
                  className="dm-auth-submit"
                  type="button"
                  disabled={busy || (emailChangeMode && (!email.trim() || !password))}
                  onClick={resendEmail}
                >
                  {busy
                    ? 'Sending…'
                    : emailChangeMode
                    ? 'Send link to new email'
                    : 'Resend verification email'}
                  {!busy && <ArrowRight size={16} />}
                </button>

                <button
                  className="dm-auth-link"
                  type="button"
                  onClick={() => {
                    setEmailVerificationRequired(false);
                    setError('');
                    setMessage('');
                  }}
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              <>
                <form className="dm-auth-form" onSubmit={submit}>
                  {mode === 'reset' && sent ? (
                    <div className="dm-auth-context-row">
                      <MailCheck size={16} aria-hidden="true" />
                      <span>
                        Code sent to <strong>{email}</strong>
                      </span>
                      <button
                        type="button"
                        className="dm-auth-link"
                        onClick={() => {
                          setSent(false);
                          setCode('');
                          setMessage('');
                          setError('');
                        }}
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <label className="dm-auth-field">
                      {mode === 'login' ? 'Phone number or email address' : 'Registered email address'}
                      <input
                        type={mode === 'login' ? 'text' : 'email'}
                        value={mode === 'reset' ? email : phone}
                        onChange={(e) =>
                          mode === 'reset'
                            ? setEmail(e.target.value.trim())
                            : setPhone(e.target.value)
                        }
                        required
                        placeholder={
                          mode === 'login' ? '07XX XXX XXX or name@example.com' : 'name@example.com'
                        }
                        autoComplete={mode === 'login' ? 'username' : 'email'}
                      />
                    </label>
                  )}

                  {mode === 'reset' && sent && (
                    <>
                      <label className="dm-auth-field">
                        6-digit verification code
                        <input
                          className="dm-auth-otp-input"
                          inputMode="numeric"
                          value={code}
                          onChange={(e) =>
                            setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                          }
                          required
                          minLength={6}
                          maxLength={6}
                          autoComplete="one-time-code"
                          placeholder="000000"
                        />
                      </label>
                      <button
                        className="dm-auth-link"
                        type="button"
                        disabled={busy || !email.trim()}
                        onClick={sendCode}
                      >
                        {busy ? 'Sending…' : 'Resend verification code'}
                      </button>
                    </>
                  )}

                  {(mode === 'login' || (mode === 'reset' && sent)) && (
                    <label className="dm-auth-field">
                      <span className="dm-auth-label-row">
                        <span>{mode === 'reset' ? 'New password' : 'Password'}</span>
                        {mode === 'login' && !emailVerificationRequired && (
                          <button
                            className="dm-auth-link"
                            type="button"
                            onClick={() => changeMode('reset')}
                          >
                            Forgot password?
                          </button>
                        )}
                      </span>
                      <div className="dm-auth-password-wrap">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={8}
                          maxLength={128}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          placeholder="Enter your password"
                        />
                        <button
                          type="button"
                          className="dm-auth-eye-btn"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </label>
                  )}

                  {mode === 'reset' && sent && (
                    <ul className="dm-auth-rules" aria-label="Password guidance">
                      <li className={hasMinLen ? 'is-met' : undefined}>
                        <Check size={13} aria-hidden="true" />
                        <span>At least 8 characters</span>
                      </li>
                      <li className={hasLetterAndNum ? 'is-met' : undefined}>
                        <Check size={13} aria-hidden="true" />
                        <span>Includes letters and numbers</span>
                      </li>
                    </ul>
                  )}

                  {error && (
                    <div className="dm-auth-alert error" role="alert">
                      {error}
                    </div>
                  )}
                  {message && (
                    <div className="dm-auth-alert notice" role="status">
                      {message}
                    </div>
                  )}

                  <div className="dm-auth-actions">
                    <button className="dm-auth-submit" disabled={busy}>
                      {busy
                        ? 'Please wait…'
                        : mode === 'login'
                        ? 'Sign in'
                        : sent
                        ? 'Update password'
                        : 'Send reset code'}
                      {!busy && <ArrowRight size={16} />}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>

        <footer className="dm-auth-footer">
          <span className="dm-auth-footer-trust">
            <Lock size={13} aria-hidden="true" />
            <span>© {new Date().getFullYear()} KINGSLEY COLLECTION · Nairobi, Kenya</span>
          </span>
          <a href="mailto:support@blackhole.co.ke">Need help? Contact support</a>
        </footer>
      </section>

      <aside className="dm-auth-aside" aria-label="Workspace overview">
        <img
          src={authShowcaseImg}
          alt=""
          className="dm-auth-aside-bg"
          aria-hidden="true"
          referrerPolicy="no-referrer"
        />
        <div className="dm-auth-aside-scrim" aria-hidden="true" />

        <div className="dm-auth-aside-content">
          <div className="dm-auth-aside-kicker">KINGSLEY COLLECTION</div>
          <h2>Manage inventory, orders, and payouts in one workspace.</h2>
          <p>
            Operate your storefront on blackhole.co.ke, process M-PESA and Paystack settlements,
            and coordinate fulfilment directly with customers.
          </p>
          <ul className="dm-auth-aside-list">
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Dedicated public storefront on blackhole.co.ke</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>M-PESA Till, PayBill STK push &amp; Paystack card checkout</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Bulk CSV/JSON product catalogue importer with live stock sync</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Kenyan county, sub-county &amp; estate delivery ledger</span>
            </li>
          </ul>
        </div>

        <div className="dm-auth-aside-meta">
          <div>
            <strong>KES</strong>
            <span>Native settlement currency</span>
          </div>
          <div>
            <strong>24/7</strong>
            <span>Live order reconciliation</span>
          </div>
        </div>
      </aside>
    </main>
  );
}
