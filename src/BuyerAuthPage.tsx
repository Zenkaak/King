import './storefront-redesign.css';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  MailCheck,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import authShowcaseImg from './assets/images/kingsley_auth_showcase_1796966473717.jpg';

type Mode = 'login' | 'signup' | 'reset';

const SIGNUP_STEPS = [
  { id: 1, num: '01', label: 'Details' },
  { id: 2, num: '02', label: 'Security' },
  { id: 3, num: '03', label: 'Verify' },
] as const;

export function BuyerAuthPage({
  slug,
  shopName,
  shopLogoUrl,
  initial = 'login',
  theme = 'light',
  onToggleTheme,
  onBack,
  onAuthenticated,
  onPolicyNavigate,
}: {
  slug: string;
  shopName: string;
  shopLogoUrl?: string;
  initial?: Mode;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onBack: () => void;
  onAuthenticated: (user: any) => void;
  onPolicyNavigate: (page: string) => void;
}) {
  const [mode, setMode] = useState<Mode>(initial);
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function call(action: string, payload: any = {}) {
    const r = await fetch('/api/buyer-auth?action=' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ slug, ...payload }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(d.error || 'Request failed');
    return d;
  }

  async function sendCode(resend = false) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const d = await call(mode === 'reset' ? 'send-reset-code' : 'send-code', { email });
      setSent(true);
      setNotice(
        d.message ||
          (resend ? 'A new code has been sent to your email.' : 'Check your email for the 6-digit code.')
      );
      return true;
    } catch (e: any) {
      setError(e.message || 'Could not send verification email.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: any) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (mode === 'signup' && step < 3) {
      if (step === 1) {
        if (name.trim().length < 2) {
          setError('Enter your full name.');
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          setError('Enter a valid email address.');
          return;
        }
      }
      if (step === 2 && !phone.trim()) {
        setError('Enter your mobile number.');
        return;
      }
      setStep((s) => s + 1);
      return;
    }
    if (mode === 'signup' && step === 3) {
      if (password !== confirmPassword) {
        setError('Your passwords do not match.');
        return;
      }
      if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Use at least 10 characters, including letters and numbers.');
        return;
      }
      if (await sendCode()) setStep(4);
      return;
    }
    if (mode === 'reset' && !sent) {
      await sendCode();
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const d = await call('signup', { name: name.trim(), email: email.trim(), phone: phone.trim(), password, code });
        onAuthenticated(d.customer);
      } else if (mode === 'login') {
        const d = await call('login', { phone: phone.trim(), password });
        onAuthenticated(d.customer);
      } else {
        await call('reset-password', { email: email.trim(), password, code });
        setMode('login');
        setStep(1);
        setSent(false);
        setCode('');
        setPassword('');
        setConfirmPassword('');
        setNotice('Password updated. Please sign in.');
      }
    } catch (e: any) {
      setError(e.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  function changeMode(next: Mode) {
    setMode(next);
    setStep(1);
    setSent(false);
    setCode('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError('');
    setNotice('');
  }

  const hasLength = password.length >= 10;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const title =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'reset'
      ? 'Reset your password'
      : 'Welcome back';
  const intro =
    mode === 'signup'
      ? `Set up faster checkout and order tracking for ${shopName}.`
      : mode === 'reset'
      ? 'Enter your registered email address to receive a verification code.'
      : `Sign in to manage orders, saved items, and delivery details.`;

  const activeStepNumber = step <= 2 ? 1 : step === 3 ? 2 : 3;

  return (
    <main className="sf-auth-shell is-split" data-sf-theme={theme}>
      <section className="sf-auth-main">
        <header className="sf-auth-top">
          <button type="button" className="sf-auth-brand" onClick={onBack}>
            <span className={'sf-auth-mark' + (shopLogoUrl ? ' has-logo' : '')} aria-hidden="true">
              {shopLogoUrl ? (
                <img src={shopLogoUrl} alt="" referrerPolicy="no-referrer" />
              ) : (
                (shopName || 'K').trim().charAt(0).toUpperCase()
              )}
            </span>
            <span className="sf-auth-brand-text">
              <b>{shopName}</b>
              <small>Buyer Account</small>
            </span>
          </button>

          <div className="sf-auth-top-actions">
            {onToggleTheme && (
              <button
                type="button"
                className="sf-theme-toggle-chip"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={theme === 'dark'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            )}
            <button className="sf-back-btn sf-auth-back-btn" type="button" onClick={onBack}>
              <ArrowLeft size={15} /> Back to shop
            </button>
          </div>
        </header>

        <div className="sf-auth-center">
          {mode === 'reset' ? (
            <button type="button" className="sf-auth-reset-back" onClick={() => changeMode('login')}>
              <ArrowLeft size={14} /> Back to sign in
            </button>
          ) : (
            <div className="sf-auth-tabs" role="tablist" aria-label="Account access mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={'sf-auth-tab' + (mode === 'login' ? ' is-active' : '')}
                onClick={() => changeMode('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={'sf-auth-tab' + (mode === 'signup' ? ' is-active' : '')}
                onClick={() => changeMode('signup')}
              >
                Create account
              </button>
            </div>
          )}

          <div className="sf-auth-heading">
            <h1 id="buyer-auth-title">{title}</h1>
            <p>{intro}</p>
          </div>

          {mode === 'signup' && (
            <div className="sf-auth-steps" aria-label={`Signup step ${activeStepNumber} of 3`}>
              {SIGNUP_STEPS.map((item) => (
                <div
                  key={item.id}
                  className={`sf-auth-step ${activeStepNumber >= item.id ? 'active' : ''}`}
                >
                  <div className="sf-auth-step-bar" />
                  <div className="sf-auth-step-label">
                    <span className="sf-auth-step-num">{item.num}</span>
                    <span>{item.label}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="sf-auth-card" aria-labelledby="buyer-auth-title">
            <form className="sf-auth-form" onSubmit={submit}>
              {mode === 'signup' && step === 1 && (
                <>
                  <label className="sf-field">
                    Full name
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={120}
                      autoComplete="name"
                      placeholder="e.g. Jane Wanjiku"
                    />
                  </label>
                  <label className="sf-field">
                    Email address
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      maxLength={254}
                      autoComplete="email"
                      placeholder="you@example.com"
                    />
                    <small>We&apos;ll send receipts and a 6-digit verification code here.</small>
                  </label>
                </>
              )}

              {((mode === 'signup' && step === 2) || mode !== 'signup') && (
                <>
                  {mode === 'reset' && sent ? (
                    <div className="sf-auth-context-row">
                      <MailCheck size={16} aria-hidden="true" />
                      <div>
                        <span>Code sent to <strong>{email}</strong></span>
                      </div>
                      <button
                        type="button"
                        className="sf-auth-link"
                        onClick={() => {
                          setSent(false);
                          setCode('');
                          setError('');
                          setNotice('');
                        }}
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <label className="sf-field">
                      {mode === 'login'
                        ? 'Phone number or email address'
                        : mode === 'reset'
                        ? 'Registered email address'
                        : 'Mobile number'}
                      <input
                        type={mode === 'login' ? 'text' : mode === 'reset' ? 'email' : 'tel'}
                        inputMode={mode === 'login' ? 'text' : mode === 'reset' ? 'email' : 'tel'}
                        value={mode === 'reset' ? email : phone}
                        onChange={(e) =>
                          mode === 'reset' ? setEmail(e.target.value.trim()) : setPhone(e.target.value)
                        }
                        required
                        placeholder={
                          mode === 'login'
                            ? '07XX XXX XXX or you@example.com'
                            : mode === 'reset'
                            ? 'you@example.com'
                            : 'e.g. 0712 345 678'
                        }
                        autoComplete={
                          mode === 'login' ? 'username' : mode === 'reset' ? 'email' : 'tel'
                        }
                      />
                      {mode === 'signup' && (
                        <small>Used for M-PESA STK prompts and rider coordination.</small>
                      )}
                    </label>
                  )}
                </>
              )}

              {mode === 'signup' && step === 3 && (
                <>
                  <label className="sf-field">
                    Password
                    <div className="sf-auth-password-wrap">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={10}
                        maxLength={128}
                        autoComplete="new-password"
                        placeholder="Create a strong password"
                      />
                      <button
                        type="button"
                        className="sf-auth-eye-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                  <label className="sf-field">
                    Confirm password
                    <div className="sf-auth-password-wrap">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={10}
                        maxLength={128}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                      />
                      <button
                        type="button"
                        className="sf-auth-eye-btn"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                      >
                        {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                  <ul className="sf-auth-rules" aria-label="Password requirements">
                    <li className={hasLength ? 'is-met' : undefined}>
                      <Check size={13} aria-hidden="true" />
                      <span>At least 10 characters</span>
                    </li>
                    <li className={hasLetter && hasNumber ? 'is-met' : undefined}>
                      <Check size={13} aria-hidden="true" />
                      <span>Includes letters and numbers</span>
                    </li>
                    <li className={passwordsMatch ? 'is-met' : undefined}>
                      <Check size={13} aria-hidden="true" />
                      <span>Passwords match</span>
                    </li>
                  </ul>
                </>
              )}

              {((mode === 'signup' && step === 4) || (mode === 'reset' && sent)) && (
                <>
                  {mode === 'signup' && (
                    <div className="sf-auth-context-row">
                      <MailCheck size={16} aria-hidden="true" />
                      <div>
                        <span>Code sent to <strong>{email}</strong></span>
                      </div>
                      <button
                        type="button"
                        className="sf-auth-link"
                        onClick={() => setStep(1)}
                      >
                        Edit email
                      </button>
                    </div>
                  )}
                  <label className="sf-field">
                    6-digit verification code
                    <input
                      className="sf-auth-otp-input sf-num"
                      inputMode="numeric"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                      minLength={6}
                      maxLength={6}
                      autoComplete="one-time-code"
                      placeholder="000000"
                    />
                  </label>
                  <button
                    className="sf-auth-link"
                    style={{ alignSelf: 'flex-start' }}
                    type="button"
                    disabled={busy || !email.trim()}
                    onClick={() => sendCode(true)}
                  >
                    {busy ? 'Sending…' : 'Resend verification code'}
                  </button>
                </>
              )}

              {mode === 'login' && (
                <label className="sf-field">
                  <span className="sf-auth-label-row">
                    <span>Password</span>
                    <button
                      className="sf-auth-link"
                      type="button"
                      onClick={() => changeMode('reset')}
                    >
                      Forgot password?
                    </button>
                  </span>
                  <div className="sf-auth-password-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={10}
                      maxLength={128}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      className="sf-auth-eye-btn"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </label>
              )}

              {mode === 'reset' && sent && (
                <>
                  <label className="sf-field">
                    New password
                    <div className="sf-auth-password-wrap">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={10}
                        maxLength={128}
                        autoComplete="new-password"
                        placeholder="At least 10 characters"
                      />
                      <button
                        type="button"
                        className="sf-auth-eye-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                  <ul className="sf-auth-rules" aria-label="Password requirements">
                    <li className={hasLength ? 'is-met' : undefined}>
                      <Check size={13} aria-hidden="true" />
                      <span>At least 10 characters</span>
                    </li>
                    <li className={hasLetter && hasNumber ? 'is-met' : undefined}>
                      <Check size={13} aria-hidden="true" />
                      <span>Includes letters and numbers</span>
                    </li>
                  </ul>
                </>
              )}

              {error && (
                <div className="sf-alert error" role="alert">
                  {error}
                </div>
              )}
              {notice && (
                <div className="sf-alert success" role="status">
                  {notice}
                </div>
              )}

              <div className="sf-auth-actions">
                {mode === 'signup' && step > 1 && (
                  <button
                    className="sf-btn sf-btn-secondary"
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                  >
                    Back
                  </button>
                )}
                <button className="sf-btn sf-btn-accent sf-auth-submit-btn" disabled={busy}>
                  {busy
                    ? 'Please wait…'
                    : mode === 'signup'
                    ? step < 4
                      ? 'Continue'
                      : 'Create account'
                    : mode === 'login'
                    ? 'Sign in'
                    : sent
                    ? 'Update password'
                    : 'Send reset code'}
                  {!busy && <ArrowRight size={16} />}
                </button>
              </div>
            </form>

            <div className="sf-auth-switch">
              {mode === 'login' ? (
                <>
                  New to {shopName}?{' '}
                  <button type="button" onClick={() => changeMode('signup')}>
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => changeMode('login')}>
                    Sign in
                  </button>
                </>
              )}
            </div>
          </section>

          {mode === 'signup' && (
            <p className="sf-auth-terms">
              By proceeding, you agree to {shopName}&apos;s{' '}
              <a
                href="/shop-terms"
                onClick={(e) => {
                  e.preventDefault();
                  onPolicyNavigate('shop-terms');
                }}
              >
                Terms &amp; Conditions
              </a>{' '}
              and{' '}
              <a
                href="/shop-privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onPolicyNavigate('shop-privacy');
                }}
              >
                Privacy Policy
              </a>
              .
            </p>
          )}
        </div>

        <footer className="sf-auth-footer">
          <span className="sf-auth-footer-trust">
            <Lock size={13} aria-hidden="true" />
            <span>Encrypted buyer access · M-PESA &amp; Card verified</span>
          </span>
          <span>{shopName || 'KINGSLEY COLLECTION'}</span>
        </footer>
      </section>

      <aside className="sf-auth-aside" aria-label="Buyer account benefits">
        <img
          src={authShowcaseImg}
          alt=""
          className="sf-auth-aside-bg"
          aria-hidden="true"
          referrerPolicy="no-referrer"
        />
        <div className="sf-auth-aside-scrim" aria-hidden="true" />

        <div className="sf-auth-aside-content">
          <div className="sf-auth-aside-kicker">{shopName}</div>
          <h2>Faster checkout, clear receipts, and live delivery updates.</h2>
          <p>
            Save your delivery details once, keep your wishlist synced across visits, and follow
            every order directly with {shopName}.
          </p>
          <ul className="sf-auth-aside-list">
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Track live M-PESA payments, order status, and digital receipts</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Save Kenya delivery addresses and wishlist items across devices</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Message {shopName} directly regarding any order or dispatch</span>
            </li>
          </ul>
        </div>

        <div className="sf-auth-aside-foot">
          <strong>Private buyer workspace</strong>
          <span>Protected by verified email codes · Nairobi, Kenya</span>
        </div>
      </aside>
    </main>
  );
}
