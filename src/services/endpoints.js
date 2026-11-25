/**
 * Single source of truth for every backend route. Paths are relative to
 * REACT_APP_API_BASE_URL (see src/services/api.js).
 */
export const endpoints = {
    // Auth & users
    login: '/login',
    users: '/users',
    currentUser: '/users/me',
    makeAdmin: '/users/admin',

    // Catalogue
    medicines: '/medicine_info',
    medicineSearch: '/medicine_info/search',
    topRatedMedicine: (id) => `/medicine_info/${id}/top-rated`,
    medicineById: (id) => `/medicine_info/${id}`,

    // Cart
    cart: '/cart',

    // Orders
    orders: '/orders',
    ordersByUser: (email) => `/orders/${email}`,
    orderById: (id) => `/orders/${id}`,

    // Payments
    payments: '/payments',

    // Appointments
    appointments: '/appointments',
    appointmentsByUser: (email) => `/appointments/${email}`,
    appointmentById: (id) => `/appointments/${id}`,
    appointmentPayment: (id) => `/appointments/${id}/pay`,

    // Doctors
    doctors: '/doctor_info',
    doctorSpecializations: '/doctor_info/specializations',
    doctorById: (id) => `/doctor_info/${id}`,
    doctorAvailability: (id) => `/doctors/${id}/availability`,

    // Content
    reviews: '/reviews',
    categories: '/categories',
    articles: '/articles',
    articleSearch: '/articles/search',

    // Commerce extras
    applyVoucher: '/vouchers/apply',

    // Assistant
    chat: '/chat',

    // Admin analytics
    statsRevenue: '/stats/revenue',
    statsTotalSales: '/stats/total-sales',
    statsTopProducts: '/stats/top-products',
    statsTotalUsers: '/stats/total-users',
};

export default endpoints;
