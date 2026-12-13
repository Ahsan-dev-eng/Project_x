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
        // The explicit backend error code behind `authError`, when there is
        // one (for example ACCOUNT_EMAIL_UNVERIFIED).
        authErrorCode: auth.authErrorCode,
        // The outcome of the last "resend verification email" attempt.
        verificationMessage: auth.verificationMessage,
        // Sends a new Firebase email verification message.
        resendVerificationEmail: auth.resendVerificationEmail,
        // The outcome of the last "forgot password" request.
        resetMessage: auth.resetMessage,
        resetError: auth.resetError,
        // True while a "forgot password" request is in flight.
        resetSending: auth.resetSending,
        // Sends a Firebase password reset email.
        resetPassword: auth.resetPassword,
        // The database-backed profile and its role. The role comes from the
        // backend (`GET /users/me`) and is never read from localStorage.
        profile: auth.profile,
        role: auth.role,
        profileLoaded: auth.profileLoaded,
        // Set when the profile could not be loaded. The lookup is retryable.
        profileError: auth.profileError,
        // True while a profile lookup is in flight.
        profileLoading: auth.profileLoading,
        // Re-reads the profile from the backend, so an approval or a
        // suspension is observed after it happened.
        refreshProfile: auth.refreshProfile,
        // A named alias so a failed profile lookup has an obvious retry.
        retryProfile: auth.retryProfile,
        // Doctor verification state, owned by the auth hook and fetched only
        // when the backend role is `Doctor`. Shared by route guards and
        // navigation so there is exactly one source of truth.
        doctorVerificationStatus: auth.doctorVerificationStatus,
        doctorVerificationLoading: auth.doctorVerificationLoading,
        doctorVerificationError: auth.doctorVerificationError,
        refreshDoctorVerification: auth.refreshDoctorVerification,
        registerUser: auth.registerUser,
        loginUser: auth.loginUser,
        logout: auth.logout,
    };
};

export default useAuth;