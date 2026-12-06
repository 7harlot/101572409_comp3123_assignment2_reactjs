// Label + input + per-field error message, wired up for screen readers (aria-invalid / aria-describedby)
export default function FormField({ label, name, error, ...inputProps }) {
    const errorId = `${name}-error`;
    return (
        <div className="form-field">
            <label htmlFor={name}>{label}</label>
            <input
                id={name}
                name={name}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                {...inputProps}
            />
            {error && <p className="field-error" id={errorId}>{error}</p>}
        </div>
    );
}
