import { useEffect } from 'react';

export const SITE_NAME = 'PCB Forge';
export const SITE_URL = 'https://pcbforge.duckdns.org';
export const DEFAULT_DESCRIPTION =
    'Design circuit boards in your browser: place parts, route traces on 2 or 4 layers, keep every version and sell finished boards as templates.';

function setMeta(selector, create, value) {
    let element = document.head.querySelector(selector);
    if (!element) {
        element = create();
        document.head.appendChild(element);
    }
    element.setAttribute(element.tagName === 'LINK' ? 'href' : 'content', value);
}

function metaByName(name) {
    return () => Object.assign(document.createElement('meta'), { name });
}

function metaByProperty(property) {
    return () => {
        const element = document.createElement('meta');
        element.setAttribute('property', property);
        return element;
    };
}

export function pageTitle(title) {
    return title ? `${title} | ${SITE_NAME}` : `${SITE_NAME}: design and sell circuit boards in your browser`;
}

export default function usePageMeta({ title, description = DEFAULT_DESCRIPTION, path, indexable = false }) {
    useEffect(() => {
        const fullTitle = pageTitle(title);
        document.title = fullTitle;
        setMeta('meta[name="description"]', metaByName('description'), description);
        setMeta('meta[name="robots"]', metaByName('robots'), indexable ? 'index, follow' : 'noindex, nofollow');
        setMeta('meta[property="og:title"]', metaByProperty('og:title'), fullTitle);
        setMeta('meta[property="og:description"]', metaByProperty('og:description'), description);

        const canonical = document.head.querySelector('link[rel="canonical"]');
        if (indexable && path !== undefined) {
            const href = `${SITE_URL}${path}`;
            setMeta('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), href);
            setMeta('meta[property="og:url"]', metaByProperty('og:url'), href);
        } else {
            canonical?.remove();
            document.head.querySelector('meta[property="og:url"]')?.remove();
        }
    }, [title, description, path, indexable]);
}
