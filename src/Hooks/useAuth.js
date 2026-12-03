import { useContext } from 'react';
import { AuthContext } from '../Context/AuthProvider';

const useAuth = () => {
    const auth = useContext(AuthContext);
    return {
        user: auth.user,
        token: auth.token,
        admin: auth.admin,
        isLoading: auth.isLoading,
        authError: auth.authError,
        // The database-backed profile and its role. The role comes from the
        // backend (`GET /users/me`) and is never read from localStorage.
        profile: auth.profile,
        role: auth.role,
        profileLoaded: auth.profileLoaded,
        // Re-reads the profile from the backend, so an approval or a
        // suspension is observed after it happened.
        refreshProfile: auth.refreshProfile,
        registerUser: auth.registerUser,
        loginUser: auth.loginUser,
        logout: auth.logout,
    };
};

export default useAuth;