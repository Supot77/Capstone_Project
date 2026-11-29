import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, vi } from 'vitest';

const DATA_DIR = resolve(process.cwd(), 'public', 'data');
const ALLOWED_DATA_FILES = new Set([
  'units.json',
  'households.json',
  'quotas.json',
  'repairs.json',
  'inspections.json',
  'emails.json'
]);

// Cache raw fixture strings once; each fetch returns a fresh Response so JSON.parse isolates tests.
const cachedDataFixtures = new Map<string, string>();
for (const filename of ALLOWED_DATA_FILES) {
  cachedDataFixtures.set(filename, readFileSync(resolve(DATA_DIR, filename), 'utf8'));
}

type FetchOverride = (url: URL, init?: RequestInit) => Promise<Response> | Response | null;
let customFetchOverride: FetchOverride | null = null;

export function setMockFetchOverride(handler: FetchOverride | null): void {
  customFetchOverride = handler;
}

export function mockDataFetchError(status = 500, message = 'Simulated fixture load error'): void {
  customFetchOverride = (url) => {
    if (url.pathname.startsWith('/data/')) {
      return new Response(JSON.stringify({ error: message }), {
        status,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return null;
  };
}

function toUrl(input: RequestInfo | URL): URL {
  if (input instanceof URL) return input;
  if (typeof input === 'string') return new URL(input, 'http://localhost/');
  return new URL(input.url, 'http://localhost/');
}

const guardedFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = toUrl(input);

  if (customFetchOverride) {
    const overridden = await customFetchOverride(url, init);
    if (overridden) return overridden;
  }

  const isLocalOrigin = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (!isLocalOrigin) {
    throw new Error(`External fetch blocked in offline test suite: ${url.href}`);
  }

  if (url.pathname.startsWith('/data/')) {
    const filename = url.pathname.slice('/data/'.length);
    const raw = cachedDataFixtures.get(filename);
    if (raw !== undefined) {
      return new Response(raw, {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ error: `Unknown fixture path: ${url.pathname}` }), {
      status: 501,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (url.pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: `No mock handler registered for ${url.pathname}` }), {
      status: 501,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  throw new Error(`Unexpected local fetch blocked in offline test suite: ${url.pathname}`);
});

vi.stubGlobal('fetch', guardedFetch);

const createMemoryStorage = (): Storage => {
  let values: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(values).length;
    },
    clear() {
      values = {};
    },
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null;
    },
    key(index) {
      return Object.keys(values)[index] ?? null;
    },
    removeItem(key) {
      delete values[key];
    },
    setItem(key, value) {
      values[key] = String(value);
    }
  };
};

for (const target of [globalThis, window]) {
  Object.defineProperty(target, 'localStorage', { configurable: true, value: createMemoryStorage() });
  Object.defineProperty(target, 'sessionStorage', { configurable: true, value: createMemoryStorage() });
}

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
}

if (typeof globalThis.ResizeObserver !== 'function') {
  class MockResizeObserver implements ResizeObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
}

window.scrollTo = vi.fn();
window.print = vi.fn();

if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ||= function showModalStub() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ||= function closeStub() {
    this.removeAttribute('open');
  };
}

afterEach(() => {
  cleanup();
  customFetchOverride = null;
  guardedFetch.mockClear();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.location.hash = '';
});
