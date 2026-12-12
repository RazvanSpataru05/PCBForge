import { describe, expect, it } from 'vitest';
import { formatPrice, parsePrice, templateAction } from './marketplace';

describe('formatPrice', () => {
    it('always shows two decimals and the euro sign', () => {
        expect(formatPrice(12)).toBe('12.00 €');
        expect(formatPrice(0.5)).toBe('0.50 €');
        expect(formatPrice('7.5')).toBe('7.50 €');
    });
});

describe('parsePrice', () => {
    it.each([
        ['0', 0],
        ['0.50', 0.5],
        ['4,50', 4.5],
        [' 20 ', 20],
        ['12.9', 12.9],
    ])('accepts %s', (text, price) => {
        expect(parsePrice(text)).toEqual({ price, error: null });
    });

    it('treats an empty field as no price', () => {
        expect(parsePrice('')).toEqual({ price: null, error: null });
        expect(parsePrice(null)).toEqual({ price: null, error: null });
    });

    it.each(['0.49', '0.01', '20.01', '100'])('refuses %s as outside the limits', (text) => {
        expect(parsePrice(text).error).toBe('Paid templates cost 0.50 – 20.00 €.');
    });

    it.each(['abc', '-1', '1.234', '1e2', '5 €', '.5'])('refuses %s as not a price', (text) => {
        expect(parsePrice(text).error).toMatch(/at most 2 decimals/);
    });
});

describe('templateAction', () => {
    const base = { id: 7, price: 12, canOpen: false, isOwner: false };

    it('sends logged-in buyers of a paid template to the marketplace', () => {
        expect(templateAction(base, true)).toEqual({ to: '/marketplace/7', label: 'Purchase · 12.00 €', primary: true });
    });

    it('asks visitors to log in first', () => {
        expect(templateAction(base, false)).toEqual({ to: '/login', label: 'Log in to buy', primary: false });
        expect(templateAction({ ...base, price: 0 }, false)).toEqual({ to: '/login', label: 'Log in to open', primary: false });
    });

    it('opens free templates directly', () => {
        expect(templateAction({ ...base, price: 0, canOpen: true }, true)).toEqual({ to: '/editor/7', label: 'Open · free', primary: false });
    });

    it('opens bought and own templates in the editor', () => {
        expect(templateAction({ ...base, canOpen: true }, true).label).toBe('Open in the editor');
        expect(templateAction({ ...base, price: 0, canOpen: true, isOwner: true }, true).label).toBe('Open in the editor');
    });

    it('offers nothing for a template without a price', () => {
        expect(templateAction({ ...base, price: null }, true)).toBeNull();
        expect(templateAction({ ...base, price: undefined }, false)).toBeNull();
    });
});
