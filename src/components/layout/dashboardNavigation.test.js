import {
    patientNavigationItems,
    doctorNavigationItems,
    adminNavigationItems,
    isNavigationItemActive,
    DEFERRED_DOCTOR_DESTINATIONS,
} from './dashboardNavigation';

const labels = (items) => items.map((item) => item.text);
const expectLabelsAbsent = (items, absentLabels) => {
    absentLabels.forEach((label) => {
        expect(labels(items)).not.toContain(label);
    });
};

describe('dashboard navigation configuration', () => {
    test('keeps patient shopping in the patient menu only', () => {
        expect(labels(patientNavigationItems)).toEqual(
            expect.arrayContaining(['Overview', 'Medicines', 'Cart', 'My Orders'])
        );
        expectLabelsAbsent(doctorNavigationItems, ['Medicines', 'Cart']);
        expectLabelsAbsent(adminNavigationItems, ['Medicines', 'Cart']);
    });

    test('keeps admin and doctor destinations separate', () => {
        expect(labels(adminNavigationItems)).toEqual(
            expect.arrayContaining(['Manage Orders', 'Inventory', 'Manage Doctors'])
        );
        expect(labels(doctorNavigationItems)).toEqual(
            expect.arrayContaining(['My Appointments', 'My Patients', 'Availability'])
        );
        expectLabelsAbsent(doctorNavigationItems, [
            'Manage Orders',
            'Manage Doctors',
            'Make Admin',
        ]);
        expectLabelsAbsent(adminNavigationItems, ['My Patients', 'Availability']);
    });

    test('matches overview and nested section destinations precisely', () => {
        const overview = { path: '/doctor/dashboard' };
        const appointments = { path: '/doctor/dashboard/appointments' };

        expect(isNavigationItemActive('/doctor/dashboard', overview)).toBe(true);
        expect(isNavigationItemActive('/doctor/dashboard/appointments', overview)).toBe(false);
        expect(isNavigationItemActive('/doctor/dashboard/appointments', appointments)).toBe(true);
        expect(
            isNavigationItemActive('/doctor/dashboard/appointments/appointment-1', appointments)
        ).toBe(true);
    });

    test('does not expose destinations without verified dashboard routes', () => {
        // The approved design lists these destinations, but F2 must not invent
        // routes or pages for them. They are therefore deferred, not exposed.
        expectLabelsAbsent(patientNavigationItems, ['Settings', 'MediBot']);
        expectLabelsAbsent(doctorNavigationItems, DEFERRED_DOCTOR_DESTINATIONS);
        expectLabelsAbsent(adminNavigationItems, ['Settings', 'MediBot']);
    });

    test('documents every deferred doctor destination explicitly', () => {
        expect(DEFERRED_DOCTOR_DESTINATIONS).toEqual([
            'Patient Records',
            'MediBot',
            'Settings',
        ]);
    });
});
