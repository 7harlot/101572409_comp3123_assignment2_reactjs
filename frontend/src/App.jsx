import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './auth/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import EmployeeListPage from './pages/EmployeeListPage';
import EmployeeDetailsPage from './pages/EmployeeDetailsPage';
import EmployeeFormPage from './pages/EmployeeFormPage';
import NotFoundPage from './pages/NotFoundPage';

// Route map. Everything under <ProtectedRoute> needs a login.
export default function App() {
    return (
        <Routes>
            <Route element={<Layout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />

                <Route element={<ProtectedRoute />}>
                    <Route path="/employees" element={<EmployeeListPage />} />
                    <Route path="/employees/new" element={<EmployeeFormPage />} />
                    <Route path="/employees/:employeeId" element={<EmployeeDetailsPage />} />
                    <Route path="/employees/:employeeId/edit" element={<EmployeeFormPage />} />
                </Route>

                <Route path="/" element={<Navigate to="/employees" replace />} />
                <Route path="*" element={<NotFoundPage />} />
            </Route>
        </Routes>
    );
}
