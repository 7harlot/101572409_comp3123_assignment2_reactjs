// Turns any Axios error into something the UI can show.
// The backend always answers errors as { status: false, message, errors?: [{ field, message }] }.

// One human-readable sentence for a banner
export function getErrorMessage(error) {
    if (!error) return '';
    const response = error.response;

    if (!response) {
        // No response at all: server down, wrong VITE_API_URL, CORS refused, or timeout
        if (error.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.';
        return 'Cannot reach the server. Is the backend running, and does CORS allow this site?';
    }

    if (response.status === 429) {
        // Retry-After is exposed by the backend's CORS config, so we can read it here
        const serverMessage = response.data?.message || 'Too many requests.';
        const retryAfterSeconds = Number(response.headers?.['retry-after']);
        // Only add our own hint if the server's message doesn't already say how long to wait
        const alreadyMentionsWait = /minute|second/i.test(serverMessage);
        const waitHint = retryAfterSeconds && !alreadyMentionsWait ? ` Try again in about ${Math.ceil(retryAfterSeconds / 60)} minute(s).` : '';
        return `${serverMessage}${waitHint}`;
    }

    return response.data?.message || `Request failed (${response.status})`;
}

// { first_name: 'first_name is required', ... } from a 400 "Validation failed" response,
// so each form input can show its own message
export function getFieldErrors(error) {
    const fieldErrors = {};
    for (const { field, message } of error?.response?.data?.errors || []) {
        if (!fieldErrors[field]) fieldErrors[field] = message; // first message per field is enough
    }
    return fieldErrors;
}
