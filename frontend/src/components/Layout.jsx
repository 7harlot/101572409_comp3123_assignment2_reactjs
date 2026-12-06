import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

// Page frame shared by every route: top bar + the current page (<Outlet />)
export default function Layout() {
    const { isAuthenticated, username, logout } = useAuth();

    return (
        <div className="app-shell">
            <header className="top-bar">
                <Link to="/employees" className="brand">Employee Manager</Link>
                <nav aria-label="Main">
                    {isAuthenticated ? (
                        <>
                            <NavLink to="/employees" end>Employees</NavLink>
                            <NavLink to="/employees/new">Add employee</NavLink>
                            <span className="signed-in-as">Signed in as <strong>{username}</strong></span>
                            <button type="button" className="button button-ghost" onClick={() => logout()}>Log out</button>
                        </>
                    ) : (
                        <>
                            <NavLink to="/login">Log in</NavLink>
                            <NavLink to="/signup">Sign up</NavLink>
                        </>
                    )}
                </nav>
            </header>
            <main className="page">
                <Outlet />
            </main>
        </div>
    );
}
