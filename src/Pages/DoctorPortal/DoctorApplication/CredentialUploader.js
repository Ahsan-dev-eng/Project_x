import React, { useRef, useState } from 'react';
import {
    Box,
    Button,
    Chip,
    FormHelperText,
    IconButton,
    List,
    ListItem,
    ListItemText,
    Stack,
    Typography,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
    DOCTOR_CREDENTIAL_ACCEPTED_TYPES,
    DOCTOR_CREDENTIAL_MAX_FILES,
    DOCTOR_CREDENTIAL_MAX_SIZE_BYTES,
} from '../../../validation/schemas';

/**
 * Formats a byte count for display, e.g. `2.4 MB`.
 */
export const formatCredentialSize = (bytes) => {
    if (!bytes || Number.isNaN(bytes)) return '';
    const kilobytes = bytes / 1024;
    if (kilobytes < 1024) return `${Math.max(1, Math.round(kilobytes))} KB`;
    return `${(kilobytes / 1024).toFixed(1)} MB`;
};

/**
 * Builds the identity of a file so the same document cannot be attached twice.
 */
const fileIdentity = (file) => `${file.name}:${file.size}:${file.lastModified}`;

/**
 * Multi-file picker for the credential documents of a doctor application.
 *
 * The existing `DocumentUploader` handles a SINGLE health-record document, so
 * it cannot be reused here without changing its behaviour for Module 2. This
 * component is dedicated to the doctor application and supports multiple
 * files, individual removal and the backend's file limits.
 *
 * The files are only held in React state — they are never uploaded from the
 * browser. The bytes travel to the backend through the existing
 * `submitDoctorApplication` service, which sends them as multipart form data.
 */
const CredentialUploader = ({ files = [], onChange, error, disabled = false }) => {
    const inputRef = useRef(null);
    const [localError, setLocalError] = useState('');

    const handleChange = (event) => {
        const selected = Array.from(event.target.files || []);
        // Allow re-selecting the same file straight after a validation error.
        event.target.value = '';

        if (!selected.length) return;

        const problems = [];
        const accepted = [];
        const existing = new Set(files.map(fileIdentity));

        selected.forEach((file) => {
            if (!DOCTOR_CREDENTIAL_ACCEPTED_TYPES.includes(file.type)) {
                problems.push(`${file.name} is not a PDF, JPEG, PNG or WebP file`);
                return;
            }
            if (file.size > DOCTOR_CREDENTIAL_MAX_SIZE_BYTES) {
                problems.push(`${file.name} is larger than 10 MB`);
                return;
            }
            if (existing.has(fileIdentity(file))) {
                problems.push(`${file.name} has already been attached`);
                return;
            }
            existing.add(fileIdentity(file));
            accepted.push(file);
        });

        const remainingSlots = DOCTOR_CREDENTIAL_MAX_FILES - files.length;
        if (accepted.length > remainingSlots) {
            problems.push(
                `You can attach at most ${DOCTOR_CREDENTIAL_MAX_FILES} credential documents`
            );
        }

        if (accepted.length) {
            onChange?.([...files, ...accepted.slice(0, Math.max(remainingSlots, 0))]);
        }

        setLocalError(problems.join('. '));
    };

    const handleRemove = (file) => {
        onChange?.(files.filter((item) => fileIdentity(item) !== fileIdentity(file)));
        setLocalError('');
    };

    const message = localError || error || '';
    const isFull = files.length >= DOCTOR_CREDENTIAL_MAX_FILES;

    return (
        <Box>
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 2,
                    p: 2,
                    border: '1px dashed',
                    borderColor: message ? 'error.main' : 'divider',
                    borderRadius: 3,
                    bgcolor: 'background.default',
                }}
            >
                <Box sx={{ color: message ? 'error.main' : 'primary.main', display: 'flex' }}>
                    <InsertDriveFileOutlinedIcon />
                </Box>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        Supporting documents
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        PDF, JPEG, PNG or WebP · up to 10 MB each · maximum {DOCTOR_CREDENTIAL_MAX_FILES} files
                    </Typography>
                </Box>
                <Button
                    variant="outlined"
                    component="label"
                    startIcon={<UploadFileIcon />}
                    disabled={disabled || isFull}
                    sx={{ flexShrink: 0 }}
                >
                    {files.length ? 'Add documents' : 'Choose files'}
                    <input
                        ref={inputRef}
                        type="file"
                        hidden
                        multiple
                        data-testid="credential-file-input"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                        onChange={handleChange}
                    />
                </Button>
            </Box>

            {files.length > 0 && (
                <List dense sx={{ mt: 1.5 }}>
                    {files.map((file) => (
                        <ListItem
                            key={fileIdentity(file)}
                            disableGutters
                            secondaryAction={
                                <IconButton
                                    edge="end"
                                    aria-label={`Remove ${file.name}`}
                                    onClick={() => handleRemove(file)}
                                    disabled={disabled}
                                >
                                    <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                            }
                        >
                            <ListItemText
                                slotProps={{
                                    // The secondary slot renders as a `<p>` by
                                    // default, which cannot contain the `<div>`
                                    // that the Stack renders.
                                    secondary: { component: 'div' },
                                }}
                                primary={
                                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                        {file.name}
                                    </Typography>
                                }
                                secondary={
                                    <Stack direction="row" spacing={1} alignItems="center">
                                        <Typography variant="caption" color="text.secondary">
                                            {formatCredentialSize(file.size)}
                                        </Typography>
                                        <Chip
                                            label={file.type || 'unknown'}
                                            size="small"
                                            variant="outlined"
                                            sx={{ height: 20, fontSize: '0.65rem' }}
                                        />
                                    </Stack>
                                }
                            />
                        </ListItem>
                    ))}
                </List>
            )}

            {message && (
                <FormHelperText error sx={{ mx: 0.5, mt: 0.75 }}>
                    {message}
                </FormHelperText>
            )}
        </Box>
    );
};

export default CredentialUploader;
