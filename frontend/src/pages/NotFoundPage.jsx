import { Link } from 'react-router-dom';

export default function NotFoundPage() {
    return (
        <section className="card">
            <h1>Page not found</h1>
            <p>That page doesn't exist. <Link to="/employees">Go to employees</Link></p>
        </section>
    );
}
