import './App.css';
import { lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider, CssBaseline } from '@mui/material';
import { AnimatePresence } from 'framer-motion';
import Home from './Pages/Home/Home/Home';
import Legal from './Pages/Legal/Legal';
import PrivateRoute from './Pages/Shared/PrivateRoute/PrivateRoute';
import DoctorRoute from './Pages/Shared/DoctorRoute/DoctorRoute';
import AuthProvider from './Context/AuthProvider';
import CartProvider from './Context/CartProvider';
import NotFound from './Pages/NotFound/NotFound';
import ErrorBoundary from './components/ErrorBoundary';
import MobileBottomNav from './components/layout/MobileBottomNav';
import NotificationProvider from './components/ui/NotificationProvider';
import LazyRoute from './components/motion/LazyRoute';
import PageTransition from './components/motion/PageTransition';
import theme from './theme';

/*
 * Route-level code splitting. The heavier screens (dashboard + admin charts,
 * date pickers, catalogue grids) are fetched on demand so the landing page
 * ships a much smaller initial bundle.
 */
const Explore = lazy(() => import('./Pages/Explore/Explore'));
const Doctors = lazy(() => import('./Pages/DoctorPortal/Doctors'));
const BookAppointment = lazy(() => import('./Pages/DoctorPortal/BookAppointment/BookAppointment'));
const AppointmentPaymentReturn = lazy(() => import('./Pages/DoctorPortal/BookAppointment/AppointmentPaymentReturn'));
const DoctorApplication = lazy(() => import('./Pages/DoctorPortal/DoctorApplication/DoctorApplicationForm'));
const DoctorApplicationStatus = lazy(() => import('./Pages/DoctorPortal/DoctorApplication/DoctorApplicationStatus'));
const SearchResults = lazy(() => import('./Pages/Home/medicines/SearchResult'));
const Login = lazy(() => import('./Pages/Authentication/Login/Login/Login'));
const Register = lazy(() => import('./Pages/Authentication/Register/Register'));
const ForgotPassword = lazy(() => import('./Pages/Authentication/ForgotPassword/ForgotPassword'));
const Dashboard = lazy(() => import('./Pages/Dashboard/Dashboard/Dashboard'));
const DoctorDashboard = lazy(() => import('./Pages/Dashboard/DoctorDashboard/DoctorDashboard'));
const HealthRecords = lazy(() => import('./Pages/Dashboard/HealthRecords/HealthRecords'));
const Purchase = lazy(() => import('./Pages/Purchase/Purchase'));
const OrderPaymentReturn = lazy(() => import('./Pages/Purchase/OrderPaymentReturn'));

/** Wraps a page in both the lazy boundary and the route transition. */
const Routed = ({ children, rows }) => (
    <LazyRoute rows={rows}>
        <PageTransition>{children}</PageTransition>
    </LazyRoute>
);

/** Wraps the router so route changes can be animated with AnimatePresence. */
const AnimatedRoutes = () => {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait" initial={false}>
            <Routes location={location} key={location.pathname}>
                <Route path="/" element={<PageTransition><Home /></PageTransition>} />
                <Route path="/home" element={<PageTransition><Home /></PageTransition>} />
                <Route path="/search/:query" element={<Routed rows={4}><SearchResults /></Routed>} />
                {/* Booking an appointment requires a signed-in patient, so the
                    whole page is behind the existing route guard. */}
                <Route
                    path="/book/:id"
                    element={
                        <PrivateRoute>
                            <Routed rows={2}><BookAppointment /></Routed>
                        </PrivateRoute>
                    }
                />
                {/* The Stripe return routes. They are protected for the same
                    reason: the appointment status is read from the backend,
                    which only answers the owning patient. */}
                <Route
                    path="/appointments/payment/success"
                    element={
                        <PrivateRoute>
                            <Routed rows={1}>
                                <AppointmentPaymentReturn outcome="success" />
                            </Routed>
                        </PrivateRoute>
                    }
                />
                <Route
                    path="/appointments/payment/cancel"
                    element={
                        <PrivateRoute>
                            <Routed rows={1}>
                                <AppointmentPaymentReturn outcome="cancel" />
                            </Routed>
                        </PrivateRoute>
                    }
                />
                {/* The medicine order Stripe return routes. They are SEPARATE
                    from the appointment routes above, so the appointment
                    payment flow is not affected by them. The order of the
                    return is read from the browser and the real status is
                    always asked from the backend. */}
                <Route
                    path="/orders/payment/success"
                    element={
                        <PrivateRoute>
                            <Routed rows={1}>
                                <OrderPaymentReturn outcome="success" />
                            </Routed>
                        </PrivateRoute>
                    }
                />
                <Route
                    path="/orders/payment/cancel"
                    element={
                        <PrivateRoute>
                            <Routed rows={1}>
                                <OrderPaymentReturn outcome="cancel" />
                            </Routed>
                        </PrivateRoute>
                    }
                />
                <Route path="/explore" element={<Routed rows={4}><Explore /></Routed>} />
                <Route path="/doctors" element={<Routed rows={3}><Doctors /></Routed>} />
                {/* Doctor self-registration. Any authenticated User may apply —
                    the backend keeps the account role as `User` until an
                    administrator approves the application. */}
                <Route
                    path="/doctor/apply"
                    element={
                        <PrivateRoute>
                            <Routed rows={4}><DoctorApplication /></Routed>
                        </PrivateRoute>
                    }
                />
                {/* The applicant's own application status. Like the form it is
                    open to every authenticated account — an applicant is still
                    an ordinary `User` until an administrator approves them. */}
                <Route
                    path="/doctor/application/status"
                    element={
                        <PrivateRoute>
                            <Routed rows={4}><DoctorApplicationStatus /></Routed>
                        </PrivateRoute>
                    }
                />
                <Route path="/login" element={<Routed rows={1}><Login /></Routed>} />
                <Route path="/register" element={<Routed rows={1}><Register /></Routed>} />
                {/* Password recovery. It stays PUBLIC: a visitor who cannot
                    sign in must still be able to reach it. */}
                <Route path="/forgot-password" element={<Routed rows={1}><ForgotPassword /></Routed>} />
                <Route path="/terms" element={<PageTransition><Legal type="terms" /></PageTransition>} />
                <Route path="/privacy" element={<PageTransition><Legal type="privacy" /></PageTransition>} />
                <Route path="/disclaimer" element={<PageTransition><Legal type="disclaimer" /></PageTransition>} />
                <Route
                    path="/dashboard/*"
                    element={
                        <PrivateRoute>
                            <Routed rows={3}><Dashboard /></Routed>
                        </PrivateRoute>
                    }
                />
                <Route
                    path="/dashboard/records/*"
                    element={
                        <PrivateRoute>
                            <Routed rows={3}><HealthRecords /></Routed>
                        </PrivateRoute>
                    }
                />
                {/* The Doctor Dashboard.
                    The shared `DoctorRoute` admits ONLY an approved doctor: it
                    refuses an unauthenticated visitor, an ordinary User, an
                    Admin and a doctor whose application is pending, under
                    review, rejected, suspended or awaiting changes. The
                    backend's `requireDoctor` middleware enforces the very same
                    rule on every protected endpoint, so the frontend guard only
                    avoids showing a page the account cannot use. */}
                <Route
                    path="/doctor/dashboard/*"
                    element={
                        <PrivateRoute>
                            <DoctorRoute>
                                <Routed rows={3}><DoctorDashboard /></Routed>
                            </DoctorRoute>
                        </PrivateRoute>
                    }
                />
                <Route
                    path="/purchase"
                    element={
                        <PrivateRoute>
                            <Routed rows={2}><Purchase /></Routed>
                        </PrivateRoute>
                    }
                />
                <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
            </Routes>
        </AnimatePresence>
    );
};

function App() {
    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <ErrorBoundary>
                <AuthProvider>
                    <CartProvider>
                        <NotificationProvider>
                            <Router>
                                <AnimatedRoutes />
                                {/* Must live inside <Router> — it reads the current
                                    route via useLocation() to highlight the active tab. */}
                                <MobileBottomNav />
                            </Router>
                        </NotificationProvider>
                    </CartProvider>
                </AuthProvider>
            </ErrorBoundary>
        </ThemeProvider>
    );
}

export default App;
