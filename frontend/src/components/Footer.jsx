import { Link } from 'react-router-dom';
import { CircuitBoard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Footer.css';

const YEAR = new Date().getFullYear();

export default function Footer() {
    const { user } = useAuth();

    return (
        <footer className="footer">
            <div className="footer__inner">
                <div className="footer__brand">
                    <Link to="/" className="footer__logo">
                        <CircuitBoard size={16} strokeWidth={1.75} aria-hidden="true" />
                        PCB Forge
                    </Link>
                    <p>Design circuit boards in the browser and sell them as templates.</p>
                </div>

                <nav className="footer__links" aria-label="Footer">
                    <div>
                        <h2>Build</h2>
                        <ul>
                            <li><Link to="/editor">Editor</Link></li>
                            {user && <li><Link to="/my-templates">My templates</Link></li>}
                        </ul>
                    </div>
                    <div>
                        <h2>Account</h2>
                        <ul>
                            {user ? (
                                <li><Link to="/profile">Profile</Link></li>
                            ) : (
                                <>
                                    <li><Link to="/login">Log in</Link></li>
                                    <li><Link to="/register">Sign up</Link></li>
                                </>
                            )}
                        </ul>
                    </div>
                </nav>
            </div>
            <p className="footer__legal">© {YEAR} PCB Forge</p>
        </footer>
    );
}
