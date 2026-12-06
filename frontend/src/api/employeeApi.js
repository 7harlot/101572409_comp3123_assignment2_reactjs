import { apiClient } from './client';

// Thin wrappers around each backend endpoint. They return plain data (not Axios responses),
// so components and TanStack Query hooks never deal with HTTP details.

// GET /emp/employees
export async function fetchEmployees() {
    const { data } = await apiClient.get('/emp/employees');
    return data.employees;
}

// GET /emp/employees/search?department=&position=  (empty terms are left out of the URL)
export async function searchEmployees({ department, position }) {
    const params = {};
    if (department) params.department = department;
    if (position) params.position = position;
    const { data } = await apiClient.get('/emp/employees/search', { params });
    return data.employees;
}

// GET /emp/employees/:eid
export async function fetchEmployee(employeeId) {
    const { data } = await apiClient.get(`/emp/employees/${employeeId}`);
    return data.employee;
}

// POST /emp/employees
export async function createEmployee(employeeFields) {
    const { data } = await apiClient.post('/emp/employees', employeeFields);
    return data.employee;
}

// PUT /emp/employees/:eid
export async function updateEmployee(employeeId, employeeFields) {
    const { data } = await apiClient.put(`/emp/employees/${employeeId}`, employeeFields);
    return data.employee;
}

// POST /emp/employees/:eid/picture  as multipart/form-data, field "profile_picture".
// Passing FormData makes the browser set the multipart Content-Type (with boundary) by itself.
export async function uploadEmployeePicture(employeeId, pictureFile) {
    const formData = new FormData();
    formData.append('profile_picture', pictureFile);
    const { data } = await apiClient.post(`/emp/employees/${employeeId}/picture`, formData);
    return data.employee;
}

// DELETE /emp/employees?eid=xxx  (the spec puts the id in the query string)
export async function deleteEmployee(employeeId) {
    await apiClient.delete('/emp/employees', { params: { eid: employeeId } });
}
