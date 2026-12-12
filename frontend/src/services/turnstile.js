export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
const SCRIPT_URL = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;

let scriptPromise = null;

export function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);

    if (!scriptPromise) {
        scriptPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = SCRIPT_URL;
            script.onload = () => {
                if (window.turnstile) {
                    resolve(window.turnstile);
                } else {
                    scriptPromise = null;
                    reject(new Error('Turnstile did not start'));
                }
            };
            script.onerror = () => {
                scriptPromise = null;
                script.remove();
                reject(new Error('Turnstile could not be loaded'));
            };
            document.head.appendChild(script);
        });
    }

    return scriptPromise;
}

export function resetTurnstileLoader() {
    scriptPromise = null;
}
