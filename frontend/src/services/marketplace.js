export const MIN_PAID_PRICE = 0.5;
export const MAX_PRICE = 20;

const euro = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatPrice(price) {
    return `${euro.format(Number(price))} €`;
}

export function parsePrice(text) {
    const value = String(text ?? '').trim().replace(',', '.');
    if (value === '') return { price: null, error: null };
    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
        return { price: null, error: 'Use a number with at most 2 decimals, like 4.50.' };
    }
    const price = Number(value);
    if (price !== 0 && (price < MIN_PAID_PRICE || price > MAX_PRICE)) {
        return { price: null, error: 'Paid templates cost 0.50 – 20.00 €.' };
    }
    return { price, error: null };
}

export function templateAction(template, loggedIn) {
    const { id, price, canOpen, isOwner } = template;
    if (canOpen) {
        if (!isOwner && price === 0) return { to: `/editor/${id}`, label: 'Open · free', primary: false };
        return { to: `/editor/${id}`, label: 'Open in the editor', primary: false };
    }
    if (price === null || price === undefined) return null;
    if (!loggedIn) {
        return { to: '/login', label: price === 0 ? 'Log in to open' : 'Log in to buy', primary: false };
    }
    return { to: `/marketplace/${id}`, label: `Purchase · ${formatPrice(price)}`, primary: true };
}
