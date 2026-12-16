/**
 * Tests for the profile photograph picker.
 *
 * The service layer is mocked, so the tests assert what the COMPONENT sends
 * and how it reacts to the answer of the backend.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProfileImageUploader from './ProfileImageUploader';
import {
    removeDoctorProfileImage,
    uploadDoctorProfileImage,
} from '../../../services/doctorDashboardService';
import swal from '../../../services/notification';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    uploadDoctorProfileImage: jest.fn(),
    removeDoctorProfileImage: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    PROFILE_IMAGE_ACCEPTED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
    PROFILE_IMAGE_MAX_SIZE_BYTES: 10 * 1024 * 1024,
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn() },
}));

const createObjectURL = jest.fn(() => 'blob:preview-1');
const revokeObjectURL = jest.fn();

/** A JPEG of the given size. */
const imageFile = (name = 'photo.jpg', type = 'image/jpeg', size = 2048) => {
    const file = new File(['bytes'], name, { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
};

const renderUploader = (props = {}) =>
    render(<ProfileImageUploader image="https://example.test/old.jpg" {...props} />);

beforeEach(() => {
    jest.clearAllMocks();
    createObjectURL.mockImplementation(() => 'blob:preview-1');
    revokeObjectURL.mockImplementation(() => undefined);
    window.URL.createObjectURL = createObjectURL;
    window.URL.revokeObjectURL = revokeObjectURL;
    swal.fire.mockResolvedValue({ isConfirmed: true, isDismissed: false });
    uploadDoctorProfileImage.mockResolvedValue({ image: 'https://example.test/new.jpg' });
    removeDoctorProfileImage.mockResolvedValue({ image: '' });
});

describe('ProfileImageUploader', () => {
    test('shows the current photograph', () => {
        renderUploader();

        expect(screen.getByAltText('Profile photograph preview')).toHaveAttribute(
            'src',
            'https://example.test/old.jpg'
        );
    });

    test('shows a placeholder when there is no photograph', () => {
        renderUploader({ image: '' });

        expect(screen.queryByAltText('Profile photograph preview')).not.toBeInTheDocument();
        expect(screen.getByText('Profile photograph')).toBeInTheDocument();
    });

    test('previews the selected photograph before it is uploaded', () => {
        renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile()] },
        });

        expect(createObjectURL).toHaveBeenCalledTimes(1);
        expect(screen.getByAltText('Profile photograph preview')).toHaveAttribute(
            'src',
            'blob:preview-1'
        );
        expect(screen.getByText(/photo\.jpg/)).toBeInTheDocument();
        // The upload only happens when the doctor asks for it.
        expect(uploadDoctorProfileImage).not.toHaveBeenCalled();
    });

    test('rejects an unsupported file type', () => {
        renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile('notes.txt', 'text/plain')] },
        });

        expect(
            screen.getByText(/Unsupported file type. Please upload a JPEG, PNG or WebP image./)
        ).toBeInTheDocument();
        expect(createObjectURL).not.toHaveBeenCalled();
    });

    test('rejects a file larger than 10 MB', () => {
        renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile('big.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1)] },
        });

        expect(
            screen.getByText(/File is larger than 10 MB. Please choose a smaller file./)
        ).toBeInTheDocument();
        expect(createObjectURL).not.toHaveBeenCalled();
    });

    test('replaces the preview and releases the previous object url', () => {
        renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile('first.jpg')] },
        });
        createObjectURL.mockImplementation(() => 'blob:preview-2');
        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile('second.jpg')] },
        });

        expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
        expect(screen.getByAltText('Profile photograph preview')).toHaveAttribute(
            'src',
            'blob:preview-2'
        );
    });

    test('uploads the selected photograph and shows the stored one', async () => {
        const onImageChange = jest.fn();
        renderUploader({ onImageChange });

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile()] },
        });
        fireEvent.click(screen.getByRole('button', { name: /upload photo/i }));

        await waitFor(() => expect(uploadDoctorProfileImage).toHaveBeenCalledTimes(1));
        await waitFor(() =>
            expect(screen.getByAltText('Profile photograph preview')).toHaveAttribute(
                'src',
                'https://example.test/new.jpg'
            )
        );
        expect(onImageChange).toHaveBeenCalledWith('https://example.test/new.jpg');
    });

    test('shows the server error when the upload fails', async () => {
        uploadDoctorProfileImage.mockRejectedValue({
            response: { status: 400, data: { error: 'Unsupported file type' } },
        });
        renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile()] },
        });
        fireEvent.click(screen.getByRole('button', { name: /upload photo/i }));

        expect(await screen.findByText('Unsupported file type')).toBeInTheDocument();
    });

    test('removes the photograph after the doctor confirms', async () => {
        const onImageChange = jest.fn();
        renderUploader({ onImageChange });

        fireEvent.click(screen.getByRole('button', { name: /remove photo/i }));

        await waitFor(() => expect(removeDoctorProfileImage).toHaveBeenCalledTimes(1));
        expect(swal.fire).toHaveBeenCalled();
        expect(onImageChange).toHaveBeenCalledWith('');
    });

    test('keeps the photograph when the confirmation is declined', async () => {
        swal.fire.mockResolvedValue({ isConfirmed: false, isDismissed: true });
        renderUploader();

        fireEvent.click(screen.getByRole('button', { name: /remove photo/i }));

        await waitFor(() => expect(swal.fire).toHaveBeenCalled());
        expect(removeDoctorProfileImage).not.toHaveBeenCalled();
    });

    test('releases the preview url when the component unmounts', () => {
        const { unmount } = renderUploader();

        fireEvent.change(screen.getByTestId('profile-image-input'), {
            target: { files: [imageFile()] },
        });
        unmount();

        expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    });
});