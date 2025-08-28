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
        registerUser: auth.registerUser,
        loginUser: auth.loginUser,
        logout: auth.logout,
    };
};

export default useAuth;