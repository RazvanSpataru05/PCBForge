import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import usePageMeta from '../components/usePageMeta';

function LoginPage() {
    usePageMeta({ title: 'Log in', description: 'Log in to PCB Forge to open your circuit board designs, their versions and the templates you bought.', path: '/login', indexable: true });
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();

    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login({ email, password });
            navigate('/');
        } catch (err) {
            if (err.status === 400) {
                setError('Please fill in both fields.');
            } else {
                setError(err.message);
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <AuthLayout
            title="Log in"
            subtitle="Open your boards and templates where you left them."
            switchText={<>No account yet? <Link to="/register">Create one</Link></>}
        >
            <form className="auth-form" onSubmit={handleSubmit}>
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
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>

                {error && <p className="auth-form__error" role="alert">{error}</p>}

                <button type="submit" className="auth-form__submit" disabled={loading}>
                    {loading ? 'Logging in…' : 'Log in'}
                </button>
            </form>
        </AuthLayout>
    );
}

export default LoginPage;
