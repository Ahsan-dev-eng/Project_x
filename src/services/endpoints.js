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

    // Doctor self-registration and verification (Module 4)
    doctorApplication: '/doctor/application',
    doctorApplicationStatus: '/doctor/application/status',
    doctorApplicationResubmit: '/doctor/application/resubmit',
    adminDoctors: '/admin/doctors',
    adminDoctorVerify: (id) => `/admin/doctors/${id}/verify`,
    adminDoctorCredential: (id, fileIndex) => `/admin/doctors/${id}/credentials/${fileIndex}`,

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

    // Patient health records
    healthRecordsOverview: '/health-records/overview',
    healthRecordProfile: '/health-records/profile',
    healthRecordHistory: '/health-records/history',
    healthRecordHistoryById: (id) => `/health-records/history/${id}`,
    healthRecordAllergies: '/health-records/allergies',
    healthRecordAllergyById: (id) => `/health-records/allergies/${id}`,
    healthRecordDocuments: '/health-records/documents',
    healthRecordDocumentById: (id) => `/health-records/documents/${id}`,
    healthRecordDocumentDownload: (id) => `/health-records/documents/${id}/download`,
    healthRecordPrescriptions: '/health-records/prescriptions',
    healthRecordConsultations: '/health-records/consultations',
    healthRecordAccessGrants: '/health-records/access/grants',
    healthRecordAccessGrant: '/health-records/access/grant',
    healthRecordAccessRevoke: (id) => `/health-records/access/grants/${id}/revoke`,
    healthRecordAccessLogs: '/health-records/access/logs',
};

export default endpoints;
