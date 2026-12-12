const TURNSTILE = 'https://challenges.cloudflare.com'
const STRIPE_JS = 'https://js.stripe.com https://*.js.stripe.com'

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' ${TURNSTILE} ${STRIPE_JS}`,
  `frame-src ${TURNSTILE} ${STRIPE_JS} https://hooks.stripe.com`,
  "style-src 'self'",
  "img-src 'self' data: blob: https://*.stripe.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.stripe.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export const META_POLICY = CONTENT_SECURITY_POLICY
  .split('; ')
  .filter((directive) => !directive.startsWith('frame-ancestors'))
  .join('; ')

export const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'camera=()',
  'display-capture=()',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'payment=()',
  'usb=()',
].join(', ')

export const HSTS = 'max-age=31536000; includeSubDomains'

export const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': PERMISSIONS_POLICY,
  'Cross-Origin-Opener-Policy': 'same-origin',
}

const BLOCKED_FILES = '(^\\.|\\.(map|bak|old|orig|swp|log|env|ini|conf|sql|sh)$|~$)'

export function buildHtaccess(headers = SECURITY_HEADERS) {
  const headerLines = Object.entries(headers).map(([name, value]) => {
    if (value.includes('"')) throw new Error(`Header ${name} cannot contain double quotes`)
    return `Header always set ${name} "${value}"`
  })

  return [
    'Options -Indexes',
    'ServerSignature Off',
    'DirectoryIndex index.html',
    '',
    'RewriteEngine On',
    '',
    'RewriteCond %{REQUEST_URI} !^/\\.well-known/acme-challenge/',
    'RewriteCond %{HTTPS} off',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]',
    '',
    'RewriteRule ^api(/|$) - [L]',
    '',
    'RewriteCond %{REQUEST_FILENAME} !-f',
    'RewriteCond %{REQUEST_FILENAME} !-d',
    'RewriteRule ^ /index.html [L]',
    '',
    `<FilesMatch "${BLOCKED_FILES}">`,
    '    Require all denied',
    '</FilesMatch>',
    '',
    `Header always set Strict-Transport-Security "${HSTS}" "expr=%{HTTPS} == 'on'"`,
    ...headerLines,
    'Header always unset X-Powered-By',
    '',
    '<If "%{REQUEST_URI} =~ m#^/assets/#">',
    '    Header set Cache-Control "public, max-age=31536000, immutable"',
    '</If>',
    '<Else>',
    '    Header set Cache-Control "no-cache"',
    '</Else>',
    '',
  ].join('\n')
}
