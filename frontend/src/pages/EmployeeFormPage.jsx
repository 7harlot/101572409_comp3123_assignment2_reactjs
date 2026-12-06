import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEmployee, useSaveEmployee } from '../hooks/useEmployees';
import { getErrorMessage, getFieldErrors } from '../api/errors';
import ErrorBanner from '../components/ErrorBanner';
import EmployeeAvatar from '../components/EmployeeAvatar';
import FormField from '../components/FormField';
import { toDateInputValue } from '../utils/formatters';

const EMPTY_EMPLOYEE = { first_name: '', last_name: '', email: '', position: '', department: '', salary: '', date_of_joining: '' };
const ALLOWED_PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PICTURE_BYTES = 2 * 1024 * 1024; // keep in sync with MAX_UPLOAD_MB in backend/.env

// Quick checks for instant feedback. The backend validators are the real gatekeeper.
function validateEmployee(values, pictureFile) {
    const errors = {};
    for (const [field, value] of Object.entries(values)) {
        if (String(value).trim() === '') errors[field] = 'Required';
    }
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address';
    if (values.salary !== '' && !(Number(values.salary) > 0)) errors.salary = 'Salary must be greater than 0';
    if (pictureFile && !ALLOWED_PICTURE_TYPES.includes(pictureFile.type)) errors.profile_picture = 'Picture must be JPEG, PNG or WEBP';
    else if (pictureFile && pictureFile.size > MAX_PICTURE_BYTES) errors.profile_picture = 'Picture must be 2 MB or smaller';
    return errors;
}

// The form itself. Rendered with `key={employee id}` by the page below, so its initial
// values are set once from the loaded employee (no syncing state in an effect).
function EmployeeForm({ existingEmployee }) {
    const navigate = useNavigate();
    const location = useLocation();
    const saveMutation = useSaveEmployee();
    const isEditing = Boolean(existingEmployee);

    const [formValues, setFormValues] = useState(() =>
        existingEmployee
            ? Object.fromEntries(Object.keys(EMPTY_EMPLOYEE).map((field) => [field, field === 'date_of_joining' ? toDateInputValue(existingEmployee[field]) : String(existingEmployee[field])]))
            : EMPTY_EMPLOYEE
    );
    const [pictureFile, setPictureFile] = useState(null);
    const [picturePreviewUrl, setPicturePreviewUrl] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});

    // Show the chosen picture before uploading. Object URLs use memory, so free them when replaced.
    useEffect(() => {
        if (!pictureFile) {
            setPicturePreviewUrl(null);
            return undefined;
        }
        const previewUrl = URL.createObjectURL(pictureFile);
        setPicturePreviewUrl(previewUrl);
        return () => URL.revokeObjectURL(previewUrl);
    }, [pictureFile]);

    const updateField = (event) => setFormValues({ ...formValues, [event.target.name]: event.target.value });

    function handleSubmit(event) {
        event.preventDefault();
        const clientErrors = validateEmployee(formValues, pictureFile);
        setFieldErrors(clientErrors);
        if (Object.keys(clientErrors).length > 0) return;

        // The API wants salary as a JSON number, not the string an <input> gives us
        const employeeFields = { ...formValues, salary: Number(formValues.salary) };
        saveMutation.mutate(
            { employeeId: existingEmployee?.id, employeeFields, pictureFile },
            {
                onSuccess: (savedEmployee) => navigate(`/employees/${savedEmployee.id}`),
                onError: (error) => {
                    setFieldErrors(getFieldErrors(error));
                    // Employee saved but the picture failed: move to its edit page so a retry can't create a duplicate
                    if (error.savedEmployee && !isEditing) {
                        navigate(`/employees/${error.savedEmployee.id}/edit`, {
                            replace: true,
                            state: { notice: `Employee saved, but the picture upload failed: ${getErrorMessage(error)}` },
                        });
                    }
                },
            }
        );
    }

    return (
        <section className="card form-card">
            <h1>{isEditing ? 'Edit employee' : 'Add employee'}</h1>
            {location.state?.notice && <div className="banner banner-warning" role="status">{location.state.notice}</div>}
            <ErrorBanner error={saveMutation.error} />
            <form onSubmit={handleSubmit} noValidate>
                <div className="form-grid">
                    <FormField label="First name" name="first_name" value={formValues.first_name} onChange={updateField} error={fieldErrors.first_name} />
                    <FormField label="Last name" name="last_name" value={formValues.last_name} onChange={updateField} error={fieldErrors.last_name} />
                    <FormField label="Email" name="email" type="email" value={formValues.email} onChange={updateField} error={fieldErrors.email} />
                    <FormField label="Position" name="position" value={formValues.position} onChange={updateField} error={fieldErrors.position} />
                    <FormField label="Department" name="department" value={formValues.department} onChange={updateField} error={fieldErrors.department} />
                    <FormField label="Salary (CAD)" name="salary" type="number" min="1" step="0.01" value={formValues.salary} onChange={updateField} error={fieldErrors.salary} />
                    <FormField label="Date of joining" name="date_of_joining" type="date" value={formValues.date_of_joining} onChange={updateField} error={fieldErrors.date_of_joining} />
                </div>

                <div className="picture-field">
                    {picturePreviewUrl ? (
                        <img className="avatar" src={picturePreviewUrl} alt="Selected picture preview" width={72} height={72} />
                    ) : (
                        existingEmployee && <EmployeeAvatar employee={existingEmployee} size={72} />
                    )}
                    <FormField label="Profile picture (JPEG, PNG or WEBP, max 2 MB)" name="profile_picture" type="file"
                        accept={ALLOWED_PICTURE_TYPES.join(',')} error={fieldErrors.profile_picture}
                        onChange={(event) => setPictureFile(event.target.files[0] || null)} />
                </div>

                <div className="form-actions">
                    <button type="submit" className="button" disabled={saveMutation.isPending}>
                        {saveMutation.isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Add employee'}
                    </button>
                    <Link to={isEditing ? `/employees/${existingEmployee.id}` : '/employees'} className="button button-ghost">Cancel</Link>
                </div>
            </form>
        </section>
    );
}

// /employees/new -> empty form. /employees/:employeeId/edit -> load first, then the filled form.
export default function EmployeeFormPage() {
    const { employeeId } = useParams();
    const { data: employee, isPending, error } = useEmployee(employeeId);

    if (!employeeId) return <EmployeeForm />;
    if (error) return <ErrorBanner error={error} />;
    if (isPending) return <p className="muted" role="status">Loading...</p>;
    return <EmployeeForm key={employee.id} existingEmployee={employee} />;
}
