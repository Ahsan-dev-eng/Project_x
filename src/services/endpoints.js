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
    // Phase 5.5 - manual available-stock operations (Admin only).
    // The backend owns the operation fingerprint; the client sends only the
    // operation-specific value, a reason and an Idempotency-Key header.
    medicineStock: (id) => `/medicine_info/${id}/stock`,
    // Phase 5.5 - paginated inventory audit history (Admin only).
    inventoryAuditHistory: '/admin/inventory/audit-history',

    // Cart
    cart: '/cart',

    // Orders
    orders: '/orders',
    ordersByUser: (email) => `/orders/${email}`,
    orderById: (id) => `/orders/${id}`,
    // Phase 5.4 - the ONLY way a cash-on-delivery order becomes paid.
    // It changes the payment state and nothing else.
    orderMarkCodPaid: (id) => `/orders/${id}/mark-cod-paid`,
    // Medicine order invoices. The metadata and the PDF are both guarded by
    // the ownership of the order, so they are read through the authenticated
    // API client and never from a public storage URL.
    orderInvoice: (id) => `/orders/invoice/${encodeURIComponent(id)}`,
    orderInvoiceDownload: (id) => `/orders/invoice/${encodeURIComponent(id)}/download`,
    // ADMIN ONLY - the backend regenerates a failed invoice. It is never
    // offered to a patient, so the My Orders page never calls it.
    adminOrderInvoiceRetry: (id) => `/admin/order-invoices/${encodeURIComponent(id)}/retry`,

    // Payments
    payments: '/payments',

    // Appointments
    appointments: '/appointments',
    appointmentsByUser: (email) => `/appointments/${email}`,
    appointmentById: (id) => `/appointments/${id}`,
    appointmentPayment: (id) => `/appointments/${id}/pay`,
    appointmentInvoice: (id) => `/appointments/invoice/${encodeURIComponent(id)}`,
    appointmentInvoiceDownload: (id) =>
        `/appointments/invoice/${encodeURIComponent(id)}/download`,
    // Phase 5.2 - patient booking.
    // The doctor must be APPROVED; the backend answers 404
    // `appointment/doctor-not-available` for anybody else.
    appointmentAvailability: (id) => `/appointments/availability/${id}`,
    // The guarded patient cancellation. It releases the reserved capacity
    // exactly once and never touches a paid appointment.
    appointmentCancel: (id) => `/appointments/${id}/cancel`,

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

    // Doctor dashboard (Phase 2 - backend Phase 1)
    doctorProfile: '/doctor/profile',
    // Phase 1 - the profile photograph of the authenticated doctor. The
    // doctor is resolved from the verified token, so there is NO doctor id in
    // the path. The bucket behind it is PUBLIC and is separate from the
    // private health-records bucket.
    doctorProfileImage: '/doctor/profile/image',
    doctorDashboardOverview: '/doctor/dashboard/overview',

    // Doctor dashboard (Phase 2 - backend Phase 2)
    doctorAppointments: '/doctor/appointments',
    doctorAppointmentById: (id) => `/doctor/appointments/${id}`,

    // Doctor availability configuration (Phase 5.1 - backend Phase 5)
    // The doctor is resolved from the verified token, so there is NO doctor id
    // in the path. This is NOT the public `/doctors/:id/availability` route.
    doctorAvailabilityConfig: '/doctor/availability',

    // Doctor facing patient records (consent aware)
    doctorPatients: '/health-records/doctor/patients',
    doctorPatientConsent: (patientId) =>
        `/health-records/doctor/patients/${encodeURIComponent(patientId)}/consent`,
    doctorPatientRecords: (patientId) =>
        `/health-records/doctor/patients/${encodeURIComponent(patientId)}/records`,
    doctorPatientDocumentDownload: (patientId, documentId) =>
        `/health-records/doctor/patients/${encodeURIComponent(patientId)}`
        + `/documents/${encodeURIComponent(documentId)}/download`,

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
