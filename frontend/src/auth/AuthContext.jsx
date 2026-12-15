import { createContext, useContext, useEffect, useState } from 'react';
import * as api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.getMe()
            .then(setUser)
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    async function login(dto) {
        const loggedUser = await api.login(dto);
        setUser(loggedUser);
        return loggedUser;
    }

    async function logout() {
        await api.logout();
        setUser(null);
    }

    function updateUser(changes) {
        setUser((prev) => (prev ? { ...prev, ...changes } : prev));
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}