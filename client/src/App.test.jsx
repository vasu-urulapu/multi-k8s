// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';

const answer = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
let api;
beforeEach(() => {
  window.history.pushState({}, '', '/');
  api = { '/api/values/all': answer([{ number: 7 }]), '/api/values/current': answer({ 7: '21' }), post: answer({ working: true }, 202) };
  vi.stubGlobal('fetch', vi.fn(async (url, options) => (options?.method === 'POST' ? api.post : api[url])));
});
afterEach(() => (cleanup(), vi.unstubAllGlobals()));

const submit = (value) => {
  fireEvent.change(screen.getByLabelText(/Enter your index/), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
};

test('shows results and sends a new index', async () => {
  render(<App />);
  await screen.findByText('For index 7 I calculated 21');
  submit('9');
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/values', expect.objectContaining({ method: 'POST', body: '{"index":"9"}' })));
});

test('says what went wrong', async () => {
  api.post = answer({ error: 'index must be a whole number from 0 to 40' }, 422);
  render(<App />);
  await screen.findByText('For index 7 I calculated 21');
  submit('12');
  expect((await screen.findByRole('alert')).textContent).toMatch(/whole number/);
});

test('opens the other page', async () => {
  render(<App />);
  fireEvent.click(screen.getByText('Other Page'));
  await screen.findByText(/some other page/);
});
