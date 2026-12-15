import { Outlet, useMatch } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';

function Layout() {
    const inEditor = useMatch('/editor/*');

    return (
        <>
            <Navbar />
            <main className={`app-main ${inEditor ? 'app-main--fill' : 'app-main--contained'}`}>
                <Outlet />
            </main>
            {!inEditor && <Footer />}
        </>
    );
}

export default Layout;
