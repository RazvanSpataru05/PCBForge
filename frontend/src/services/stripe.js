export const STRIPE_SCRIPT_URL = 'https://js.stripe.com/endive/stripe.js';

let scriptPromise = null;

export function loadStripe(publishableKey) {
    if (!publishableKey) return Promise.reject(new Error('Payments are not configured'));

    if (!scriptPromise) {
        scriptPromise = new Promise((resolve, reject) => {
            if (window.Stripe) {
                resolve(window.Stripe);
                return;
            }
            const script = document.createElement('script');
            script.src = STRIPE_SCRIPT_URL;
            script.onload = () => {
                if (window.Stripe) {
                    resolve(window.Stripe);
                } else {
                    scriptPromise = null;
                    reject(new Error('Stripe did not start'));
                }
            };
            script.onerror = () => {
                scriptPromise = null;
                script.remove();
                reject(new Error('Stripe could not be loaded'));
            };
            document.head.appendChild(script);
        });
    }

    return scriptPromise.then((Stripe) => Stripe(publishableKey));
}

export function resetStripeLoader() {
    scriptPromise = null;
}
