import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BoardIllustration from '../components/BoardIllustration';
import TemplateCarousel from '../components/TemplateCarousel';
import './Home.css';

function Home() {
    const { user } = useAuth();

    return (
        <div className="home">
            <section className="home__hero">
                <div className="home__intro">
                    <h1 className="home__title">Design a circuit board in your browser, then sell it as a template.</h1>
                    <p className="home__lead">
                        Place parts, route traces on 2 or 4 layers and save every change as a version.
                        Buyers get the finished board together with its whole version history.
                    </p>
                    <div className="home__actions">
                        {user ? (
                            <>
                                <Link to="/editor" className="home__button home__button--primary">Open the editor</Link>
                                <Link to="/my-templates" className="home__button">My templates</Link>
                            </>
                        ) : (
                            <>
                                <Link to="/register" className="home__button home__button--primary">Create an account</Link>
                                <Link to="/login" className="home__button">Log in</Link>
                            </>
                        )}
                    </div>
                </div>

                <figure className="home__board">
                    <div className="home__board-bar">
                        <span className="home__board-name">Sensor breakout</span>
                        <span className="home__chip mono">60 × 40 mm</span>
                        <span className="home__chip mono">2 layers</span>
                        <span className="home__board-status">
                            <Check size={13} strokeWidth={2} aria-hidden="true" />
                            No routing issues
                        </span>
                    </div>
                    <div className="home__board-stage">
                        <BoardIllustration />
                    </div>
                </figure>
            </section>

            <TemplateCarousel loggedIn={!!user} />
        </div>
    );
}

export default Home;
