import { useState } from 'react';
import axios from 'axios';
import { csrf } from './Auth';

export function DeleteAccount() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    setBusy(true);
    setError('');
    try {
      await axios.post('/api/v1/auth/delete-account', { password }, await csrf());
      window.location.assign('/');
    } catch (e) {
      setError(axios.isAxiosError(e) && e.response?.status === 400 ? 'That password is not correct.' : 'Could not delete the account. Try again shortly.');
      setBusy(false);
    }
  }

  return <section className="rounded-2xl border border-red-200 bg-white p-5 lg:p-6">
    <h2 className="font-semibold">Delete your account</h2>
    <p className="mt-2 text-sm leading-6 text-slate-600">This permanently removes your account and all your diary entries. It cannot be undone.</p>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-sm">Enter your password to confirm<input name="password" type="password" required maxLength={72} autoComplete="current-password" className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-700" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="min-h-11 rounded-lg bg-red-700 px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Deleting…' : 'Delete account'}</button>
    </form>
  </section>;
}
