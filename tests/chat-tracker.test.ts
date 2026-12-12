// SPDX-License-Identifier: GPL-3.0-only
import { expect, it, vi } from 'vitest';
import { createChatTracker } from '@/lib/chat-tracker';
import { claude } from '@/lib/platforms/claude';

const A = '0f8fad5b-d9cb-469f-a165-70867728950e';
const B = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

it('tracks the open chat across SPA navigations', () => {
  let href = 'https://claude.ai/new';
  const tracker = createChatTracker(claude, () => href);
  const cb = vi.fn();
  tracker.subscribe(cb);
  expect(tracker.current()).toBeNull();

  href = `https://claude.ai/chat/${A}`;
  tracker.check();
  expect(tracker.current()).toBe(A);

  href = `https://claude.ai/chat/${A}?foo=1`; // same conversation: no notification
  tracker.check();

  href = `https://claude.ai/chat/${B}`;
  tracker.check();
  href = 'https://claude.ai/projects';
  tracker.check();

  expect(cb.mock.calls).toEqual([[A], [B], [null]]);
});

it('stops notifying after unsubscribe', () => {
  let href = 'https://claude.ai/new';
  const tracker = createChatTracker(claude, () => href);
  const cb = vi.fn();
  const stop = tracker.subscribe(cb);
  stop();
  href = `https://claude.ai/chat/${A}`;
  tracker.check();
  expect(cb).not.toHaveBeenCalled();
});

it('accepts the new URL explicitly (navigation events fire before location updates)', () => {
  const tracker = createChatTracker(claude, () => 'https://claude.ai/new');
  tracker.check(`https://claude.ai/chat/${A}`);
  expect(tracker.current()).toBe(A);
});
