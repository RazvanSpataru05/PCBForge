import { describe, expect, it } from 'vitest';
import {
    buildHtaccess,
    CONTENT_SECURITY_POLICY,
    HSTS,
    META_POLICY,
    PERMISSIONS_POLICY,
    SECURITY_HEADERS,
} from '../../security-headers.js';

const htaccess = buildHtaccess();
const lines = htaccess.split('\n');

describe('security headers', () => {
    it('include every header the scanners grade', () => {
        expect(Object.keys(SECURITY_HEADERS)).toEqual(expect.arrayContaining([
            'Content-Security-Policy',
            'X-Content-Type-Options',
            'X-Frame-Options',
            'Referrer-Policy',
            'Permissions-Policy',
        ]));
        expect(HSTS).toMatch(/max-age=(\d+)/);
        expect(Number(HSTS.match(/max-age=(\d+)/)[1])).toBeGreaterThanOrEqual(31536000);
    });

    it('use the strict values', () => {
        expect(SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
        expect(SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
        expect(SECURITY_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
        expect(SECURITY_HEADERS['Cross-Origin-Opener-Policy']).toBe('same-origin');
    });

    it('turn off the browser features the app never uses', () => {
        for (const feature of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) {
            expect(PERMISSIONS_POLICY).toContain(`${feature}=()`);
        }
    });

    it('keep frame-ancestors only in the header, where browsers honour it', () => {
        expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
        expect(META_POLICY).not.toContain('frame-ancestors');
        expect(META_POLICY.split('; ')).toEqual(
            CONTENT_SECURITY_POLICY.split('; ').filter((d) => !d.startsWith('frame-ancestors')),
        );
    });
});

describe('generated .htaccess', () => {
    it('sends every security header on every response, errors included', () => {
        for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
            expect(lines).toContain(`Header always set ${name} "${value}"`);
        }
    });

    it('sends HSTS only over https', () => {
        expect(lines).toContain(`Header always set Strict-Transport-Security "${HSTS}" "expr=%{HTTPS} == 'on'"`);
    });

    it('redirects http to https permanently, except for certificate renewal', () => {
        const redirect = lines.indexOf('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]');
        expect(redirect).toBeGreaterThan(0);
        expect(lines[redirect - 1]).toBe('RewriteCond %{HTTPS} off');
        expect(lines[redirect - 2]).toContain('acme-challenge');
    });

    it('serves index.html for app routes but leaves real files and the api alone', () => {
        const fallback = lines.indexOf('RewriteRule ^ /index.html [L]');
        expect(lines[fallback - 1]).toBe('RewriteCond %{REQUEST_FILENAME} !-d');
        expect(lines[fallback - 2]).toBe('RewriteCond %{REQUEST_FILENAME} !-f');
        expect(lines.indexOf('RewriteRule ^api(/|$) - [L]')).toBeLessThan(fallback);
    });

    it('hides folder listings and the server signature', () => {
        expect(lines).toContain('Options -Indexes');
        expect(lines).toContain('ServerSignature Off');
        expect(lines).toContain('Header always unset X-Powered-By');
    });

    it.each(['.env', '.git', 'index-abc.js.map', 'backup.sql', 'site.conf', 'notes.bak', 'deploy.sh', 'draft~'])(
        'blocks the sensitive file %s',
        (file) => {
            const pattern = htaccess.match(/<FilesMatch "(.+)">/)[1];
            expect(new RegExp(pattern).test(file)).toBe(true);
        },
    );

    it.each(['index.html', 'index-abc.js', 'index-abc.css', 'favicon.svg', 'inter-latin.woff2'])(
        'still serves the app file %s',
        (file) => {
            const pattern = htaccess.match(/<FilesMatch "(.+)">/)[1];
            expect(new RegExp(pattern).test(file)).toBe(false);
        },
    );

    it('caches hashed assets for a year and always revalidates the page', () => {
        expect(htaccess).toContain('<If "%{REQUEST_URI} =~ m#^/assets/#">\n    Header set Cache-Control "public, max-age=31536000, immutable"');
        expect(htaccess).toContain('<Else>\n    Header set Cache-Control "no-cache"');
    });

    it('refuses a header value that would break the file', () => {
        expect(() => buildHtaccess({ 'X-Test': 'say "hi"' })).toThrow();
    });
});
