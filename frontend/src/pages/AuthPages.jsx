// Login and Register pages share one layout
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Alert } from '../components/ui';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Where to go after logging in. Only pages of our own site are allowed.
function useNextPage() {
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function AuthLayout({ image, heading, subheading, children }) {
  return (
    <div className="grid min-h-[calc(100vh-70px)] min-[900px]:grid-cols-2">
      <div className="relative hidden bg-cover bg-center min-[900px]:block" style={{ backgroundImage: `url('${image}')` }}>
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 to-navy-950/10" />
        <div className="absolute inset-x-12 bottom-12 z-10">
          <h2 className="mb-2 text-[3.4rem] leading-[0.95]">{heading}</h2>
          <p className="text-muted">{subheading}</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px]">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const nextPage = useNextPage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setIsBusy(true);
    try {
      await login(email.trim(), password);
      navigate(nextPage);
    } catch (problem) {
      setError(problem.message);
      setIsBusy(false);
    }
  }

  return (
    <AuthLayout
      image="https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=70"
      heading="Your lane is waiting."
      subheading="Log in to confirm bookings and manage your sessions."
    >
      <h1 className="mb-1.5 text-5xl">Log in</h1>
      <p className="mb-7 text-muted">Welcome back. Enter your email and password.</p>
      <Alert>{error}</Alert>
      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-[18px]">
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="mb-[18px]">
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={isBusy}>{isBusy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-muted">
        New to SportSpace? <Link className="text-teal" to={'/register' + (nextPage !== '/' ? '?next=' + encodeURIComponent(nextPage) : '')}>Create an account</Link>
      </p>
      <div className="mt-7 rounded-[10px] border border-dashed border-line px-4 py-3.5 text-sm text-muted">
        <strong className="text-ink">Demo accounts</strong> (from the example data)<br />
        User: alex@example.com / password123<br />
        Admin: admin@sportspace.com / admin123
      </div>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const nextPage = useNextPage();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  // One change handler for all three inputs (uses the input's name)
  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    // Quick checks for a nicer experience - the backend checks everything again
    if (form.name.trim().length < 2) return setError('Please enter your name (at least 2 characters).');
    if (!EMAIL_PATTERN.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');

    setIsBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate(nextPage);
    } catch (problem) {
      setError(problem.message);
      setIsBusy(false);
    }
  }

  return (
    <AuthLayout
      image="https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=70"
      heading="Courts, pools and coaches. One account."
      subheading="Free to join. You only pay for the sessions you book."
    >
      <h1 className="mb-1.5 text-5xl">Create account</h1>
      <p className="mb-7 text-muted">It takes less than a minute.</p>
      <Alert>{error}</Alert>
      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-[18px]">
          <label className="label" htmlFor="name">Full name</label>
          <input className="input" id="name" name="name" autoComplete="name" value={form.name} onChange={handleChange} />
        </div>
        <div className="mb-[18px]">
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} />
        </div>
        <div className="mb-[18px]">
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={handleChange} />
          <p className="mt-1 text-sm text-muted">At least 6 characters.</p>
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={isBusy}>{isBusy ? 'Creating account...' : 'Create account'}</button>
      </form>
      <p className="mt-5 text-center text-muted">
        Already have an account? <Link className="text-teal" to={'/login' + (nextPage !== '/' ? '?next=' + encodeURIComponent(nextPage) : '')}>Log in</Link>
      </p>
    </AuthLayout>
  );
}
