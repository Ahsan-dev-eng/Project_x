import {
    healthProfileSchema,
    medicalHistorySchema,
    allergySchema,
    documentUploadSchema,
    accessGrantSchema,
    doctorApplicationSchema,
    doctorAvailabilitySchema,
    doctorProfileSchema,
    DOCTOR_PROFILE_IMAGE_ACCEPTED_TYPES,
    DOCTOR_PROFILE_IMAGE_MAX_SIZE_BYTES,
    DOCTOR_PROFILE_IMAGE_FIELD_NAME,
    DOCTOR_PROFILE_FEE_MIN,
    DOCTOR_PROFILE_FEE_MAX,
    DOCTOR_PROFILE_EXPERIENCE_MAX,
    DOCTOR_AVAILABILITY_WEEKDAYS,
    DOCTOR_AVAILABILITY_SLOT_DURATIONS,
    DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY,
    isValidIanaTimeZone,
    DOCTOR_CREDENTIAL_MAX_FILES,
    DOCTOR_CREDENTIAL_MAX_SIZE_BYTES,
    DOCTOR_CREDENTIAL_ACCEPTED_TYPES,
} from './schemas';

const validProfile = {
    fullName: 'Alex Patient',
    dateOfBirth: '1990-05-14',
    bloodGroup: 'O+',
    gender: 'Female',
    heightCm: 168,
    weightKg: 63,
    emergencyContactName: 'Sam Patient',
    emergencyContactPhone: '+15550104242',
    address: '1 Example Street',
    chronicConditions: '',
};

describe('healthProfileSchema', () => {
    test('accepts a complete profile', () => {
        const result = healthProfileSchema.safeParse(validProfile);
        expect(result.success).toBe(true);
    });

    test('requires a full name of at least two characters', () => {
        const result = healthProfileSchema.safeParse({ ...validProfile, fullName: 'A' });
        expect(result.success).toBe(false);
    });

    test('rejects a date of birth in the future', () => {
        const future = new Date();
        future.setFullYear(future.getFullYear() + 1);
        const result = healthProfileSchema.safeParse({
            ...validProfile,
            dateOfBirth: future.toISOString().slice(0, 10),
        });
        expect(result.success).toBe(false);
    });

    test('rejects an invalid phone number', () => {
        const result = healthProfileSchema.safeParse({
            ...validProfile,
            emergencyContactPhone: 'not-a-phone',
        });
        expect(result.success).toBe(false);
    });

    test('allows optional fields to be blank', () => {
        const result = healthProfileSchema.safeParse({
            ...validProfile,
            bloodGroup: '',
            gender: '',
            heightCm: '',
            weightKg: '',
            emergencyContactName: '',
            emergencyContactPhone: '',
        });
        expect(result.success).toBe(true);
    });

    test('rejects a non numeric height', () => {
        const result = healthProfileSchema.safeParse({ ...validProfile, heightCm: 'tall' });
        expect(result.success).toBe(false);
    });
});

describe('medicalHistorySchema', () => {
    const validEntry = {
        condition: 'Asthma',
        diagnosedOn: '2015-06-01',
        status: 'Active',
        treatingDoctor: '',
        notes: '',
    };

    test('accepts a valid entry', () => {
        expect(medicalHistorySchema.safeParse(validEntry).success).toBe(true);
    });

    test('requires a condition', () => {
        expect(medicalHistorySchema.safeParse({ ...validEntry, condition: '' }).success).toBe(false);
    });

    test('rejects an unknown status', () => {
        expect(medicalHistorySchema.safeParse({ ...validEntry, status: 'Unknown' }).success).toBe(
            false
        );
    });

    test('rejects a diagnosis date in the future', () => {
        const future = new Date();
        future.setFullYear(future.getFullYear() + 1);
        expect(
            medicalHistorySchema.safeParse({
                ...validEntry,
                diagnosedOn: future.toISOString().slice(0, 10),
            }).success
        ).toBe(false);
    });
});

describe('allergySchema', () => {
    const validAllergy = {
        allergen: 'Penicillin',
        reaction: 'Skin rash',
        severity: 'Moderate',
        reportedOn: '2018-02-10',
        notes: '',
    };

    test('accepts a valid allergy', () => {
        expect(allergySchema.safeParse(validAllergy).success).toBe(true);
    });

    test('requires an allergen and a reaction', () => {
        expect(allergySchema.safeParse({ ...validAllergy, allergen: '' }).success).toBe(false);
        expect(allergySchema.safeParse({ ...validAllergy, reaction: '' }).success).toBe(false);
    });

    test('rejects an unknown severity', () => {
        expect(allergySchema.safeParse({ ...validAllergy, severity: 'Critical' }).success).toBe(false);
    });
});

describe('documentUploadSchema', () => {
    test('requires a title and a known category', () => {
        expect(
            documentUploadSchema.safeParse({ title: 'Lab report', category: 'Lab Report' }).success
        ).toBe(true);
        expect(documentUploadSchema.safeParse({ title: '', category: 'Lab Report' }).success).toBe(
            false
        );
        expect(
            documentUploadSchema.safeParse({ title: 'Lab report', category: 'Unknown' }).success
        ).toBe(false);
    });
});

describe('accessGrantSchema', () => {
    test('requires a doctor and at least one record scope', () => {
        expect(
            accessGrantSchema.safeParse({ doctorId: 'doc-1', recordScopes: ['history'] }).success
        ).toBe(true);
        expect(accessGrantSchema.safeParse({ doctorId: '', recordScopes: ['history'] }).success).toBe(
            false
        );
        expect(accessGrantSchema.safeParse({ doctorId: 'doc-1', recordScopes: [] }).success).toBe(
            false
        );
    });

    test('rejects an expiry date in the past', () => {
        expect(
            accessGrantSchema.safeParse({
                doctorId: 'doc-1',
                recordScopes: ['history'],
                expiresOn: '2001-01-01',
            }).success
        ).toBe(false);
    });
});

describe('doctorApplicationSchema', () => {
    const credential = (overrides = {}) => ({
        name: 'licence.pdf',
        size: 1024,
        type: 'application/pdf',
        ...overrides,
    });

    const validApplication = {
        name: 'Dr Jane Doe',
        licenseNumber: 'BMDC-1234',
        qualifications: 'MBBS, FCPS',
        specializations: 'Cardiology',
        experience: 12,
        contact: '+15550104242',
        hospital: 'MediMart General',
        location: 'Dhaka',
        credentials: [credential()],
    };

    test('accepts a complete application', () => {
        expect(doctorApplicationSchema.safeParse(validApplication).success).toBe(true);
    });

    test('requires a name and a licence number', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, name: '' }).success).toBe(false);
        expect(
            doctorApplicationSchema.safeParse({ ...validApplication, licenseNumber: '' }).success
        ).toBe(false);
    });

    test('enforces the backend name length of 2 to 120 characters', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, name: 'A' }).success).toBe(false);
        expect(
            doctorApplicationSchema.safeParse({ ...validApplication, name: 'x'.repeat(121) }).success
        ).toBe(false);
    });

    test('enforces the backend licence number length of 2 to 64 characters', () => {
        expect(
            doctorApplicationSchema.safeParse({ ...validApplication, licenseNumber: 'A' }).success
        ).toBe(false);
        expect(
            doctorApplicationSchema.safeParse({
                ...validApplication,
                licenseNumber: 'x'.repeat(65),
            }).success
        ).toBe(false);
    });

    test('rejects an invalid phone number', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, contact: 'not-a-phone' }).success).toBe(
            false
        );
        expect(
            doctorApplicationSchema.safeParse({ ...validApplication, contact: '+123456789' }).success
        ).toBe(false);
    });

    test('allows a blank phone number because the backend treats it as optional', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, contact: '' }).success).toBe(true);
    });

    test('rejects a decimal experience', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, experience: 5.5 }).success).toBe(
            false
        );
    });

    test('rejects an experience outside 0 to 80 years', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, experience: -1 }).success).toBe(
            false
        );
        expect(doctorApplicationSchema.safeParse({ ...validApplication, experience: 81 }).success).toBe(
            false
        );
    });

    test('allows a blank experience', () => {
        expect(doctorApplicationSchema.safeParse({ ...validApplication, experience: '' }).success).toBe(
            true
        );
    });

    test('rejects a credential with an unsupported mime type', () => {
        const result = doctorApplicationSchema.safeParse({
            ...validApplication,
            credentials: [credential({ name: 'notes.txt', type: 'text/plain' })],
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toContain('not a PDF, JPEG, PNG or WebP file');
    });

    test('rejects a credential larger than 10 MB', () => {
        const result = doctorApplicationSchema.safeParse({
            ...validApplication,
            credentials: [
                credential({ size: DOCTOR_CREDENTIAL_MAX_SIZE_BYTES + 1 }),
            ],
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toContain('larger than 10 MB');
    });

    test('rejects more than the maximum number of credentials', () => {
        const credentials = Array.from({ length: DOCTOR_CREDENTIAL_MAX_FILES + 1 }, (_, index) =>
            credential({ name: `doc-${index}.pdf` })
        );
        const result = doctorApplicationSchema.safeParse({ ...validApplication, credentials });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toContain(
            `at most ${DOCTOR_CREDENTIAL_MAX_FILES} credential documents`
        );
    });

    test('accepts the maximum number of credentials', () => {
        const credentials = Array.from({ length: DOCTOR_CREDENTIAL_MAX_FILES }, (_, index) =>
            credential({ name: `doc-${index}.pdf` })
        );
        expect(
            doctorApplicationSchema.safeParse({ ...validApplication, credentials }).success
        ).toBe(true);
    });

    test('exposes the accepted credential types', () => {
        expect(DOCTOR_CREDENTIAL_ACCEPTED_TYPES).toEqual([
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp',
        ]);
    });
});

describe('doctorAvailabilitySchema', () => {
    const validAvailability = {
        timeZone: 'Asia/Dhaka',
        slotDurationMinutes: 60,
        dailyCapacity: 12,
        weeklyWorkingHours: [{ day: 'Monday', start: '09:00', end: '17:00' }],
    };

    test('accepts a valid configuration', () => {
        expect(doctorAvailabilitySchema.safeParse(validAvailability).success).toBe(true);
    });

    test('accepts a schedule with every weekday closed', () => {
        // A closed weekday is represented by the ABSENCE of its entry, so an
        // empty list is a valid configuration.
        expect(
            doctorAvailabilitySchema.safeParse({
                ...validAvailability,
                weeklyWorkingHours: [],
            }).success
        ).toBe(true);
    });

    test('rejects an invalid time zone', () => {
        expect(
            doctorAvailabilitySchema.safeParse({ ...validAvailability, timeZone: 'Not/AZone' }).success
        ).toBe(false);
    });

    test('rejects a working-hours range that ends before it starts', () => {
        const result = doctorAvailabilitySchema.safeParse({
            ...validAvailability,
            weeklyWorkingHours: [{ day: 'Monday', start: '09:00', end: '08:00' }],
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe(
            'The end time must be after the start time.'
        );
    });

    test('rejects two overlapping intervals of the same day', () => {
        const result = doctorAvailabilitySchema.safeParse({
            ...validAvailability,
            weeklyWorkingHours: [
                { day: 'Monday', start: '09:00', end: '12:00' },
                { day: 'Monday', start: '11:00', end: '15:00' },
            ],
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe(
            'The working hours of the same day must not overlap.'
        );
    });

    test('allows intervals that only touch each other', () => {
        expect(
            doctorAvailabilitySchema.safeParse({
                ...validAvailability,
                weeklyWorkingHours: [
                    { day: 'Monday', start: '09:00', end: '12:00' },
                    { day: 'Monday', start: '12:00', end: '15:00' },
                ],
            }).success
        ).toBe(true);
    });

    test('rejects an unknown weekday', () => {
        expect(
            doctorAvailabilitySchema.safeParse({
                ...validAvailability,
                weeklyWorkingHours: [{ day: 'Funday', start: '09:00', end: '17:00' }],
            }).success
        ).toBe(false);
    });

    test('rejects a slot duration the backend does not support', () => {
        expect(
            doctorAvailabilitySchema.safeParse({ ...validAvailability, slotDurationMinutes: 25 })
                .success
        ).toBe(false);
    });

    test('rejects a daily capacity outside 1 to 20', () => {
        expect(
            doctorAvailabilitySchema.safeParse({ ...validAvailability, dailyCapacity: 0 }).success
        ).toBe(false);
        expect(
            doctorAvailabilitySchema.safeParse({ ...validAvailability, dailyCapacity: 21 }).success
        ).toBe(false);
    });

    test('exposes the backend constants it mirrors', () => {
        expect(DOCTOR_AVAILABILITY_WEEKDAYS).toEqual([
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
        ]);
        expect(DOCTOR_AVAILABILITY_SLOT_DURATIONS).toEqual([15, 30, 45, 60, 90, 120]);
        expect(DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY).toBe(20);
    });

    test('recognises only valid IANA time zones', () => {
        expect(isValidIanaTimeZone('Asia/Dhaka')).toBe(true);
        expect(isValidIanaTimeZone('UTC')).toBe(true);
        expect(isValidIanaTimeZone('Not/AZone')).toBe(false);
        expect(isValidIanaTimeZone('')).toBe(false);
    });
});

describe('doctorProfileSchema', () => {
    const validProfile = {
        name: 'Dr Jane Doe',
        qualifications: 'MBBS, FCPS',
        specializations: 'Cardiology',
        contact: '+15550104242',
        hospital: 'City Hospital',
        location: 'Dhaka',
        department: 'Medicine',
        experience: '12',
        consultation_fee: '45',
    };

    test('accepts a complete profile', () => {
        expect(doctorProfileSchema.safeParse(validProfile).success).toBe(true);
    });

    test('accepts an empty optional field', () => {
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, hospital: '' }).success
        ).toBe(true);
    });

    test('requires a name of at least two characters', () => {
        expect(doctorProfileSchema.safeParse({ ...validProfile, name: '' }).success).toBe(false);
        expect(doctorProfileSchema.safeParse({ ...validProfile, name: 'A' }).success).toBe(false);
    });

    test('rejects a consultation fee outside the accepted range', () => {
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, consultation_fee: '0.99' }).success
        ).toBe(false);
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, consultation_fee: '1000.01' }).success
        ).toBe(false);
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, consultation_fee: '-5' }).success
        ).toBe(false);
    });

    test('rejects a consultation fee with more than two decimal places', () => {
        const result = doctorProfileSchema.safeParse({
            ...validProfile,
            consultation_fee: '45.999',
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toContain('two decimal places');
    });

    test('accepts a consultation fee with two decimal places', () => {
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, consultation_fee: '45.50' }).success
        ).toBe(true);
    });

    test('rejects an experience that is not a whole number of years', () => {
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, experience: '12.5' }).success
        ).toBe(false);
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, experience: '-1' }).success
        ).toBe(false);
        expect(
            doctorProfileSchema.safeParse({
                ...validProfile,
                experience: String(DOCTOR_PROFILE_EXPERIENCE_MAX + 1),
            }).success
        ).toBe(false);
    });

    test('rejects a contact that is not a phone number', () => {
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, contact: 'call me' }).success
        ).toBe(false);
        // The number the doctor already has on file must stay valid.
        expect(
            doctorProfileSchema.safeParse({ ...validProfile, contact: '+94 11 234 5678' }).success
        ).toBe(true);
    });

    test('exposes the photograph rules it mirrors', () => {
        expect(DOCTOR_PROFILE_IMAGE_FIELD_NAME).toBe('file');
        expect(DOCTOR_PROFILE_IMAGE_ACCEPTED_TYPES).toEqual([
            'image/jpeg',
            'image/png',
            'image/webp',
        ]);
        expect(DOCTOR_PROFILE_IMAGE_MAX_SIZE_BYTES).toBe(10 * 1024 * 1024);
        expect(DOCTOR_PROFILE_FEE_MIN).toBe(1);
        expect(DOCTOR_PROFILE_FEE_MAX).toBe(1000);
    });
});
