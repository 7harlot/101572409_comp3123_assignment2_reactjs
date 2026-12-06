// Small display helpers, kept out of components so they're easy to test

const currencyFormatter = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

export const formatSalary = (salary) => (typeof salary === 'number' ? currencyFormatter.format(salary) : '');

// "2024-01-15T00:00:00.000Z" -> "2024-01-15" (what <input type="date"> wants, and what the API accepts)
export const toDateInputValue = (isoDate) => (isoDate ? String(isoDate).slice(0, 10) : '');
