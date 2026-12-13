import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/api';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import TurnstileWidget from '../components/TurnstileWidget';
import usePageMeta from '../hooks/usePageMeta';

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

const PASSWORD_RULES = [
    { label: 'At least 8 characters', test: (p) => p.length >= 8 },
    { label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
    { label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
    { label: 'A digit', test: (p) => /[0-9]/.test(p) },
    { label: 'A symbol', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function RegisterPage() {
    usePageMeta({ title: 'Create an account', description: 'Create a free PCB Forge account to design circuit boards in your browser, keep every version and sell finished boards as templates.', path: '/register', indexable: true });
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState([]);
    const [loading, setLoading] = useState(false);
    const [captchaToken, setCaptchaToken] = useState(null);
    const [captchaReset, setCaptchaReset] = useState(0);

    const navigate = useNavigate();
    const { login } = useAuth();

    async function handleSubmit(e) {
        e.preventDefault();
        setError([]);

        const missing = PASSWORD_RULES.filter((rule) => !rule.test(password));
        if (missing.length > 0) {
            setError(['Password needs: ' + missing.map((rule) => rule.label.toLowerCase()).join(', ') + '.']);
            return;
        }

        if (password.length > 128) {
            setError(['Password must be at most 128 characters long.']);
            return;
        }

        if (password !== confirmPassword) {
            setError(['Passwords do not match.']);
            return;
        }

        if (!captchaToken) {
            setError(['Complete the security check below.']);
            return;
        }

        setLoading(true);

        try {
            await register({ firstName, lastName, email, password, captchaToken });
        } catch (err) {
            setCaptchaReset((n) => n + 1);
            if (err.status === 400 && err.errors) {
                setError(Object.values(err.errors).flat());
            } else if (err.status === 400 || err.status === 409 || err.status === 429) {
                setError([err.message]);
            } else {
                setError(['Something went wrong. Please try again']);
            }
            setLoading(false);
            return;
        }

        try {
            await login({ email, password });
            navigate('/');
        } catch {
            navigate('/login');
        }
    }

    return (
        <AuthLayout
            title="Create an account"
            subtitle="Design boards in the browser and publish them as templates."
            switchText={<>Already have an account? <Link to="/login">Log in</Link></>}
        >
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-form__row">
                    <div className="auth-field">
                        <label htmlFor="firstName">First name</label>
                        <input
                            id="firstName"
                            type="text"
                            autoComplete="given-name"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                        />
                    </div>

                    <div className="auth-field">
                        <label htmlFor="lastName">Last name</label>
                        <input
                            id="lastName"
                            type="text"
                            autoComplete="family-name"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                        />
                    </div>
                </div>

                <div className="auth-field">
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>

                <div className="auth-field">
                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        aria-describedby="password-rules"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <ul id="password-rules" className="password-rules">
                        {PASSWORD_RULES.map((rule) => {
                            const met = rule.test(password);
                            return (
                                <li key={rule.label} className={met ? 'password-rules__item is-met' : 'password-rules__item'}>
                                    <svg className="password-rules__mark" viewBox="0 0 12 12" aria-hidden="true">
                                        {met
                                            ? <path d="M2.5 6.2 5 8.6 9.5 3.6" />
                                            : <circle cx="6" cy="6" r="1.6" />}
                                    </svg>
                                    {rule.label}
                                    <span className="visually-hidden">{met ? ' (done)' : ' (missing)'}</span>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className="auth-field">
                    <label htmlFor="confirmPassword">Confirm password</label>
                    <input
                        id="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                </div>

                <TurnstileWidget
                    siteKey={TURNSTILE_SITE_KEY}
                    action="register"
                    resetSignal={captchaReset}
                    onToken={setCaptchaToken}
                />

                {error.length > 0 && (
                    <ul className="auth-form__error" role="alert">
                        {error.map((msg, i) => (
                            <li key={i}>{msg}</li>
                        ))}
                    </ul>
                )}

                <button type="submit" className="auth-form__submit" disabled={loading}>
                    {loading ? 'Creating account…' : 'Create account'}
                </button>
            </form>
        </AuthLayout>
    );
}

export default RegisterPage;
