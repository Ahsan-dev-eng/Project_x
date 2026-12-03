import {
    DOCTOR_APPLICATION_DRAFT_STORAGE_KEY,
    readDoctorApplicationDraft,
    saveDoctorApplicationDraft,
    clearDoctorApplicationDraft,
} from './doctorApplicationDraft';

describe('doctorApplicationDraft', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    test('saves and reads back the submitted application', () => {
        const application = {
            name: 'Dr Jane Doe',
            licenseNumber: 'BMDC-1234',
            qualifications: 'MBBS, FCPS',
            specializations: 'Cardiology',
            experience: 12,
            contact: '+15550104242',
            hospital: 'MediMart General',
            location: 'Dhaka',
        };

        expect(saveDoctorApplicationDraft(application)).toBe(true);
        expect(readDoctorApplicationDraft()).toEqual(application);
    });

    test('keeps only the known application fields', () => {
        saveDoctorApplicationDraft({
            name: 'Dr Jane Doe',
            licenseNumber: 'BMDC-1234',
            userId: 'should-never-be-stored',
            role: 'Doctor',
        });

        const draft = readDoctorApplicationDraft();
        expect(draft).toEqual({ name: 'Dr Jane Doe', licenseNumber: 'BMDC-1234' });
        expect(draft.userId).toBeUndefined();
        expect(draft.role).toBeUndefined();
    });

    test('returns null when there is no draft', () => {
        expect(readDoctorApplicationDraft()).toBeNull();
    });

    test('returns null for a corrupted draft', () => {
        window.localStorage.setItem(DOCTOR_APPLICATION_DRAFT_STORAGE_KEY, 'not-json');
        expect(readDoctorApplicationDraft()).toBeNull();
    });

    test('returns null for a draft that holds no usable field', () => {
        window.localStorage.setItem(DOCTOR_APPLICATION_DRAFT_STORAGE_KEY, JSON.stringify({}));
        expect(readDoctorApplicationDraft()).toBeNull();
    });

    test('clears the saved draft', () => {
        saveDoctorApplicationDraft({ name: 'Dr Jane Doe', licenseNumber: 'BMDC-1234' });
        clearDoctorApplicationDraft();
        expect(readDoctorApplicationDraft()).toBeNull();
    });
});
