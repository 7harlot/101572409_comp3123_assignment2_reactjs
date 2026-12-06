import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

// Wraps every page that needs a login. Not logged in -> redirect to /login and remember
// where the user was going, so login can send them back there.
// NOTE: this is only for a nice UX. Real protection is the backend rejecting requests without
// a valid JWT; someone who bypasses this component still gets 401 from every API call.
export default function ProtectedRoute() {
    const { isAuthenticated } = useAuth();
    const location = useLocation();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }
    return <Outlet />;
}
