import { useEffect, useState } from 'react';
import axios from 'axios';
import { HeartPulse } from 'lucide-react';

export type User = { id: string; email: string; displayName: string };

/** A fresh CSRF header. The token changes at login and logout, so fetch it before each change. */
export async function csrf() {
  const { data } = await axios.get<{ token: string }>('/api/v1/auth/csrf');
  return { headers: { 'X-CSRF-TOKEN': data.token } };
}

const field = 'mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700';

export function AuthGate({ children }: { children: (user: User, logout: () => Promise<void>) => React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get<User>('/api/v1/auth/me').then(r => setUser(r.data)).catch(() => {}).finally(() => setChecking(false));
    // Return to sign-in if the session has expired.
    const id = axios.interceptors.response.use(r => r, async e => {
      if (e.config?.url?.startsWith('/api/v1/diary') && [401, 403].includes(e.response?.status)) {
        await axios.get('/api/v1/auth/me').catch(() => { setUser(null); setError('Your session ended. Sign in again.'); });
      }
      return Promise.reject(e);
    });
    return () => axios.interceptors.response.eject(id);
  }, []);

  async function logout() {
    await axios.post('/api/v1/auth/logout', null, await csrf());
    setError('');
    setRegister(false);
    setUser(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // The backend rejects unknown fields, so login sends only email and password.
    const login = { email: String(data.get('email')), password: String(data.get('password')) };
    setBusy(true);
    setError('');
    try {
      if (register) {
        await axios.post('/api/v1/auth/register', { ...login, displayName: String(data.get('displayName')), acceptedPrivacy: data.get('consent') === 'on' }, await csrf());
        setRegister(false);
      }
      const response = await axios.post<User>('/api/v1/auth/login', login, await csrf());
      setUser(response.data);
    } catch (e) {
      const status = axios.isAxiosError(e) ? e.response?.status : undefined;
      if (status === 409) setError('That email already has an account. Sign in instead.');
      else if (!status || status >= 500) setError('The server is unavailable. Try again shortly.');
      else setError(register ? 'Could not create the account. Check your name, email and password.' : 'Could not sign in. Check your email and password.');
    } finally {
      setBusy(false);
    }
  }

  if (checking) return <p role="status" className="p-8 text-center text-sm text-slate-600">Loading…</p>;
  if (user) return <>{children(user, logout)}</>;

  return <main className="flex min-h-screen items-center justify-center bg-[#f7f9f6] px-5 py-10 text-[#263f39]">
    <div className="w-full max-w-md">
      <div className="mb-6 flex items-center justify-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2d545e] text-white"><HeartPulse className="h-6 w-6" /></span><span className="text-xl font-semibold">ibs care <span className="text-[#588375]">ai</span></span></div>
      <section className="rounded-2xl border border-[#e6ebe8] bg-white p-6">
        <h1 className="text-2xl font-semibold">{register ? 'Create your account' : 'Sign in'}</h1>
        <p className="mt-2 text-sm text-slate-600">This is a demo. Use test data only.</p>
        <form key={String(register)} onSubmit={submit} className="mt-5 space-y-4">
          {register && <label className="block text-sm font-medium">Name<input className={field} name="displayName" required minLength={2} maxLength={80} autoComplete="name" /></label>}
          <label className="block text-sm font-medium">Email<input className={field} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
          <label className="block text-sm font-medium">Password<input className={field} name="password" type="password" required minLength={register ? 12 : undefined} maxLength={72} autoComplete={register ? 'new-password' : 'current-password'} />{register && <span className="mt-1 block text-xs font-normal text-slate-600">At least 12 characters</span>}</label>
          {register && <>
            <details className="rounded-lg bg-[#f2f6ef] p-3 text-xs leading-5 text-slate-700"><summary className="cursor-pointer text-sm font-medium">Privacy notice</summary>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>We store your name, email, a hashed password and your diary entries, to run your diary.</li>
                <li>Other users cannot see your entries. Whoever runs the server or database can, and the app does not encrypt them.</li>
                <li>A cookie keeps you signed in. Server logs record IP addresses. Fonts load from Google, which receives your IP address.</li>
                <li>No entries are sent to an outside AI service.</li>
                <li>You can delete your account and entries in Profile &amp; settings. Copies in any backups are not removed by this.</li>
                <li>Questions go to the person who runs this copy of the app.</li>
              </ul>
            </details>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1 h-4 w-4" />I have read the privacy notice and agree. I will use test data only.</label>
          </>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="min-h-11 w-full rounded-lg bg-[#2d545e] px-4 text-sm font-medium text-white hover:bg-[#24454d] disabled:opacity-60">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        <button type="button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }} className="mt-3 min-h-11 w-full text-sm font-medium text-[#356b60]">{register ? 'I already have an account' : 'Create an account'}</button>
      </section>
    </div>
  </main>;
}
