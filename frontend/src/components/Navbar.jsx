import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, CircuitBoard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import './Navbar.css';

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
            <Link to="/" className="navbar__brand">
                <CircuitBoard size={18} strokeWidth={1.75} className="navbar__logo" />
                <span>PCB Forge</span>
            </Link>

            {user && (
                <div className="navbar__links">
                    <NavLink to="/my-templates" className="navbar__link">My templates</NavLink>
                    <NavLink to="/editor" end className="navbar__link">Editor</NavLink>
                </div>
            )}

            <div className="navbar__right">
                {loading ? null : user ? (
                    <div className="navbar__user" ref={menuRef}>
                        <button
                            type="button"
                            className="navbar__user-button"
                            onClick={() => setOpen(!open)}
                            aria-expanded={open}
                        >
                            <Avatar user={user} size={22} className="navbar__avatar" />
                            <span>{user.firstName} {user.lastName}</span>
                            <ChevronDown size={14} strokeWidth={1.75} />
                        </button>

                        {open && (
                            <ul className="navbar__dropdown">
                                <li><Link to="/profile"
                                    onClick={() => setOpen(false)}>Profile</Link></li>

                                <li><Link to="/my-templates"
                                    onClick={() => setOpen(false)}>My templates</Link></li>

                                <li><Link to="/editor"
                                    onClick={() => setOpen(false)}>New template</Link></li>

                                {user.role === 'admin' && (
                                    <li><Link to="/admin" onClick={() => setOpen(false)}>Admin</Link></li>
                                )}
                                <li className="navbar__dropdown-sep" role="separator" />
                                <li><button type="button" onClick={handleLogout}>Log out</button></li>
                            </ul>
                        )}
                    </div>
                ) : (
                    <>
                        <button type="button" className="navbar__ghost" onClick={() => navigate('/login')}>Log in</button>
                        <button type="button" className="navbar__primary" onClick={() => navigate('/register')}>Sign up</button>
                    </>
                )}
            </div>
        </nav>
    )
}

export default Navbar;
