import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadStripe, resetStripeLoader, STRIPE_SCRIPT_URL } from './stripe';

let appended;

beforeEach(() => {
    appended = [];
    resetStripeLoader();
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {
        createElement: () => ({ remove: vi.fn() }),
        head: { appendChild: (el) => appended.push(el) },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('loadStripe', () => {
    it('refuses to start without a publishable key', async () => {
        await expect(loadStripe('')).rejects.toThrow('not configured');
        expect(appended).toHaveLength(0);
    });

    it('loads Stripe.js once from Stripe and starts it with the key', async () => {
        const instance = {};
        const first = loadStripe('pk_test_1');
        expect(appended).toHaveLength(1);
        expect(appended[0].src).toBe(STRIPE_SCRIPT_URL);

        window.Stripe = vi.fn(() => instance);
        appended[0].onload();

        expect(await first).toBe(instance);
        await loadStripe('pk_test_1');
        expect(appended).toHaveLength(1);
        expect(window.Stripe).toHaveBeenCalledWith('pk_test_1');
    });

    it('lets a failed load be tried again', async () => {
        const first = loadStripe('pk_test_1');
        appended[0].onerror();
        await expect(first).rejects.toThrow('could not be loaded');
        expect(appended[0].remove).toHaveBeenCalled();

        loadStripe('pk_test_1').catch(() => {});
        expect(appended).toHaveLength(2);
    });

    it('fails when the script loads but Stripe does not start', async () => {
        const first = loadStripe('pk_test_1');
        appended[0].onload();
        await expect(first).rejects.toThrow('did not start');
    });
});
