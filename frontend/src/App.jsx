import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';
import MarketplacePage from './pages/MarketplacePage';
import CheckoutCompletePage from './pages/CheckoutCompletePage';

import Layout from './components/Layout';

import EditorPage from './editor/EditorPage';

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    <Route element={<Layout />}>
                        <Route path="/" element={<Home />} />
                        <Route path="/editor/:templateId?" element={<EditorPage />} />
                        <Route path="/my-templates" element={<Navigate to="/profile" replace />} />
                        <Route path="/profile" element={<ProfilePage />} />
                        <Route path="/admin" element={<AdminPage />} />
                        <Route path="/marketplace/:templateId" element={<MarketplacePage />} />
                        <Route path="/checkout/complete" element={<CheckoutCompletePage />} />

                    </Route>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
