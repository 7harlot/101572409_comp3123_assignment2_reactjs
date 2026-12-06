import { Link, useParams } from 'react-router-dom';
import { useEmployee } from '../hooks/useEmployees';
import ErrorBanner from '../components/ErrorBanner';
import EmployeeAvatar from '../components/EmployeeAvatar';
import { formatSalary, toDateInputValue } from '../utils/formatters';

export default function EmployeeDetailsPage() {
    const { employeeId } = useParams();
    const { data: employee, isPending, error } = useEmployee(employeeId);

    // 403 (someone else's employee) and 404 come back from the server and show here
    if (error) return <><ErrorBanner error={error} /><Link to="/employees">Back to employees</Link></>;
    if (isPending) return <p className="muted" role="status">Loading...</p>;

    return (
        <section className="card details-card">
            <div className="details-header">
                <EmployeeAvatar employee={employee} size={96} />
                <div>
                    <h1>{employee.first_name} {employee.last_name}</h1>
                    <p className="muted">{employee.position} · {employee.department}</p>
                </div>
            </div>
            <dl className="details-list">
                <dt>Email</dt><dd>{employee.email}</dd>
                <dt>Salary</dt><dd>{formatSalary(employee.salary)}</dd>
                <dt>Date of joining</dt><dd>{toDateInputValue(employee.date_of_joining)}</dd>
                <dt>Added</dt><dd>{new Date(employee.created_at).toLocaleString()}</dd>
            </dl>
            <div className="form-actions">
                <Link to={`/employees/${employee.id}/edit`} className="button">Edit</Link>
                <Link to="/employees" className="button button-ghost">Back</Link>
            </div>
        </section>
    );
}
