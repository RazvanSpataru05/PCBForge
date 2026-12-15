import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_DESCRIPTION, SITE_URL, pageTitle } from '../shared/usePageMeta';

const root = join(import.meta.dirname, '..', '..');
const read = (file) => readFileSync(join(root, file), 'utf-8');

const sourceFiles = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.jsx$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
});

describe('page titles', () => {
    it('name the page first and the site last', () => {
        expect(pageTitle('Log in')).toBe('Log in | PCB Forge');
    });

    it('describe the site on the home page', () => {
        expect(pageTitle()).toBe('PCB Forge: design and sell circuit boards in your browser');
    });

    it('keep the default description within the length search results show', () => {
        expect(DEFAULT_DESCRIPTION.length).toBeGreaterThanOrEqual(70);
        expect(DEFAULT_DESCRIPTION.length).toBeLessThanOrEqual(160);
    });
});

describe('index.html', () => {
    const html = read('index.html');

    it('has a title, a description, a canonical link and a language before any script runs', () => {
        expect(html).toContain('<html lang="en">');
        expect(html).toContain(`<title>${pageTitle()}</title>`);
        expect(html).toContain(`<meta name="description" content="${DEFAULT_DESCRIPTION}" />`);
        expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/" />`);
        expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1.0" />');
    });
});

describe('robots.txt', () => {
    const robots = read('public/robots.txt');

    it('lets crawlers in and points them to the sitemap', () => {
        expect(robots).toMatch(/^User-agent: \*$/m);
        expect(robots).toMatch(/^Allow: \/$/m);
        expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
    });

    it.each(['/api/', '/editor', '/profile', '/admin', '/marketplace/', '/checkout/'])(
        'keeps crawlers out of private page %s',
        (path) => expect(robots).toMatch(new RegExp(`^Disallow: ${path}$`, 'm')),
    );
});

describe('sitemap.xml', () => {
    const sitemap = read('public/sitemap.xml');
    const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

    it('lists only the public pages, on the real domain', () => {
        expect(urls).toEqual([`${SITE_URL}/`, `${SITE_URL}/register`, `${SITE_URL}/login`]);
    });

    it('lists exactly the pages that ask to be indexed', () => {
        const indexed = sourceFiles('src')
            .flatMap((file) => [...read(file).matchAll(/usePageMeta\(\{[^}]*path: '([^']+)'[^}]*indexable: true/g)])
            .map((m) => `${SITE_URL}${m[1]}`);
        expect(indexed.sort()).toEqual([...urls].sort());
    });

    it('does not list a page that robots.txt blocks', () => {
        const blocked = [...read('public/robots.txt').matchAll(/^Disallow: (.+)$/gm)].map((m) => m[1]);
        for (const url of urls) {
            const path = url.slice(SITE_URL.length);
            expect(blocked.some((prefix) => path.startsWith(prefix))).toBe(false);
        }
    });
});

describe('every page sets its own title', () => {
    it.each([
        'src/home/Home.jsx', 'src/auth/LoginPage.jsx', 'src/auth/RegisterPage.jsx', 'src/profile/ProfilePage.jsx',
        'src/admin/AdminPage.jsx', 'src/marketplace/MarketplacePage.jsx', 'src/marketplace/CheckoutCompletePage.jsx', 'src/editor/EditorPage.jsx',
    ])('%s', (file) => expect(read(file)).toMatch(/usePageMeta\(\{/));
});

describe('images', () => {
    it.each(sourceFiles('src'))('%s gives every <img> an alt attribute', (file) => {
        const tags = read(file).match(/<img\b[\s\S]*?\/>/g) ?? [];
        for (const tag of tags) expect(tag).toMatch(/\balt=/);
    });
});
