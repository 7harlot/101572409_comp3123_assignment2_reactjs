import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { getFieldErrors } from '../api/errors';
import ErrorBanner from '../components/ErrorBanner';
import FormField from '../components/FormField';

// Same rules as backend/validators/userValidators.js. Checking here gives instant feedback;
// the backend still checks again, because anyone can skip the browser and call the API directly.
function validateSignup({ username, email, password, confirmPassword }) {
    const errors = {};
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) errors.username = 'Username must be 3 to 30 letters, numbers, dots, dashes or underscores';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address';
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        errors.password = 'Password needs 8+ characters with an uppercase letter, a lowercase letter and a number';
    }
    if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';
    return errors;
}

export default function SignupPage() {
    const navigate = useNavigate();
    const [formValues, setFormValues] = useState({ username: '', email: '', password: '', confirmPassword: '' });
    const [fieldErrors, setFieldErrors] = useState({});
    const [requestError, setRequestError] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const updateField = (event) => setFormValues({ ...formValues, [event.target.name]: event.target.value });

    async function handleSubmit(event) {
        event.preventDefault();
        setRequestError(null);
        const clientErrors = validateSignup(formValues);
        setFieldErrors(clientErrors);
        if (Object.keys(clientErrors).length > 0) return;

        setIsSubmitting(true);
        try {
            const { username, email, password } = formValues; // confirmPassword never leaves the browser
            await authApi.signup({ username: username.trim(), email: email.trim(), password });
            navigate('/login', { state: { signedUp: true } });
        } catch (error) {
            setFieldErrors(getFieldErrors(error)); // 400 from the backend validators
            setRequestError(error); // 409 username taken, 429, network...
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="card auth-card">
            <h1>Create an account</h1>
            <ErrorBanner error={requestError} />
            <form onSubmit={handleSubmit} noValidate>
                <FormField label="Username" name="username" autoComplete="username" value={formValues.username} onChange={updateField} error={fieldErrors.username} />
                <FormField label="Email" name="email" type="email" autoComplete="email" value={formValues.email} onChange={updateField} error={fieldErrors.email} />
                <FormField label="Password" name="password" type="password" autoComplete="new-password" value={formValues.password} onChange={updateField} error={fieldErrors.password} />
                <FormField label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" value={formValues.confirmPassword} onChange={updateField} error={fieldErrors.confirmPassword} />
                <button type="submit" className="button" disabled={isSubmitting}>{isSubmitting ? 'Creating account...' : 'Sign up'}</button>
            </form>
            <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
        </section>
    );
}
