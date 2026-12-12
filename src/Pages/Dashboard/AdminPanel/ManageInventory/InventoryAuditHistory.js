import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Pagination,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
    INVENTORY_AUDIT_PAGE_SIZE,
    describeInventoryError,
    formatStockQuantity,
    getInventoryAuditHistory,
} from '../../../../services/inventoryService';

const formatTimestamp = (value) => {
    if (!value) return 'Not recorded';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString();
};

const operationLabel = (action) => {
    const labels = {
        set: 'Set available stock',
        adjust: 'Adjust available stock',
        reserve: 'Reserve for order',
        release: 'Release for order',
        consume: 'Dispatch from order',
    };
    return labels[action] || action || 'Unknown operation';
};

/**
 * Paginated Admin inventory audit history.
 *
 * The backend returns newest-first records and supports an optional medicine
 * id filter. No unsupported operation filter is sent to the server.
 */
const InventoryAuditHistory = ({ refreshToken = 0 }) => {
    const [logs, setLogs] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [medicineIdInput, setMedicineIdInput] = useState('');
    const [medicineId, setMedicineId] = useState('');

    const loadHistory = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await getInventoryAuditHistory({
                medicineId,
                page,
                limit: INVENTORY_AUDIT_PAGE_SIZE,
            });
            setLogs(result.auditLogs);
            setTotal(result.total);
            setTotalPages(result.pages);
        } catch (requestError) {
            setLogs([]);
            setTotal(0);
            setTotalPages(1);
            setError(describeInventoryError(
                requestError,
                'We could not load the inventory audit history. Please try again.'
            ));
        } finally {
            setLoading(false);
        }
    }, [medicineId, page]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory, refreshToken]);

    const applyMedicineFilter = () => {
        const value = medicineIdInput.trim();
        if (value && !/^[a-fA-F0-9]{24}$/.test(value)) {
            setError('Enter a valid 24-character medicine ID, or clear the filter.');
            return;
        }
        setError('');
        setPage(1);
        setMedicineId(value);
    };

    const clearMedicineFilter = () => {
        setMedicineIdInput('');
        setMedicineId('');
        setPage(1);
    };

    return (
        <Box component="section" aria-labelledby="inventory-audit-title">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
                    <HistoryIcon color="primary" />
                    <Typography id="inventory-audit-title" variant="h6" sx={{ fontWeight: 700 }}>
                        Inventory audit history ({total})
                    </Typography>
                </Box>
                <TextField
                    size="small"
                    label="Filter by medicine ID"
                    value={medicineIdInput}
                    onChange={(event) => setMedicineIdInput(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') applyMedicineFilter();
                    }}
                    placeholder="Optional medicine ID"
                    sx={{ minWidth: { sm: 300 } }}
                />
                <Button variant="outlined" onClick={applyMedicineFilter}>Apply filter</Button>
                {medicineId && <Button color="inherit" onClick={clearMedicineFilter}>Clear</Button>}
                <Button
                    variant="outlined"
                    startIcon={<RefreshIcon />}
                    onClick={loadHistory}
                    disabled={loading}
                    aria-label="Refresh inventory audit history"
                >
                    Refresh
                </Button>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {loading ? (
                <Box role="status" sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                    <CircularProgress size={36} />
                </Box>
            ) : (
                <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
                    <Table sx={{ minWidth: 1050 }} aria-label="inventory audit history table">
                        <TableHead>
                            <TableRow>
                                <TableCell>Medicine</TableCell>
                                <TableCell>Operation</TableCell>
                                <TableCell>Available stock</TableCell>
                                <TableCell>Reserved stock</TableCell>
                                <TableCell>Delta</TableCell>
                                <TableCell>Admin actor</TableCell>
                                <TableCell>Reason</TableCell>
                                <TableCell>Time</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {logs.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center">
                                        <Typography color="text.secondary" sx={{ py: 3 }}>
                                            No inventory audit records found.
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : logs.map((log) => (
                                <TableRow key={log._id}>
                                    <TableCell sx={{ fontFamily: 'monospace' }}>{log.medicineId}</TableCell>
                                    <TableCell><Chip size="small" label={operationLabel(log.action)} variant="outlined" /></TableCell>
                                    <TableCell>
                                        {formatStockQuantity(log.previousOnHand)} → {formatStockQuantity(log.newOnHand)}
                                    </TableCell>
                                    <TableCell>
                                        {formatStockQuantity(log.previousReserved)} → {formatStockQuantity(log.newReserved)}
                                    </TableCell>
                                    <TableCell>
                                        {log.quantityDelta == null ? '—' : (log.quantityDelta > 0 ? `+${log.quantityDelta}` : log.quantityDelta)}
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2">{log.actorRole || 'Unknown role'}</Typography>
                                        <Typography variant="caption" color="text.secondary">{log.actorId || 'Unknown actor'}</Typography>
                                    </TableCell>
                                    <TableCell>{log.reason || '—'}</TableCell>
                                    <TableCell>{formatTimestamp(log.occurredAt)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                    <Pagination
                        count={totalPages}
                        page={page}
                        onChange={(event, value) => setPage(value)}
                        color="primary"
                    />
                </Box>
            )}
        </Box>
    );
};

export default InventoryAuditHistory;
