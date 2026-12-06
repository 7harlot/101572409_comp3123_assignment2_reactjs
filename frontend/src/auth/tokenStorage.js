// The ONE place that knows where the JWT is kept, so changing the storage later is a one-file edit.
//
// Why localStorage?  It survives a page refresh, so the user stays logged in until the token expires.
// The trade-off:     any JavaScript running on the page can read it, so an XSS bug could steal it.
//                    React escapes everything we render and we never use dangerouslySetInnerHTML,
//                    which keeps that risk low. (An httpOnly cookie would hide it from JS, but then
//                    the backend needs CSRF protection: a bigger change than this assignment needs.)
const TOKEN_KEY = 'comp3123_a2_token';

export const tokenStorage = {
    read: () => localStorage.getItem(TOKEN_KEY),
    save: (token) => localStorage.setItem(TOKEN_KEY, token),
    clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Reads the payload (middle part) of a JWT WITHOUT verifying it. That's fine here:
// we only use it to show the username and to know when it expires. The SERVER verifies
// the signature on every request, so editing the token in the browser gains nothing.
export function decodeTokenPayload(token) {
    try {
        const payloadPart = token.split('.')[1];
        const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/'); // base64url -> base64
        return JSON.parse(atob(base64));
    } catch {
        return null; // not a JWT at all
    }
}

// true when the token is missing, unreadable, or past its "exp" time (seconds since 1970)
export function isTokenExpired(token, nowMs = Date.now()) {
    const payload = token ? decodeTokenPayload(token) : null;
    if (!payload || typeof payload.exp !== 'number') return true;
    return payload.exp * 1000 <= nowMs;
}
