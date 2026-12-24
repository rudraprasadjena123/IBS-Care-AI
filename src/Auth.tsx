import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type FormEvent,
} from 'react';
import axios from 'axios';
export type User = {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
};
type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (displayName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};
export const api = axios.create({
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});
async function csrfHeaders() {
  const { data } = await api.get<{ token: string }>('/api/v1/auth/csrf');
  return {
    'X-CSRF-TOKEN': data.token,
  };
}
function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data?.detail === 'string') return data.detail;
    if (typeof data?.message === 'string') return data.message;
    if (typeof data === 'string') return data;
    if (error.response?.status === 409) {
      return 'An account with this email already exists.';
    }
    if (error.response?.status === 401) {
      return 'Incorrect email or password.';
    }
    if (!error.response) {
      return 'Cannot connect to the server. Please try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}
const AuthContext = createContext<AuthContextType | null>(null);
function AuthScreen({
  onLogin,
  onRegister,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await onRegister(name.trim(), email.trim(), password);
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9f6] px-5 py-10 font-sans text-[#263f39]">
      <section className="w-full max-w-md rounded-2xl border border-[#e3e9df] bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2d545e] text-xl font-semibold text-white">
            i
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              ibs care <span className="text-[#588375]">ai</span>
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Your personal wellbeing workspace
            </p>
          </div>
        </div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {mode === 'login'
              ? 'Sign in to access your private diary.'
              : 'Create an account to start your personal demonstration diary.'}
          </p>
        </div>
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-[#f1f5ef] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`min-h-10 rounded-md text-sm font-medium ${
              mode === 'login'
                ? 'bg-white text-[#2d545e] shadow-sm'
                : 'text-slate-600'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`min-h-10 rounded-md text-sm font-medium ${
              mode === 'register'
                ? 'bg-white text-[#2d545e] shadow-sm'
                : 'text-slate-600'
            }`}
          >
            Register
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
            <label className="block text-sm font-medium">
              Display name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                placeholder="Your name"
                className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:ring-2 focus:ring-teal-700"
              />
            </label>
          )}
          <label className="block text-sm font-medium">
            Email address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:ring-2 focus:ring-teal-700"
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 12 : 1}
              maxLength={72}
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
              placeholder={
                mode === 'register'
                  ? 'At least 12 characters'
                  : 'Enter your password'
              }
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:ring-2 focus:ring-teal-700"
            />
          </label>
          {mode === 'register' && (
            <p className="text-xs leading-5 text-slate-600">
              Use a password between 12 and 72 characters.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="flex min-h-12 w-full items-center justify-center rounded-lg bg-[#2d545e] px-4 text-sm font-semibold text-white transition hover:bg-[#24454d] disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
        <div className="mt-7 rounded-xl bg-[#f1f5ef] p-4">
          <p className="text-xs leading-5 text-[#526a50]">
            <strong>Demo safety:</strong> IBS Care AI is an educational
            demonstration, not a production healthcare service. Use
            synthetic information only. Do not enter real patient records
            or private health information.
          </p>
        </div>
      </section>
    </main>
  );
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api
      .get<User>('/api/v1/auth/me')
      .then(({ data }) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function login(email: string, password: string) {
    await api.post(
      '/api/v1/auth/login',
      { email, password },
      { headers: await csrfHeaders() },
    );
    // Login rotates the session and clears the previous CSRF token.
    const { data } = await api.get<User>('/api/v1/auth/me');
    setUser(data);
  }
  async function register(
    displayName: string,
    email: string,
    password: string,
  ) {
    await api.post(
      '/api/v1/auth/register',
      { displayName, email, password },
      { headers: await csrfHeaders() },
    );
    // Registration does not automatically authenticate the new account.
    // Fetch a fresh CSRF token and then sign in.
    await login(email, password);
  }
  async function logout() {
    await api.post(
      '/api/v1/auth/logout',
      {},
      { headers: await csrfHeaders() },
    );
    setUser(null);
  }
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9f6] text-sm text-slate-600">
        Checking your session...
      </div>
    );
  }
  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {user ? (
        children
      ) : (
        <AuthScreen onLogin={login} onRegister={register} />
      )}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
export { csrfHeaders };

