import { decodeTokenPayload, isTokenExpired, tokenStorage } from '../src/auth/tokenStorage';

// Builds an unsigned JWT-shaped string. Fine for these tests: the client never verifies signatures.
const makeToken = (payload) => `header.${btoa(JSON.stringify(payload))}.signature`;

describe('tokenStorage', () => {
    afterEach(() => localStorage.clear());

    it('saves, reads and clears the token', () => {
        tokenStorage.save('abc');
        expect(tokenStorage.read()).toBe('abc');
        tokenStorage.clear();
        expect(tokenStorage.read()).toBeNull();
    });

    it('decodes the payload and returns null for junk', () => {
        expect(decodeTokenPayload(makeToken({ username: 'ash' })).username).toBe('ash');
        expect(decodeTokenPayload('not-a-jwt')).toBeNull();
    });

    it('knows when a token is expired', () => {
        const nowMs = 1_700_000_000_000;
        expect(isTokenExpired(makeToken({ exp: nowMs / 1000 + 60 }), nowMs)).toBe(false);
        expect(isTokenExpired(makeToken({ exp: nowMs / 1000 - 1 }), nowMs)).toBe(true);
        expect(isTokenExpired(makeToken({}), nowMs)).toBe(true); // no exp claim
        expect(isTokenExpired(null, nowMs)).toBe(true);
    });
});
