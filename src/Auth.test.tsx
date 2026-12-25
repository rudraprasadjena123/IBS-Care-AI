// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { AuthGate } from './Auth';

const user = { id: '1', email: 'a@example.com', displayName: 'Asha' };
let signedIn = false;

beforeEach(() => {
  signedIn = false;
  vi.spyOn(axios, 'get').mockImplementation(async (url: string) => {
    if (url.endsWith('/csrf')) return { data: { token: 't1' } };
    if (signedIn) return { data: user };
    throw new Error('signed out');
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const show = () => render(<AuthGate>{u => <p>Diary of {u.displayName}</p>}</AuthGate>);

async function signIn() {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a-test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

test('hides the diary from signed-out visitors', async () => {
  show();
  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText(/Diary of/)).toBeNull();
});

test('opens the diary for an existing session', async () => {
  signedIn = true;
  show();
  expect(await screen.findByText('Diary of Asha')).toBeTruthy();
});

test('signs in with only email, password and the CSRF token', async () => {
  const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: user });
  show();
  await signIn();
  expect(await screen.findByText('Diary of Asha')).toBeTruthy();
  expect(post).toHaveBeenCalledWith('/api/v1/auth/login',
    { email: user.email, password: 'a-test-password' },
    { headers: { 'X-CSRF-TOKEN': 't1' } });
});

test('shows an error when sign-in fails', async () => {
  vi.spyOn(axios, 'post').mockRejectedValue({ isAxiosError: true, response: { status: 403 } });
  show();
  await signIn();
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not sign in'));
});

test('requires a 12 character password to register', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
  expect(screen.getByLabelText(/^Password/).getAttribute('minlength')).toBe('12');
});

test('requires consent to the privacy notice to register', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
  const box = screen.getByRole<HTMLInputElement>('checkbox');
  expect(box.required).toBe(true);
  expect(box.checked).toBe(false);
});
