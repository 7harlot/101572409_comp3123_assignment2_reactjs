import { getErrorMessage, getFieldErrors } from '../src/api/errors';

describe('getErrorMessage', () => {
    it('uses the backend message', () => {
        expect(getErrorMessage({ response: { status: 403, data: { message: 'Nope' } } })).toBe('Nope');
    });

    it('adds a wait hint on 429', () => {
        const error = { response: { status: 429, headers: { 'retry-after': '600' }, data: { message: 'Too many requests.' } } };
        expect(getErrorMessage(error)).toBe('Too many requests. Try again in about 10 minute(s).');
    });

    it('does not repeat the wait time when the server already gives it', () => {
        const error = { response: { status: 429, headers: { 'retry-after': '900' }, data: { message: 'Too many failed login attempts. Please try again in 15 minutes.' } } };
        expect(getErrorMessage(error)).toBe('Too many failed login attempts. Please try again in 15 minutes.');
    });

    it('explains network/CORS failures and timeouts', () => {
        expect(getErrorMessage({ code: 'ERR_NETWORK' })).toMatch(/Cannot reach the server/);
        expect(getErrorMessage({ code: 'ECONNABORTED' })).toMatch(/too long/);
    });
});

describe('getFieldErrors', () => {
    it('maps validation errors by field, first message wins', () => {
        const error = { response: { data: { errors: [
            { field: 'email', message: 'email is required' },
            { field: 'email', message: 'email must be valid' },
            { field: 'salary', message: 'salary must be a number' },
        ] } } };
        expect(getFieldErrors(error)).toEqual({ email: 'email is required', salary: 'salary must be a number' });
    });
});
