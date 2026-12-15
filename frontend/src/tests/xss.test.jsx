import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import TemplateCard from '../profile/TemplateCard';
import LatestTemplates from '../home/LatestTemplates';
import TemplateSlideshow from '../home/TemplateSlideshow';
import { imageUrl } from '../services/imageService';
import { CONTENT_SECURITY_POLICY } from '../../vite.config';

const PAYLOADS = [
    '<img src=x onerror="alert(1)">',
    '<script>alert(1)</script>',
    '"><svg onload=alert(1)>',
    "' onmouseover='alert(1)",
];

const template = (payload) => ({
    id: 7,
    name: `Board ${payload}`,
    description: `About ${payload}`,
    authorName: `Ana ${payload}`,
    previewImagePath: 'previews/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
    isPublic: true,
    canOpen: true,
    versionCount: 2,
});

const render = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>);

function tagsOf(html) {
    const value = String.raw`(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?`;
    const attribute = new RegExp(String.raw`\s+([^\s=>/]+)` + value, 'g');
    const tag = new RegExp(String.raw`<([a-z][a-z0-9]*)((?:\s+[^\s=>/]+` + value + String.raw`)*)\s*/?>`, 'gi');
    return [...html.matchAll(tag)].map(([, name, attrs]) => ({
        name: name.toLowerCase(),
        attributes: [...attrs.matchAll(attribute)].map(([, attr, dq, sq, bare]) => ({ name: attr.toLowerCase(), value: dq ?? sq ?? bare })),
    }));
}

function expectNoInjectedMarkup(html) {
    const tags = tagsOf(html);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.map((t) => t.name)).not.toContain('script');
    for (const tag of tags) {
        for (const attr of tag.attributes) {
            expect(attr.name.startsWith('on'), `${tag.name} has ${attr.name}`).toBe(false);
        }
        if (tag.name === 'img') {
            expect(tag.attributes.find((a) => a.name === 'src')?.value).not.toBe('x');
        }
    }
    expect(tags.filter((t) => t.name === 'svg' && t.attributes.some((a) => a.name === 'onload'))).toHaveLength(0);
}

describe.each(PAYLOADS)('user text %s', (payload) => {
    it('is shown as plain text on the profile template card', () => {
        const html = render(<TemplateCard template={template(payload)} onEdit={() => {}} />);

        expectNoInjectedMarkup(html);
        expect(html).toContain('Board ');
    });

    it('is shown as plain text in the newest templates grid', () => {
        const html = render(<LatestTemplates templates={[template(payload)]} loggedIn />);

        expectNoInjectedMarkup(html);
    });

    it('is shown as plain text in the home slideshow', () => {
        const html = render(<TemplateSlideshow templates={[template(payload)]} />);

        expectNoInjectedMarkup(html);
    });
});

describe('escaping', () => {
    it('turns angle brackets into harmless entities', () => {
        const html = render(<TemplateCard template={template('<b>bold</b>')} onEdit={() => {}} />);

        expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
    });

    it('escapes quotes inside attributes so they cannot close the attribute', () => {
        const html = render(<TemplateCard template={template('" autofocus onfocus="alert(1)')} onEdit={() => {}} />);

        expect(html).toContain('aria-label="Edit Board &quot; autofocus onfocus=&quot;alert(1)"');
    });
});

describe('image urls', () => {
    it('always point inside the image api, even for a javascript: value', () => {
        expect(imageUrl('javascript:alert(1)')).toBe('/api/images/javascript:alert(1)');
        expect(imageUrl('previews/a.jpg').startsWith('/api/images/')).toBe(true);
    });
});

describe('content security policy', () => {
    const directives = Object.fromEntries(
        CONTENT_SECURITY_POLICY.split('; ').map((d) => {
            const [name, ...values] = d.split(' ');
            return [name, values];
        }),
    );

    it('allows scripts only from our own origin, the captcha provider and Stripe', () => {
        expect(directives['script-src']).toEqual([
            "'self'", 'https://challenges.cloudflare.com', 'https://js.stripe.com', 'https://*.js.stripe.com',
        ]);
    });

    it('allows frames only from the captcha provider and Stripe', () => {
        expect(directives['frame-src']).toEqual([
            'https://challenges.cloudflare.com', 'https://js.stripe.com', 'https://*.js.stripe.com', 'https://hooks.stripe.com',
        ]);
    });

    it('never allows inline code or eval', () => {
        expect(CONTENT_SECURITY_POLICY).not.toContain("'unsafe-inline'");
        expect(CONTENT_SECURITY_POLICY).not.toContain("'unsafe-eval'");
    });

    it('blocks plugins, foreign forms, base tag tricks and framing', () => {
        expect(directives['object-src']).toEqual(["'none'"]);
        expect(directives['form-action']).toEqual(["'self'"]);
        expect(directives['base-uri']).toEqual(["'self'"]);
        expect(directives['frame-ancestors']).toEqual(["'none'"]);
    });

    it('lets the app talk only to its own api and the Stripe api', () => {
        expect(directives['connect-src']).toEqual(["'self'", 'https://api.stripe.com']);
    });

    it('allows outside images only from Stripe', () => {
        expect(directives['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https://*.stripe.com']);
    });
});
