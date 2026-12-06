import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ErrorBanner from '../components/ErrorBanner';
import FormField from '../components/FormField';

export default function LoginPage() {
    const { isAuthenticated, login, sessionMessage } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [identifier, setIdentifier] = useState(''); // username OR email, the backend accepts either
    const [password, setPassword] = useState('');
    const [loginError, setLoginError] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Where ProtectedRoute was sending the user before it redirected here
    const destination = location.state?.from || '/employees';
    if (isAuthenticated) return <Navigate to={destination} replace />;

    async function handleSubmit(event) {
        event.preventDefault();
        setLoginError(null);
        setIsSubmitting(true);
        const trimmedIdentifier = identifier.trim();
        // Contains "@" -> treat as email, otherwise username (matches the backend's login rules)
        const credentials = trimmedIdentifier.includes('@')
            ? { email: trimmedIdentifier, password }
            : { username: trimmedIdentifier, password };
        try {
            await login(credentials);
            navigate(destination, { replace: true });
        } catch (error) {
            setLoginError(error); // 401 wrong password, 429 too many attempts, network error...
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="card auth-card">
            <h1>Log in</h1>
            {location.state?.signedUp && <div className="banner banner-success" role="status">Account created. Please log in.</div>}
            {sessionMessage && <div className="banner banner-warning" role="status">{sessionMessage}</div>}
            <ErrorBanner error={loginError} />
            <form onSubmit={handleSubmit} noValidate>
                <FormField label="Username or email" name="identifier" autoComplete="username" required
                    value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
                <FormField label="Password" name="password" type="password" autoComplete="current-password" required
                    value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="submit" className="button" disabled={isSubmitting || !identifier || !password}>
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </button>
            </form>
            <p className="muted">No account yet? <Link to="/signup">Sign up</Link></p>
        </section>
    );
}
