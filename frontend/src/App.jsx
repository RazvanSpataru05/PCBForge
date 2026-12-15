import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from './auth/AuthContext';
import Home from './home/Home';
import LoginPage from './auth/LoginPage';
import RegisterPage from './auth/RegisterPage';
import ProfilePage from './profile/ProfilePage';
import AdminPage from './admin/AdminPage';
import MarketplacePage from './marketplace/MarketplacePage';
import CheckoutCompletePage from './marketplace/CheckoutCompletePage';

import Layout from './layout/Layout';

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
