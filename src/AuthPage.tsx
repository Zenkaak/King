import './auth-pages.css';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Mail } from 'lucide-react';

type Mode = 'login' | 'reset';

function BrandMark() {
  return (
    <a className="dm-auth-brand" href="/" aria-label="KINGSLEY COLLECTION home">
      <svg className="dm-auth-brand-mark" viewBox="0 0 40 40" role="img" aria-label="KINGSLEY COLLECTION mark">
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
      const d = await call('reset-code', { email });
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
        await call('login', { phone, password });
        window.location.href = '/dashboard';
      } else {
        const d = await call('reset-password', { email, code, password });
        setMessage(d.message || 'Password reset. Sign in again.');
        setMode('login');
        setSent(false);
        setCode('');
        setPassword('');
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
        ? await call('set-email-for-verification', { phone, email, password })
        : await call('resend-email-verification', { phone });
      if (emailChangeMode) {
        setVerificationEmail(email);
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
    setError('');
    setMessage('');
  }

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
          <div className="dm-auth-heading">
            <h1>{mode === 'login' ? 'Sign in to KINGSLEY COLLECTION' : 'Reset password'}</h1>
            <p>
              {mode === 'login'
                ? 'Access orders, catalogue inventory, and M-PESA / Paystack settlement controls.'
                : 'Enter your registered email address to receive a reset code.'}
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
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="current-password"
                        placeholder="Enter your account password"
                      />
                    </label>
                  </div>
                ) : (
                  <>
                    <p className="dm-auth-verify-address">
                      {verificationEmail
                        ? 'Verification link sent to: '
                        : 'No email address is on file. '}
                      <b>{verificationEmail || 'Email unavailable'}</b>
                    </p>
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
                  <ArrowRight size={16} />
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

                  {mode === 'reset' && sent && (
                    <>
                      <label className="dm-auth-field">
                        Verification code
                        <input
                          inputMode="numeric"
                          value={code}
                          onChange={(e) =>
                            setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                          }
                          required
                          minLength={6}
                          maxLength={6}
                          autoComplete="one-time-code"
                          placeholder="Enter 6-digit email code"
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
                      {mode === 'reset' ? 'New password' : 'Password'}
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        placeholder="Enter password"
                      />
                    </label>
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
                        ? 'Reset password'
                        : 'Send reset code'}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </form>

                <div className="dm-auth-links-row">
                  {mode === 'reset' && sent && (
                    <button
                      className="dm-auth-link"
                      type="button"
                      onClick={() => {
                        setSent(false);
                        setCode('');
                        setMessage('');
                      }}
                    >
                      Change email address
                    </button>
                  )}
                  {mode === 'login' && !emailVerificationRequired && (
                    <button
                      className="dm-auth-link"
                      type="button"
                      onClick={() => changeMode('reset')}
                    >
                      Forgot your password?
                    </button>
                  )}
                  {mode === 'reset' && (
                    <button
                      className="dm-auth-link"
                      type="button"
                      onClick={() => changeMode('login')}
                    >
                      Back to sign in
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>

        <footer className="dm-auth-footer">
          <span>© {new Date().getFullYear()} KINGSLEY COLLECTION · Nairobi, Kenya</span>
          <a href="mailto:support@blackhole.co.ke">Need help? Contact support</a>
        </footer>
      </section>

      <aside className="dm-auth-aside" aria-label="Workspace overview">
        <div>
          <div className="dm-auth-aside-kicker">KINGSLEY COLLECTION WORKSPACE</div>
          <h2>Manage your store, orders, and payments in one place.</h2>
          <p>
            Operate your storefront on blackhole.co.ke, process M-PESA and Paystack payments, and
            track fulfilment and customer messages from one dashboard.
          </p>
          <ul className="dm-auth-aside-list">
            <li>
              <span className="dm-auth-aside-check">
                <Check size={12} />
              </span>
              <span>Dedicated public storefront on blackhole.co.ke</span>
            </li>
            <li>
              <span className="dm-auth-aside-check">
                <Check size={12} />
              </span>
              <span>M-PESA Till, PayBill STK push &amp; Paystack card checkout</span>
            </li>
            <li>
              <span className="dm-auth-aside-check">
                <Check size={12} />
              </span>
              <span>Bulk CSV/JSON product catalogue importer with live stock sync</span>
            </li>
            <li>
              <span className="dm-auth-aside-check">
                <Check size={12} />
              </span>
              <span>Kenyan county, sub-county &amp; estate delivery ledger</span>
            </li>
          </ul>
        </div>

        <div className="dm-auth-aside-meta">
          <div>
            <strong>KES</strong>
            <span>Native local currency</span>
          </div>
          <div>
            <strong>24/7</strong>
            <span>Live order tracking</span>
          </div>
        </div>
      </aside>
    </main>
  );
}
