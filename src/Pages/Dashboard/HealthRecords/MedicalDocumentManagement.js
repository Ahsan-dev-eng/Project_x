import React, { useCallback, useEffect, useState } from 'react';
import {
    Box,
    Button,
    Chip,
    GridLegacy as Grid,
    IconButton,
    LinearProgress,
    MenuItem,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import DescriptionIcon from '@mui/icons-material/Description';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import DocumentUploader, { formatFileSize } from '../../../components/healthRecords/DocumentUploader';
import { documentUploadSchema, DOCUMENT_CATEGORY_OPTIONS } from '../../../validation/schemas';
import {
    fetchMedicalDocuments,
    uploadMedicalDocument,
    deleteMedicalDocument,
    downloadMedicalDocument,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const EMPTY_METADATA = {
    title: '',
    category: DOCUMENT_CATEGORY_OPTIONS[0],
};

/**
 * One stored document. `pending` marks a file that was selected in sample
 * mode and was never sent to a server.
 */
const DocumentCard = ({ documentItem, pending = false, downloadDisabled, onDownload, onDelete }) => (
    <Box
        sx={{
            height: '100%',
            p: 2.5,
            borderRadius: 3,
            border: '1px solid',
            borderColor: pending ? 'warning.main' : 'divider',
            bgcolor: 'background.paper',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
        }}
    >
        <Box
            sx={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 1.5,
            }}
        >
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    {documentItem.title}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    {documentItem.category} · {formatFileSize(documentItem.size)}
                </Typography>
            </Box>
            {pending ? (
                <Chip size="small" color="warning" label="Not uploaded" />
            ) : (
                <Chip size="small" variant="outlined" label={documentItem.category} />
            )}
        </Box>

        {pending ? (
            <Typography variant="caption" color="text.secondary">
                Sample mode — this file was not sent to a server and exists only in this browser
                session.
            </Typography>
        ) : (
            <Typography variant="caption" color="text.secondary">
                Uploaded{' '}
                {documentItem.uploadedAt
                    ? dayjs(documentItem.uploadedAt).format('D MMM YYYY')
                    : 'on an unknown date'}
            </Typography>
        )}

        {!pending && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mt: 'auto' }}>
                <Tooltip
                    title={downloadDisabled ? 'Downloads are unavailable in sample mode' : 'Download document'}
                >
                    <span>
                        <IconButton
                            size="small"
                            aria-label={`Download ${documentItem.title}`}
                            disabled={downloadDisabled}
                            onClick={() => onDownload?.(documentItem)}
                        >
                            <DownloadIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Delete document">
                    <IconButton
                        size="small"
                        color="error"
                        aria-label={`Delete ${documentItem.title}`}
                        onClick={() => onDelete?.(documentItem)}
                    >
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>
        )}
    </Box>
);

/**
 * Medical Document Management — upload reports and download the documents you
 * have stored. Documents are fetched through the authenticated API so that no
 * public storage URL is ever exposed.
 */
const MedicalDocumentManagement = () => {
    const [documents, setDocuments] = useState([]);
    const [pendingUploads, setPendingUploads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [uploadError, setUploadError] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploading, setUploading] = useState(false);
    const [isFixture, setIsFixture] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(documentUploadSchema),
        mode: 'onBlur',
        defaultValues: EMPTY_METADATA,
    });

    const loadDocuments = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchMedicalDocuments();
            setDocuments(Array.isArray(result.data) ? result.data : []);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your medical documents.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDocuments();
    }, [loadDocuments]);

    const handleFileChange = (file) => {
        setSelectedFile(file);
        setUploadError('');
        if (file) {
            // Title defaults to the file name so it can be edited before upload.
            reset((values) => ({
                ...values,
                title: values.title || file.name.replace(/\.[^.]+$/, ''),
            }));
        }
    };

    const onSubmit = async (values) => {
        if (!selectedFile) {
            setUploadError('Please choose a file to upload.');
            return;
        }

        setUploading(true);
        setUploadProgress(0);
        setUploadError('');

        try {
            const result = await uploadMedicalDocument(selectedFile, values, setUploadProgress);
            setIsFixture(result.fixture);

            if (result.data?.persisted === false) {
                setPendingUploads((current) => [result.data, ...current]);
                swal.fire({
                    title: 'Sample mode — file not uploaded',
                    text: 'No file was sent to a server. This entry only exists in your current browser session.',
                    icon: 'warning',
                    toast: true,
                    timer: 4200,
                });
            } else {
                swal.fire({
                    title: 'Document uploaded',
                    text: 'The document was uploaded and is now stored with your health record.',
                    icon: 'success',
                    toast: true,
                    timer: 3200,
                });
                await loadDocuments();
            }

            setSelectedFile(null);
            reset(EMPTY_METADATA);
        } catch (err) {
            setUploadError(
                describeHealthRecordError(err, 'We could not upload this document. Please try again.')
            );
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    };

    const handleDelete = async (documentItem) => {
        const confirmed = await swal.fire({
            title: 'Delete this document?',
            text: `"${documentItem.title}" will be permanently removed from your health record.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Delete document',
            cancelButtonText: 'Keep document',
            confirmButtonColor: '#B91C1C',
        });

        if (!confirmed?.isConfirmed) return;

        try {
            const result = await deleteMedicalDocument(documentItem._id);
            setIsFixture(result.fixture);
            swal.fire({
                title: 'Document deleted',
                text: result.fixture
                    ? 'The sample document was removed from this session only.'
                    : 'The document was removed from your health record.',
                icon: 'success',
                toast: true,
                timer: 2800,
            });
            await loadDocuments();
        } catch (err) {
            swal.fire({
                title: 'Could not delete document',
                text: describeHealthRecordError(err, 'Please try again.'),
                icon: 'error',
            });
        }
    };

    const handleDownload = async (documentItem) => {
        try {
            await downloadMedicalDocument(documentItem._id, documentItem.fileName);
        } catch (err) {
            swal.fire({
                title: 'Could not download document',
                text: err?.message || describeHealthRecordError(err, 'Please try again later.'),
                icon: 'error',
            });
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Medical Documents"
                description="Upload lab reports, imaging and discharge summaries. Documents are stored securely and only shared with doctors you authorise."
                icon={<DescriptionIcon color="primary" />}
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your medical documents…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadDocuments} />}

            {!loading && !error && (
                <>
                    <RecordsPanel
                        title="Upload a document"
                        subtitle="PDF, JPG, PNG or WEBP · maximum 10 MB"
                        icon={<UploadFileIcon />}
                        sx={{ mb: 3 }}
                    >
                        <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        label="Document title"
                                        size="small"
                                        {...register('title')}
                                        error={!!errors.title}
                                        helperText={errors.title?.message}
                                        required
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Controller
                                        name="category"
                                        control={control}
                                        render={({ field }) => (
                                            <TextField
                                                fullWidth
                                                select
                                                label="Document type"
                                                size="small"
                                                {...field}
                                                error={!!errors.category}
                                                helperText={errors.category?.message}
                                            >
                                                {DOCUMENT_CATEGORY_OPTIONS.map((option) => (
                                                    <MenuItem key={option} value={option}>
                                                        {option}
                                                    </MenuItem>
                                                ))}
                                            </TextField>
                                        )}
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <DocumentUploader
                                        file={selectedFile}
                                        onFileChange={handleFileChange}
                                        onError={setUploadError}
                                        disabled={uploading}
                                    />
                                </Grid>
                                {uploadError && (
                                    <Grid item xs={12}>
                                        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
                                            {uploadError}
                                        </Typography>
                                    </Grid>
                                )}
                                {uploading && (
                                    <Grid item xs={12}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                            <LinearProgress
                                                variant="determinate"
                                                value={uploadProgress}
                                                sx={{ flexGrow: 1, height: 8, borderRadius: 999 }}
                                            />
                                            <Typography variant="caption" color="text.secondary">
                                                {uploadProgress}%
                                            </Typography>
                                        </Box>
                                    </Grid>
                                )}
                                <Grid item xs={12}>
                                    <Button
                                        type="submit"
                                        variant="contained"
                                        startIcon={<UploadFileIcon />}
                                        disabled={uploading || isSubmitting || !selectedFile}
                                    >
                                        {uploading ? 'Uploading…' : 'Upload document'}
                                    </Button>
                                </Grid>
                            </Grid>
                        </Box>
                    </RecordsPanel>

                    {documents.length === 0 && pendingUploads.length === 0 ? (
                        <EmptyState
                            icon={<DescriptionIcon />}
                            title="No medical documents yet"
                            description="Upload your lab reports, imaging and discharge summaries so they are always available to you and your care team."
                            compact
                        />
                    ) : (
                        <RecordsPanel
                            title="Your documents"
                            subtitle="Documents are only visible to you and the doctors you authorise."
                            icon={<DescriptionIcon />}
                            count={documents.length}
                            countLabel="documents"
                        >
                            <Grid container spacing={2}>
                                {pendingUploads.map((documentItem) => (
                                    <Grid item xs={12} md={6} key={documentItem._id}>
                                        <DocumentCard documentItem={documentItem} pending />
                                    </Grid>
                                ))}
                                {documents.map((documentItem) => (
                                    <Grid item xs={12} md={6} key={documentItem._id}>
                                        <DocumentCard
                                            documentItem={documentItem}
                                            downloadDisabled={isFixture}
                                            onDownload={handleDownload}
                                            onDelete={handleDelete}
                                        />
                                    </Grid>
                                ))}
                            </Grid>
                        </RecordsPanel>
                    )}
                </>
            )}
        </Box>
    );
};

export default MedicalDocumentManagement;


