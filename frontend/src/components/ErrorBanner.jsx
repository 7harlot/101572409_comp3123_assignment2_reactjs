import { getErrorMessage } from '../api/errors';

// Red box for a failed request (or any message). role="alert" makes screen readers announce it.
export default function ErrorBanner({ error, message }) {
    const text = message || getErrorMessage(error);
    if (!text) return null;
    return <div className="banner banner-error" role="alert">{text}</div>;
}
