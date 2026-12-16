import { z } from 'zod';

/**
 * The shared email rule.
 *
 * It is exported so every authentication form (sign in, register and forgot
 * password) validates an address in exactly the same way.
 */
export const emailSchema = z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address');

const phoneSchema = z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+?\d{10,15}$/, 'Please enter a valid phone number (10-15 digits)');

export const registerSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Name must be at least 2 characters')
            .max(80, 'Name must be at most 80 characters'),
        email: emailSchema,
        password: z
            .string()
            .min(8, 'Password must be at least 8 characters')
            .regex(/[A-Z]/, 'Password must contain an uppercase letter')
            .regex(/[a-z]/, 'Password must contain a lowercase letter')
            .regex(/\d/, 'Password must contain a number'),
        confirmPassword: z.string().min(1, 'Please confirm your password'),
    })
    .refine((data) => data.password === data.confirmPassword, {
        path: ['confirmPassword'],
        message: 'Passwords do not match',
    });

export const reviewSchema = z.object({
    name: z.string().trim().min(2, 'Name is required'),
    email: emailSchema,
    feedback: z
        .string()
        .trim()
        .min(10, 'Feedback must be at least 10 characters long')
        .max(1000, 'Feedback must be at most 1000 characters'),
    rating: z
        .number({ message: 'Please provide a rating' })
        .min(1, 'Please provide a rating')
        .max(5, 'Rating must be between 1 and 5'),
});

export const orderSchema = z.object({
    name: z.string().trim().min(2, 'Name is required'),
    email: emailSchema,
    phoneNumber: phoneSchema,
    address: z
        .string()
        .trim()
        .min(5, 'Please enter a valid address (minimum 5 characters)')
        .max(200, 'Address must be at most 200 characters'),
});

export const productSchema = z.object({
    medicine_name: z.string().trim().min(2, 'Medicine name is required'),
    composition: z.string().trim().optional().or(z.literal('')),
    uses: z.string().trim().optional().or(z.literal('')),
    image_url: z.union([z.literal(''), z.string().url('Please enter a valid image URL')]),
    excellent_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    average_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    poor_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    price: z.coerce.number().positive('Price must be greater than zero'),
    category: z.string().trim().min(1, 'Please select a category'),
}).refine(
    (data) =>
        data.excellent_review_percent + data.average_review_percent + data.poor_review_percent <= 100,
    {
        path: ['poor_review_percent'],
        message: 'Review percentages cannot sum to more than 100%',
    }
);

export const voucherSchema = z.object({
    code: z.string().trim().min(3, 'Please enter a valid voucher code'),
});

/* -------------------------------------------------------------------------
 * Patient health records
 * ---------------------------------------------------------------------- */

/** Selectable values shared by the health record forms and the fixtures. */
export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const GENDER_OPTIONS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
export const MEDICAL_HISTORY_STATUS_OPTIONS = ['Active', 'Resolved'];
export const ALLERGY_SEVERITY_OPTIONS = ['Mild', 'Moderate', 'Severe'];
export const DOCUMENT_CATEGORY_OPTIONS = [
    'Lab Report',
    'Imaging',
    'Prescription',
    'Discharge Summary',
    'Referral',
    'Other',
];
export const ACCESS_SCOPE_OPTIONS = [
    { value: 'profile', label: 'Health profile' },
    { value: 'history', label: 'Medical history' },
    { value: 'allergies', label: 'Allergies' },
    { value: 'documents', label: 'Medical documents' },
    { value: 'prescriptions', label: 'Prescription history' },
    { value: 'consultations', label: 'Consultation history' },
];

const optionalText = (max, message) =>
    z.string().trim().max(max, message).optional().or(z.literal(''));

const optionalChoice = (values) =>
    z.union([z.literal(''), z.enum(values)]).optional();

const optionalNumber = (min, max, label) =>
    z.union([
        z.literal(''),
        z.coerce
            .number()
            .min(min, `${label} must be at least ${min}`)
            .max(max, `${label} must be at most ${max}`),
    ]).optional();

const requiredDate = z
    .string()
    .min(1, 'Date is required')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please use a valid date');

const isNotInFuture = (value) => !value || new Date(value) <= new Date();

export const healthProfileSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(2, 'Full name must be at least 2 characters')
        .max(80, 'Full name must be at most 80 characters'),
    dateOfBirth: requiredDate.refine(isNotInFuture, 'Date of birth cannot be in the future'),
    bloodGroup: optionalChoice(BLOOD_GROUP_OPTIONS),
    gender: optionalChoice(GENDER_OPTIONS),
    heightCm: optionalNumber(30, 250, 'Height'),
    weightKg: optionalNumber(2, 400, 'Weight'),
    emergencyContactName: optionalText(80, 'Emergency contact name must be at most 80 characters'),
    emergencyContactPhone: z
        .string()
        .trim()
        .regex(/^\+?\d{10,15}$/, 'Please enter a valid phone number (10-15 digits)')
        .optional()
        .or(z.literal('')),
    address: optionalText(200, 'Address must be at most 200 characters'),
    chronicConditions: optionalText(1000, 'Notes must be at most 1000 characters'),
});

export const medicalHistorySchema = z.object({
    condition: z
        .string()
        .trim()
        .min(2, 'Condition is required')
        .max(120, 'Condition must be at most 120 characters'),
    diagnosedOn: requiredDate.refine(isNotInFuture, 'Diagnosis date cannot be in the future'),
    status: z.enum(MEDICAL_HISTORY_STATUS_OPTIONS),
    treatingDoctor: optionalText(80, 'Treating doctor must be at most 80 characters'),
    notes: optionalText(1000, 'Notes must be at most 1000 characters'),
});

export const allergySchema = z.object({
    allergen: z
        .string()
        .trim()
        .min(2, 'Allergen is required')
        .max(120, 'Allergen must be at most 120 characters'),
    reaction: z
        .string()
        .trim()
        .min(2, 'Reaction is required')
        .max(120, 'Reaction must be at most 120 characters'),
    severity: z.enum(ALLERGY_SEVERITY_OPTIONS),
    reportedOn: requiredDate.refine(isNotInFuture, 'Reported date cannot be in the future'),
    notes: optionalText(1000, 'Notes must be at most 1000 characters'),
});

export const documentUploadSchema = z.object({
    title: z
        .string()
        .trim()
        .min(2, 'Document title is required')
        .max(120, 'Document title must be at most 120 characters'),
    category: z.enum(DOCUMENT_CATEGORY_OPTIONS),
});

export const accessGrantSchema = z
    .object({
        doctorId: z.string().min(1, 'Please select a doctor'),
        recordScopes: z.array(z.string()).min(1, 'Select at least one record type to share'),
        expiresOn: z.union([z.literal(''), requiredDate]).optional(),
    })
    .refine((data) => !data.expiresOn || new Date(data.expiresOn) > new Date(), {
        path: ['expiresOn'],
        message: 'Expiry date must be in the future',
    });

/* -------------------------------------------------------------------------
 * Doctor self-registration and verification (Module 4)
 * ---------------------------------------------------------------------- */

/**
 * The credential rules, mirrored from the backend:
 * `backend/middleware/upload.js` (MAX_CREDENTIAL_FILES) and
 * `backend/services/documentService.js` (MAX_DOCUMENT_BYTES, ALLOWED_MIME_TYPES).
 *
 * They live in this module because it is a pure module (it only imports zod),
 * so both the form and the API service can share them without pulling the
 * Axios/Firebase stack into the validation layer.
 */
export const DOCTOR_CREDENTIAL_MAX_FILES = 5;
export const DOCTOR_CREDENTIAL_MAX_SIZE_BYTES = 10 * 1024 * 1024;
export const DOCTOR_CREDENTIAL_ACCEPTED_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
];

/**
 * A single credential document.
 *
 * The browser's `File` object is validated structurally rather than with
 * `instanceof File` so the rule also holds for the plain objects used in the
 * unit tests and for any future wrapper around the picked file.
 */
const doctorCredentialFileSchema = z.custom(
    (value) =>
        !!value &&
        typeof value.name === 'string' &&
        typeof value.size === 'number' &&
        typeof value.type === 'string',
    { message: 'Unsupported credential file' }
);

/**
 * The credential list of an application.
 *
 * Every problem is reported on the `credentials` field itself so the form can
 * show one clear message instead of an anonymous list of array errors.
 */
const doctorCredentialsSchema = z
    .array(doctorCredentialFileSchema)
    .max(
        DOCTOR_CREDENTIAL_MAX_FILES,
        `You can attach at most ${DOCTOR_CREDENTIAL_MAX_FILES} credential documents`
    )
    .superRefine((files, ctx) => {
        const problems = [];
        files.forEach((file) => {
            if (!DOCTOR_CREDENTIAL_ACCEPTED_TYPES.includes(file.type)) {
                problems.push(`${file.name} is not a PDF, JPEG, PNG or WebP file`);
            } else if (file.size > DOCTOR_CREDENTIAL_MAX_SIZE_BYTES) {
                problems.push(`${file.name} is larger than 10 MB`);
            }
        });
        if (problems.length) {
            ctx.addIssue({ code: 'custom', path: [], message: problems.join('. ') });
        }
    });

/**
 * The doctor application form.
 *
 * The limits mirror `doctorApplicationValidation` in
 * `backend/middleware/validators.js`:
 *   name           2-120 characters (required)
 *   licenseNumber  2-64 characters (required)
 *   qualifications up to 500 characters
 *   specializations up to 200 characters
 *   experience     whole number of years between 0 and 80
 *   contact        10-15 digits, optionally prefixed with +
 *   hospital       up to 200 characters
 *   location       up to 200 characters
 *   credentials    up to 5 files, PDF/JPEG/PNG/WebP, 10 MB each
 */
export const doctorApplicationSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Name must be between 2 and 120 characters')
        .max(120, 'Name must be between 2 and 120 characters'),
    licenseNumber: z
        .string()
        .trim()
        .min(2, 'License number must be between 2 and 64 characters')
        .max(64, 'License number must be between 2 and 64 characters'),
    qualifications: z
        .string()
        .trim()
        .max(500, 'Qualifications must be at most 500 characters')
        .optional()
        .or(z.literal('')),
    specializations: z
        .string()
        .trim()
        .max(200, 'Specialization must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    experience: z.preprocess(
        (value) => (value === '' || value === null || value === undefined ? undefined : value),
        z.coerce
            .number({ message: 'Experience must be a number of years' })
            .int('Experience must be a whole number of years')
            .min(0, 'Experience must be between 0 and 80 years')
            .max(80, 'Experience must be between 0 and 80 years')
            .optional()
    ),
    contact: z
        .string()
        .trim()
        .regex(/^\+?\d{10,15}$/, 'Contact phone must be 10-15 digits')
        .optional()
        .or(z.literal('')),
    hospital: z
        .string()
        .trim()
        .max(200, 'Hospital must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    location: z
        .string()
        .trim()
        .max(200, 'Location must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    credentials: doctorCredentialsSchema,
});

/* -------------------------------------------------------------------------
 * Doctor profile management (Phase 1 - backend Phase 1)
 * ------------------------------------------------------------------------- */

/**
 * The profile photograph rules, mirrored from the backend:
 *   - the multipart field name is `file`,
 *   - only JPEG, PNG and WebP are accepted,
 *   - the maximum size is 10 MB.
 *
 * They live in this module because it is a pure module (it only imports zod),
 * so both the form and the API service can share them without pulling the
 * Axios/Firebase stack into the validation layer.
 */
export const DOCTOR_PROFILE_IMAGE_FIELD_NAME = 'file';
export const DOCTOR_PROFILE_IMAGE_MAX_SIZE_BYTES = 10 * 1024 * 1024;
export const DOCTOR_PROFILE_IMAGE_ACCEPTED_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
];

/** The consultation fee is in USD major units. */
export const DOCTOR_PROFILE_FEE_MIN = 1;
export const DOCTOR_PROFILE_FEE_MAX = 1000;

/** The experience is a whole number of years. */
export const DOCTOR_PROFILE_EXPERIENCE_MIN = 0;
export const DOCTOR_PROFILE_EXPERIENCE_MAX = 80;

/**
 * The editable professional profile of a doctor.
 *
 * The limits mirror the backend validation of `PUT /doctor/profile`:
 *   name           2-120 characters (required)
 *   qualifications up to 500 characters
 *   specializations up to 200 characters
 *   contact        up to 40 characters
 *   hospital       up to 200 characters
 *   location       up to 200 characters
 *   department     up to 200 characters
 *   experience     whole number of years between 0 and 80
 *   consultation_fee  USD between 1 and 1000, at most two decimal places
 *
 * The NUMERIC fields stay STRINGS in the form. A number input would silently
 * round `45.999` to a value the backend refuses, so the raw text is validated
 * and only converted to a number by the service layer.
 */
export const doctorProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Name must be between 2 and 120 characters')
        .max(120, 'Name must be between 2 and 120 characters'),
    qualifications: z
        .string()
        .trim()
        .max(500, 'Qualifications must be at most 500 characters')
        .optional()
        .or(z.literal('')),
    specializations: z
        .string()
        .trim()
        .max(200, 'Specialization must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    contact: z
        .string()
        .trim()
        .max(40, 'Contact must be at most 40 characters')
        .regex(
            /^[+()\d\s-]*$/,
            'Contact must contain only digits, spaces and the characters + - ( )'
        )
        .optional()
        .or(z.literal('')),
    hospital: z
        .string()
        .trim()
        .max(200, 'Hospital must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    location: z
        .string()
        .trim()
        .max(200, 'Location must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    department: z
        .string()
        .trim()
        .max(200, 'Department must be at most 200 characters')
        .optional()
        .or(z.literal('')),
    experience: z
        .string()
        .trim()
        .optional()
        .refine(
            (value) => value === undefined || value === '' || /^\d+$/.test(value),
            'Experience must be a whole number of years'
        )
        .refine(
            (value) =>
                value === undefined ||
                value === '' ||
                Number(value) >= DOCTOR_PROFILE_EXPERIENCE_MIN,
            `Experience must be at least ${DOCTOR_PROFILE_EXPERIENCE_MIN} years`
        )
        .refine(
            (value) =>
                value === undefined ||
                value === '' ||
                Number(value) <= DOCTOR_PROFILE_EXPERIENCE_MAX,
            `Experience must be between ${DOCTOR_PROFILE_EXPERIENCE_MIN} and ${DOCTOR_PROFILE_EXPERIENCE_MAX} years`
        ),
    consultation_fee: z
        .string()
        .trim()
        .optional()
        .refine(
            (value) =>
                value === undefined || value === '' || /^\d+(\.\d{1,2})?$/.test(value),
            'Consultation fee must be a number with at most two decimal places'
        )
        .refine(
            (value) =>
                value === undefined || value === '' || Number(value) >= DOCTOR_PROFILE_FEE_MIN,
            `Consultation fee must be at least $${DOCTOR_PROFILE_FEE_MIN}`
        )
        .refine(
            (value) =>
                value === undefined || value === '' || Number(value) <= DOCTOR_PROFILE_FEE_MAX,
            `Consultation fee must be at most $${DOCTOR_PROFILE_FEE_MAX}`
        ),
});


/* -------------------------------------------------------------------------
 * Doctor availability (Phase 5.1 - backend Phase 5)
 * ------------------------------------------------------------------------- */

/**
 * The seven weekday names the weekly working-hours configuration uses.
 *
 * The vocabulary is EXACTLY the backend's `WEEKDAY_NAMES`
 * (backend/models/index.js and backend/services/appointmentTimezone.js), so a
 * weekday can never be sent that the backend would refuse. The order below is
 * the Monday-first order the schedule is SHOWN in - the backend groups the
 * entries by weekday itself and never depends on their order.
 */
export const DOCTOR_AVAILABILITY_WEEKDAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
];

/** The slot lengths the backend accepts (SUPPORTED_SLOT_DURATIONS). */
export const DOCTOR_AVAILABILITY_SLOT_DURATIONS = [15, 30, 45, 60, 90, 120];

/** The maximum number of appointments per day (MAX_DAILY_CAPACITY). */
export const DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY = 20;

/** The fallback values the backend uses for a profile that has none. */
export const DOCTOR_AVAILABILITY_DEFAULT_TIME_ZONE = 'UTC';
export const DOCTOR_AVAILABILITY_DEFAULT_SLOT_DURATION = 60;
export const DOCTOR_AVAILABILITY_DEFAULT_DAILY_CAPACITY = 20;

/**
 * True when the value is a canonical IANA time zone identifier.
 *
 * The check is the SAME one the backend performs (backend/models/index.js,
 * `isValidTimeZone`): building an `Intl.DateTimeFormat` with the zone throws a
 * RangeError for an identifier the runtime does not know.
 *
 * @param {*} value the candidate identifier
 * @returns {boolean} true when the runtime accepts the zone
 */
export const isValidIanaTimeZone = (value) => {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: value.trim() });
        return true;
    } catch (error) {
        return false;
    }
};

const doctorAvailabilityIntervalSchema = z.object({
    day: z.enum(DOCTOR_AVAILABILITY_WEEKDAYS),
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Start time must be in HH:mm format'),
    end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'End time must be in HH:mm format'),
});

/**
 * The doctor availability configuration, mirroring the backend validation.
 *
 * The rules are the ones the backend enforces:
 *   - the time zone must be a valid IANA identifier,
 *   - every working-hour interval needs a known weekday and two "HH:mm" clock
 *     times,
 *   - an interval must end AFTER it starts,
 *   - two intervals of the same day must not overlap,
 *   - the slot duration must be one the backend supports,
 *   - the daily capacity must be a whole number between 1 and 20.
 */
export const doctorAvailabilitySchema = z
    .object({
        timeZone: z
            .string()
            .trim()
            .min(1, 'Time zone is required')
            .refine(isValidIanaTimeZone, 'Select a valid IANA time zone'),
        slotDurationMinutes: z
            .number({ message: 'The slot length must be a whole number of minutes' })
            .int('The slot length must be a whole number of minutes')
            .refine(
                (value) => DOCTOR_AVAILABILITY_SLOT_DURATIONS.includes(value),
                `The slot length must be one of: ${DOCTOR_AVAILABILITY_SLOT_DURATIONS.join(', ')} minutes`
            ),
        dailyCapacity: z
            .coerce.number({ message: 'The daily capacity must be a whole number between 1 and 20' })
            .int('The daily capacity must be a whole number between 1 and 20')
            .min(1, 'The daily capacity must be at least 1')
            .max(
                DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY,
                `The daily capacity must be at most ${DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY}`
            ),
        weeklyWorkingHours: z.array(doctorAvailabilityIntervalSchema),
    })
    .superRefine((configuration, ctx) => {
        configuration.weeklyWorkingHours.forEach((interval, index) => {
            if (interval.start >= interval.end) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['weeklyWorkingHours', index, 'end'],
                    message: 'The end time must be after the start time.',
                });
            }
        });

        // Two intervals of the same day must not overlap. Touching intervals
        // (12:00 is both the end of one and the start of the next) are allowed,
        // exactly like the backend.
        const byDay = new Map();
        configuration.weeklyWorkingHours.forEach((interval, index) => {
            if (!byDay.has(interval.day)) byDay.set(interval.day, []);
            byDay.get(interval.day).push({ ...interval, index });
        });
        byDay.forEach((intervals) => {
            const sorted = [...intervals].sort((a, b) => (a.start < b.start ? -1 : 1));
            for (let i = 1; i < sorted.length; i += 1) {
                if (sorted[i - 1].end > sorted[i].start) {
                    ctx.addIssue({
                        code: 'custom',
                        path: ['weeklyWorkingHours', sorted[i].index, 'start'],
                        message: 'The working hours of the same day must not overlap.',
                    });
                }
            }
        });
    });

const schemas = {
    registerSchema,
    reviewSchema,
    orderSchema,
    productSchema,
    voucherSchema,
    healthProfileSchema,
    medicalHistorySchema,
    allergySchema,
    documentUploadSchema,
    accessGrantSchema,
    doctorApplicationSchema,
    doctorAvailabilitySchema,
    doctorProfileSchema,
};

export default schemas;
