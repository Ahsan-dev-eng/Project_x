import React, { useRef, useState } from 'react';
import { Box, Button, FormHelperText, Typography } from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import {
    ACCEPTED_DOCUMENT_TYPES,
    MAX_DOCUMENT_SIZE_BYTES,
} from '../../services/healthRecordsService';

export const formatFileSize = (bytes) => {
    if (!bytes || Number.isNaN(bytes)) return '';
    const kilobytes = bytes / 1024;
    if (kilobytes < 1024) return `${Math.max(1, Math.round(kilobytes))} KB`;
    return `${(kilobytes / 1024).toFixed(1)} MB`;
};

/**
 * File picker for medical documents.
 *
 * The file is validated in the browser (type and size) before it is handed to
 * the service layer. The file itself is never copied into browser storage —
 * it only lives in React state until it is uploaded.
 */
const DocumentUploader = ({ file, onFileChange, onError, disabled = false }) => {
    const inputRef = useRef(null);
    const [localError, setLocalError] = useState('');

    const handleChange = (event) => {
        const selected = event.target.files?.[0];
        // Allow re-selecting the same file straight after a validation error.
        event.target.value = '';

        if (!selected) return;

        if (!ACCEPTED_DOCUMENT_TYPES.includes(selected.type)) {
            const message = 'Unsupported file type. Please upload a PDF, JPG, PNG or WEBP file.';
            setLocalError(message);
            onError?.(message);
            onFileChange?.(null);
            return;
        }

        if (selected.size > MAX_DOCUMENT_SIZE_BYTES) {
            const message = 'File is larger than 10 MB. Please choose a smaller file.';
            setLocalError(message);
            onError?.(message);
            onFileChange?.(null);
            return;
        }

        setLocalError('');
        onError?.('');
        onFileChange?.(selected);
    };

    const errorMessage = localError;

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
                    borderColor: errorMessage ? 'error.main' : 'divider',
                    borderRadius: 3,
                    bgcolor: 'background.default',
                }}
            >
                <Box sx={{ color: errorMessage ? 'error.main' : 'primary.main', display: 'flex' }}>
                    <InsertDriveFileOutlinedIcon />
                </Box>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                        {file ? file.name : 'No file selected'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {file
                            ? `${formatFileSize(file.size)} · ready to upload`
                            : 'PDF, JPG, PNG or WEBP · maximum 10 MB'}
                    </Typography>
                </Box>
                <Button
                    variant="outlined"
                    component="label"
                    startIcon={<UploadFileIcon />}
                    disabled={disabled}
                    sx={{ flexShrink: 0 }}
                >
                    {file ? 'Choose another file' : 'Choose file'}
                    <input
                        ref={inputRef}
                        type="file"
                        hidden
                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                        onChange={handleChange}
                    />
                </Button>
            </Box>
            {errorMessage && (
                <FormHelperText error sx={{ mx: 0.5, mt: 0.75 }}>
                    {errorMessage}
                </FormHelperText>
            )}
        </Box>
    );
};

export default DocumentUploader;
