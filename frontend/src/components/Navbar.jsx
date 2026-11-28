import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Navbar() {
    const { user, loading, logout } = useAuth();
    const [open, setOpen] = useState(false);
    const menuRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        function handleClickOutside(e) {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    async function handleLogout() {
        await logout();
        setOpen(false);
        navigate('/');
    }

    return (
        <nav className="navbar">
                PCB Forge
            <div className="navbar-right">
                {loading ? null : user ? (
                    <div className="user-menu" ref={menuRef}>
                        <button onClick={() => setOpen(!open)}>
                            {user.firstName} {user.lastName}
                        </button>

                        {open && (
                            <ul className="dropdown">
                                <li><Link to="/profile"
                                    onClick={() => setOpen(false)}>View Profile</Link></li>

                                <li><Link to="/my-templates"
                                    onClick={() => setOpen(false)}>My templates</Link></li>

                                <li><Link to="/editor"
                                    onClick={() => setOpen(false)}>New template</Link></li>

                                {user.role === 'admin' && (
                                    <li><Link to="/admin" onClick={() => setOpen(false)}>Admin</Link></li>
                                )}
                                <li><button onClick={handleLogout}>Logout</button></li>
                            </ul>
                        )}
                    </div>
                ) : (
                    <>
                            <button type="button" onClick={() => navigate('/login')} >Log In</button>
                            <button type="button" onClick={() => navigate('/register')} >Sign Up </button>
                    </>
                )}
            </div>
        </nav>
    )
}

export default Navbar;