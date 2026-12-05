import { Outlet, useMatch } from 'react-router-dom';
import Navbar from './Navbar';

function Layout() {
    const inEditor = useMatch('/editor/*');

    return (
        <>
            <Navbar />
            <main className={`app-main ${inEditor ? 'app-main--fill' : 'app-main--contained'}`}>
                <Outlet />
            </main>
        </>
    );
}

export default Layout;
