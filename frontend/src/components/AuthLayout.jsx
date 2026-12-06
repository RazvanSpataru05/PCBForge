import { Link } from 'react-router-dom';
import '@fontsource/chakra-petch/latin-700.css';
import BoardStack3D from './BoardStack3D';
import FeatureTicker from './FeatureTicker';
import './AuthLayout.css';

export default function AuthLayout({ title, subtitle, switchText, children }) {
    return (
        <div className="auth">
            <div className="auth__showcase">
                <Link to="/" className="auth__brand" aria-label="PCB Forge home page">PCB FORGE</Link>
                <div className="auth__board">
                    <BoardStack3D />
                </div>
                <FeatureTicker />
            </div>

            <section className="auth__card" aria-labelledby="auth-title">
                <h1 id="auth-title" className="auth__title">{title}</h1>
                {subtitle && <p className="auth__subtitle">{subtitle}</p>}
                {children}
                {switchText && <p className="auth__switch">{switchText}</p>}
            </section>
        </div>
    );
}
