import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorApplicationForm from './DoctorApplicationForm';
import { submitDoctorApplication } from '../../../services/doctorApplicationsService';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ user: { email: 'jane@example.com', displayName: 'Dr Jane Doe' } }),
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(() => Promise.resolve()) },
}));

jest.mock('../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    submitDoctorApplication: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

// The navigation bar needs the cart context, which this page does not use.
jest.mock('../../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

const makeFile = (name = 'licence.pdf', type = 'application/pdf', size = 2048) =>
    new File(['%PDF-1.4'], name, { type });

const renderForm = () =>
    render(
        <MemoryRouter>
            <DoctorApplicationForm />
        </MemoryRouter>
    );

const fillRequiredFields = () => {
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Dr Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/licence number/i), {
        target: { value: 'BMDC-1234' },
    });
};

const attachFiles = (files) => {
    // The file input is visually hidden, so it is queried by its test id
    // rather than by its (inaccessible) visual affordance.
    const input = screen.getByTestId('credential-file-input');
    fireEvent.change(input, { target: { files } });
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('DoctorApplicationForm rendering', () => {
    test('renders the form with every application field', () => {
        renderForm();

        expect(screen.getByRole('heading', { name: /apply as a doctor/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/licence number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/qualifications/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/specialization/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/years of experience/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/contact phone/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/hospital/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/location/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /choose files/i })).toBeInTheDocument();
    });

    test('explains the credential requirements', () => {
        renderForm();

        expect(screen.getByText(/pdf, jpeg, png or webp/i)).toBeInTheDocument();
        expect(screen.getByText(/up to 10 MB each/i)).toBeInTheDocument();
        expect(screen.getByText(/maximum 5 files/i)).toBeInTheDocument();
    });

    test('prefills the name from the signed-in account', () => {
        renderForm();

        expect(screen.getByLabelText(/full name/i)).toHaveValue('Dr Jane Doe');
    });
});

describe('DoctorApplicationForm validation', () => {
    test('reports a missing name and licence number', async () => {
        renderForm();

        // The name is prefilled from the account, so it is cleared to prove the
        // required-field validation actually runs.
        fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        expect(await screen.findByText(/name must be between 2 and 120 characters/i)).toBeInTheDocument();
        expect(
            screen.getByText(/license number must be between 2 and 64 characters/i)
        ).toBeInTheDocument();
        expect(submitDoctorApplication).not.toHaveBeenCalled();
    });

    test('rejects an invalid phone number', async () => {
        renderForm();
        fillRequiredFields();
        fireEvent.change(screen.getByLabelText(/contact phone/i), {
            target: { value: 'not-a-phone' },
        });

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        expect(await screen.findByText(/contact phone must be 10-15 digits/i)).toBeInTheDocument();
        expect(submitDoctorApplication).not.toHaveBeenCalled();
    });

    test('rejects a decimal experience', async () => {
        renderForm();
        fillRequiredFields();
        fireEvent.change(screen.getByLabelText(/years of experience/i), {
            target: { value: '5.5' },
        });

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        expect(
            await screen.findByText(/experience must be a whole number of years/i)
        ).toBeInTheDocument();
        expect(submitDoctorApplication).not.toHaveBeenCalled();
    });

    test('rejects an invalid licence number', async () => {
        renderForm();
        fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Dr Jane Doe' } });
        fireEvent.change(screen.getByLabelText(/licence number/i), { target: { value: 'A' } });

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        expect(
            await screen.findByText(/license number must be between 2 and 64 characters/i)
        ).toBeInTheDocument();
        expect(submitDoctorApplication).not.toHaveBeenCalled();
    });

    test('rejects a credential with an unsupported mime type', async () => {
        renderForm();
        fillRequiredFields();
        attachFiles([makeFile('notes.txt', 'text/plain')]);

        expect(
            await screen.findByText(/notes\.txt is not a pdf, jpeg, png or webp file/i)
        ).toBeInTheDocument();
    });

    test('rejects a credential larger than 10 MB', async () => {
        renderForm();
        fillRequiredFields();
        const bigFile = makeFile('huge.pdf');
        Object.defineProperty(bigFile, 'size', { value: 10 * 1024 * 1024 + 1 });
        attachFiles([bigFile]);

        expect(await screen.findByText(/huge\.pdf is larger than 10 mb/i)).toBeInTheDocument();
    });

    test('refuses more than five credentials', async () => {
        renderForm();
        fillRequiredFields();
        const files = Array.from({ length: 6 }, (_, index) => makeFile(`doc-${index}.pdf`));
        attachFiles(files);

        expect(
            await screen.findByText(/you can attach at most 5 credential documents/i)
        ).toBeInTheDocument();
    });
});

describe('DoctorApplicationForm submission', () => {
    test('submits the application and the credentials through the service', async () => {
        submitDoctorApplication.mockResolvedValue({
            applicationId: 'app-1',
            verificationStatus: 'pending',
            applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
            credentialsSubmitted: true,
        });

        renderForm();
        fillRequiredFields();
        fireEvent.change(screen.getByLabelText(/specialization/i), {
            target: { value: 'Cardiology' },
        });
        fireEvent.change(screen.getByLabelText(/years of experience/i), {
            target: { value: '12' },
        });
        fireEvent.change(screen.getByLabelText(/contact phone/i), {
            target: { value: '+15550104242' },
        });
        const file = makeFile('licence.pdf');
        attachFiles([file]);

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        await waitFor(() => expect(submitDoctorApplication).toHaveBeenCalledTimes(1));

        const [application, credentials] = submitDoctorApplication.mock.calls[0];
        expect(application).toEqual({
            name: 'Dr Jane Doe',
            licenseNumber: 'BMDC-1234',
            qualifications: '',
            specializations: 'Cardiology',
            experience: 12,
            contact: '+15550104242',
            hospital: '',
            location: '',
        });
        expect(credentials).toHaveLength(1);
        expect(credentials[0].name).toBe('licence.pdf');
    });

    test('shows a pending-review confirmation after a successful submission', async () => {
        submitDoctorApplication.mockResolvedValue({
            applicationId: 'app-1',
            verificationStatus: 'pending',
        });

        renderForm();
        fillRequiredFields();

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        const confirmation = await screen.findByText(/your application has been submitted/i);
        expect(confirmation).toBeInTheDocument();
        // The application is NOT approved and the user is NOT a doctor yet.
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/pending admin review/i);
        expect(alert).not.toHaveTextContent(/approved/i);
        expect(screen.queryByText(/you are now a doctor/i)).not.toBeInTheDocument();
    });

    test('shows the backend error when the submission is refused', async () => {
        submitDoctorApplication.mockRejectedValue({
            response: {
                status: 409,
                data: { error: 'You already have a doctor application on file' },
            },
        });

        renderForm();
        fillRequiredFields();

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        expect(
            await screen.findByText(/you already have a doctor application on file/i)
        ).toBeInTheDocument();
        expect(screen.queryByText(/your application has been submitted/i)).not.toBeInTheDocument();
    });

    test('disables the submit button and prevents a duplicate submission', async () => {
        let resolveSubmission;
        submitDoctorApplication.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveSubmission = resolve;
                })
        );

        renderForm();
        fillRequiredFields();

        fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

        const button = await screen.findByRole('button', { name: /submitting/i });
        expect(button).toBeDisabled();

        // A second click while the request is in flight must not fire again.
        fireEvent.click(button);
        expect(submitDoctorApplication).toHaveBeenCalledTimes(1);

        resolveSubmission({ applicationId: 'app-1', verificationStatus: 'pending' });

        await waitFor(() =>
            expect(screen.getByRole('button', { name: /submit application/i })).toBeEnabled()
        );
    });
});
