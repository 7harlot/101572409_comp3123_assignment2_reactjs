import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDeleteEmployee, useEmployeeList } from '../hooks/useEmployees';
import ErrorBanner from '../components/ErrorBanner';
import EmployeeAvatar from '../components/EmployeeAvatar';
import { formatSalary } from '../utils/formatters';

// Employee list + search. The search terms live in the URL (?department=eng&position=dev),
// so a search survives a refresh, can be bookmarked, and the Back button works.
export default function EmployeeListPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const department = searchParams.get('department') || '';
    const position = searchParams.get('position') || '';

    // Draft values while typing; the query only runs when the form is submitted
    const [departmentDraft, setDepartmentDraft] = useState(department);
    const [positionDraft, setPositionDraft] = useState(position);

    const { data: employees = [], isPending, isFetching, error } = useEmployeeList({ department, position });
    const deleteMutation = useDeleteEmployee();
    const [employeeIdPendingDelete, setEmployeeIdPendingDelete] = useState(null);

    function handleSearch(event) {
        event.preventDefault();
        const nextParams = {};
        if (departmentDraft.trim()) nextParams.department = departmentDraft.trim();
        if (positionDraft.trim()) nextParams.position = positionDraft.trim();
        setSearchParams(nextParams);
    }

    function clearSearch() {
        setDepartmentDraft('');
        setPositionDraft('');
        setSearchParams({});
    }

    function confirmDelete(employeeId) {
        deleteMutation.mutate(employeeId, { onSettled: () => setEmployeeIdPendingDelete(null) });
    }

    const isSearching = Boolean(department || position);

    return (
        <section>
            <div className="page-header">
                <h1>Employees</h1>
                <Link to="/employees/new" className="button">+ Add employee</Link>
            </div>

            <form className="search-bar card" onSubmit={handleSearch} role="search">
                <label htmlFor="department-search">Department</label>
                <input id="department-search" value={departmentDraft} onChange={(event) => setDepartmentDraft(event.target.value)} placeholder="e.g. Engineering" />
                <label htmlFor="position-search">Position</label>
                <input id="position-search" value={positionDraft} onChange={(event) => setPositionDraft(event.target.value)} placeholder="e.g. Developer" />
                <button type="submit" className="button">Search</button>
                {isSearching && <button type="button" className="button button-ghost" onClick={clearSearch}>Clear</button>}
            </form>

            <ErrorBanner error={error || deleteMutation.error} />

            {isPending ? (
                <p className="muted" role="status">Loading employees...</p>
            ) : employees.length === 0 ? (
                <p className="muted">{isSearching ? 'No employees match this search.' : 'No employees yet. Add your first one!'}</p>
            ) : (
                <div className="table-wrapper card" aria-busy={isFetching}>
                    <table>
                        <caption className="visually-hidden">Your employees</caption>
                        <thead>
                            <tr>
                                <th scope="col">Name</th>
                                <th scope="col">Email</th>
                                <th scope="col">Position</th>
                                <th scope="col">Department</th>
                                <th scope="col">Salary</th>
                                <th scope="col"><span className="visually-hidden">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map((employee) => (
                                <tr key={employee.id}>
                                    <td>
                                        <span className="name-cell">
                                            <EmployeeAvatar employee={employee} size={32} />
                                            {employee.first_name} {employee.last_name}
                                        </span>
                                    </td>
                                    <td>{employee.email}</td>
                                    <td>{employee.position}</td>
                                    <td>{employee.department}</td>
                                    <td>{formatSalary(employee.salary)}</td>
                                    <td>
                                        <div className="row-actions">
                                        <Link to={`/employees/${employee.id}`}>View</Link>
                                        <Link to={`/employees/${employee.id}/edit`}>Edit</Link>
                                        {employeeIdPendingDelete === employee.id ? (
                                            <>
                                                <button type="button" className="button button-danger" disabled={deleteMutation.isPending} onClick={() => confirmDelete(employee.id)}>Confirm</button>
                                                <button type="button" className="button button-ghost" onClick={() => setEmployeeIdPendingDelete(null)}>Cancel</button>
                                            </>
                                        ) : (
                                            <button type="button" className="link-button" onClick={() => setEmployeeIdPendingDelete(employee.id)}>Delete</button>
                                        )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
