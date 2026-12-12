import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTurnstile, resetTurnstileLoader, TURNSTILE_ORIGIN } from './turnstile';

let appended;

beforeEach(() => {
    appended = [];
    resetTurnstileLoader();
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {
        createElement: () => ({ remove: vi.fn() }),
        head: { appendChild: (el) => appended.push(el) },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('turnstile loader', () => {
    it('loads the official script once in explicit mode', async () => {
        const first = loadTurnstile();
        const second = loadTurnstile();

        expect(appended).toHaveLength(1);
        expect(appended[0].src).toBe(`${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`);

        window.turnstile = { render: vi.fn() };
        appended[0].onload();

        expect(await first).toBe(window.turnstile);
        expect(await second).toBe(window.turnstile);
    });

    it('does not add the script again once it is ready', async () => {
        window.turnstile = { render: vi.fn() };

        expect(await loadTurnstile()).toBe(window.turnstile);
        expect(appended).toHaveLength(0);
    });

    it('reports a blocked script and tries again on the next call', async () => {
        const failed = loadTurnstile();
        appended[0].onerror();

        await expect(failed).rejects.toThrow('could not be loaded');
        expect(appended[0].remove).toHaveBeenCalled();

        loadTurnstile();
        expect(appended).toHaveLength(2);
    });

    it('reports a script that loaded but did not start', async () => {
        const failed = loadTurnstile();
        appended[0].onload();

        await expect(failed).rejects.toThrow('did not start');
    });
});
