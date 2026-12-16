/**
 * ============================================================================
 * Doctor Dashboard - profile photograph
 * ============================================================================
 * The picker, the preview and the upload of the doctor's profile photograph.
 *
 * The photograph lives in its OWN public bucket, which is completely separate
 * from the private health-records bucket. The bytes travel to the backend
 * through the authenticated API (`POST /doctor/profile/image`), so the browser
 * never talks to the storage provider directly and no storage credential ever
 * reaches the client. The backend answers with the PUBLIC absolute URL, and
 * that URL is what the public doctor pages display.
 *
 * The temporary preview URL is revoked when the file is replaced, when the
 * upload finishes and when the component unmounts, so the selected bytes
 * never stay reachable.
 * ============================================================================
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Box,
    Button,
    FormHelperText,
    LinearProgress,
    Stack,
    Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import swal from '../../../services/notification';
import {
    describeDoctorDashboardError,
    PROFILE_IMAGE_ACCEPTED_TYPES,
    PROFILE_IMAGE_MAX_SIZE_BYTES,
    removeDoctorProfileImage,
    uploadDoctorProfileImage,
} from '../../../services/doctorDashboardService';

/** The placeholder shown when the doctor has no photograph. */
export const PROFILE_IMAGE_PLACEHOLDER = 'https://via.placeholder.com/180?text=No+Image';

/**
 * Formats a byte count for display, e.g. `2.4 MB`.
 */
export const formatProfileImageSize = (bytes) => {
    if (!bytes || Number.isNaN(bytes)) return '';
    const kilobytes = bytes / 1024;
    if (kilobytes < 1024) return `${Math.max(1, Math.round(kilobytes))} KB`;
    return `${(kilobytes / 1024).toFixed(1)} MB`;
};

const ProfileImageUploader = ({ image = '', onImageChange, disabled = false }) => {
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [progress, setProgress] = useState(0);
    /**
     * The URL the browser should show while the refreshed profile has not
     * arrived yet. `null` means "use the `image` prop".
     */
    const [overrideUrl, setOverrideUrl] = useState(null);
    /** A photograph that could not be loaded falls back to the placeholder. */
    const [brokenImage, setBrokenImage] = useState(false);

    /** The object URL of the current preview, so it can be revoked. */
    const previewUrlRef = useRef('');
    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            if (previewUrlRef.current) {
                window.URL.revokeObjectURL(previewUrlRef.current);
                previewUrlRef.current = '';
            }
        };
    }, []);

    /**
     * Once the refreshed profile arrives, the stored photograph is
     * authoritative again and the local copy is dropped.
     */
    useEffect(() => {
        setOverrideUrl(null);
        setBrokenImage(false);
    }, [image]);

    /** Releases the temporary preview URL and forgets the selected file. */
    const clearSelection = useCallback(() => {
        if (previewUrlRef.current) {
            window.URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = '';
        }
        setPreviewUrl('');
        setFile(null);
        setProgress(0);
    }, []);

    const handleChange = (event) => {
        const selected = event.target.files?.[0];
        // Allow re-selecting the same file straight after a validation error.
        event.target.value = '';

        if (!selected) return;

        if (!PROFILE_IMAGE_ACCEPTED_TYPES.includes(selected.type)) {
            setError('Unsupported file type. Please upload a JPEG, PNG or WebP image.');
            clearSelection();
            return;
        }

        if (selected.size > PROFILE_IMAGE_MAX_SIZE_BYTES) {
            setError('File is larger than 10 MB. Please choose a smaller file.');
            clearSelection();
            return;
        }

        setError('');
        if (previewUrlRef.current) {
            window.URL.revokeObjectURL(previewUrlRef.current);
        }
        previewUrlRef.current = window.URL.createObjectURL(selected);
        setPreviewUrl(previewUrlRef.current);
        setFile(selected);
        setProgress(0);
    };

    const handleUpload = async () => {
        if (!file || uploading) return;

        setUploading(true);
        setError('');
        setProgress(0);
        try {
            const result = await uploadDoctorProfileImage(file, (percent) => {
                if (mountedRef.current) setProgress(percent);
            });
            if (!mountedRef.current) return;
            // The stored photograph replaces the local preview immediately.
            setOverrideUrl(result?.image || '');
            clearSelection();
            await onImageChange?.(result?.image || '');
        } catch (err) {
            if (!mountedRef.current) return;
            setError(
                describeDoctorDashboardError(
                    err,
                    'We could not upload your photograph. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setUploading(false);
        }
    };

    const handleRemove = async () => {
        if (removing) return;

        const result = await swal.fire({
            icon: 'question',
            title: 'Remove your photograph?',
            text: 'Your profile will show the default placeholder until you upload a new photograph.',
            showCancelButton: true,
            confirmButtonText: 'Remove photograph',
            cancelButtonText: 'Keep photograph',
        });
        if (!result?.isConfirmed) return;

        setRemoving(true);
        setError('');
        try {
            const response = await removeDoctorProfileImage();
            if (!mountedRef.current) return;
            setOverrideUrl('');
            clearSelection();
            await onImageChange?.(response?.image || '');
        } catch (err) {
            if (!mountedRef.current) return;
            setError(
                describeDoctorDashboardError(
                    err,
                    'We could not remove your photograph. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setRemoving(false);
        }
    };

    const busy = uploading || removing;
    /**
     * The LOCAL PREVIEW wins over the stored photograph, so the doctor sees
     * the new photograph before it is uploaded. The override is the URL the
     * backend confirmed, and it wins until the refreshed profile arrives.
     */
    const displayedImage = brokenImage
        ? ''
        : previewUrl || (overrideUrl !== null ? overrideUrl : image);
    const hasStoredImage = Boolean(overrideUrl !== null ? overrideUrl : image);

    return (
        <Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems="flex-start">
                <Box
                    sx={{
                        width: 128,
                        height: 128,
                        borderRadius: 3,
                        overflow: 'hidden',
                        flexShrink: 0,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'grey.50',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {displayedImage ? (
                        <Box
                            component="img"
                            src={displayedImage}
                            alt="Profile photograph preview"
                            onError={() => setBrokenImage(true)}
                            sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                    ) : (
                        <PhotoCameraIcon sx={{ color: 'text.disabled', fontSize: 40 }} />
                    )}
                </Box>

                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        Profile photograph
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        JPEG, PNG or WebP · up to 10 MB. The photograph is shown on your public
                        MediMart doctor profile.
                    </Typography>

                    {file && (
                        <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', mt: 1 }}
                        >
                            {file.name} · {formatProfileImageSize(file.size)} · ready to upload
                        </Typography>
                    )}

                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5 }}>
                        <Button
                            variant="outlined"
                            component="label"
                            startIcon={<UploadFileIcon />}
                            disabled={disabled || busy}
                        >
                            {file ? 'Choose another photo' : 'Choose photo'}
                            <input
                                type="file"
                                hidden
                                data-testid="profile-image-input"
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                onChange={handleChange}
                            />
                        </Button>

                        <Button
                            variant="contained"
                            onClick={handleUpload}
                            disabled={disabled || busy || !file}
                        >
                            {uploading ? 'Uploading…' : 'Upload photo'}
                        </Button>

                        {hasStoredImage && (
                            <Button
                                variant="outlined"
                                color="error"
                                startIcon={<DeleteOutlineIcon />}
                                onClick={handleRemove}
                                disabled={disabled || busy}
                            >
                                {removing ? 'Removing…' : 'Remove photo'}
                            </Button>
                        )}
                    </Stack>

                    {uploading && (
                        <Box sx={{ mt: 2 }}>
                            <LinearProgress
                                variant={progress ? 'determinate' : 'indeterminate'}
                                value={progress}
                                aria-label="Photograph upload progress"
                            />
                            <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ display: 'block', mt: 0.5 }}
                            >
                                {progress
                                    ? `${progress}% uploaded`
                                    : 'Uploading your photograph…'}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Stack>

            {error && (
                <FormHelperText error sx={{ mx: 0.5, mt: 0.75 }}>
                    {error}
                </FormHelperText>
            )}
        </Box>
    );
};

export default ProfileImageUploader;