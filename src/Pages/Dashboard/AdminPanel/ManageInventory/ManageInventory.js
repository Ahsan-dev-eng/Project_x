import React, { useCallback, useEffect, useState } from 'react';
import { styled } from '@mui/material/styles';
import {
    Alert,
    Box,
    Button,
    Chip,
    Container,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Paper,
    Select,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    tableCellClasses,
} from '@mui/material';
import ClearIcon from '@mui/icons-material/Clear';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import useAuth from '../../../../Hooks/useAuth';
import LoadingState from '../../../../components/healthRecords/LoadingState';
import ErrorState from '../../../../components/healthRecords/ErrorState';
import EmptyState from '../../../../components/healthRecords/EmptyState';
import {
    INVENTORY_PAGE_SIZE,
    INVENTORY_SORT_OPTIONS,
    UNKNOWN_STOCK_LABEL,
    describeInventoryError,
    formatStockQuantity,
    getInventorySnapshot,
    getMedicineInventory,
} from '../../../../services/inventoryService';

const StyledTableCell = styled(TableCell)(({ theme }) => ({
    [`&.${tableCellClasses.head}`]: {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.common.white,
        fontWeight: 'bold',
    },
    [`&.${tableCellClasses.body}`]: {
        fontSize: 14,
    },
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
    '&:nth-of-type(odd)': {
        backgroundColor: theme.palette.action.hover,
    },
    '&:last-child td, &:last-child th': {
        border: 0,
    },
}));

/**
 * Admin — Medicine Inventory Overview (read-only).
 *
 * The current backend exposes inventory fields only through the paginated
 * catalogue endpoint. It does not expose an Admin stock-adjustment endpoint or
 * an inventory-audit endpoint, so this page deliberately offers neither.
 *
 * The backend's accounting model is:
 *   - `onHand`: verified, unreserved units that are still available to order;
 *   - `reservedStock`: units committed to an order;
 *   - physical total: `onHand + reservedStock`.
 *
 * A null/unknown `onHand` is never converted to zero.
 */
const ManageInventory = () => {
    const { admin, isLoading } = useAuth();
    const [medicines, setMedicines] = useState([]);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [page, setPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [sort, setSort] = useState('');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const loadInventory = useCallback(async ({ isRefresh = false } = {}) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const result = await getMedicineInventory({
                search: searchQuery,
                sort,
                page,
                limit: INVENTORY_PAGE_SIZE,
            });
            setMedicines(result.medicines);
            setTotal(result.total);
            setTotalPages(result.pages);
            return result;
        } catch (err) {
            setError(
                describeInventoryError(
                    err,
                    'We could not load the medicine inventory. Please try again.'
                )
            );
            // A failed request never leaves stale or fabricated stock values
            // on screen.
            setMedicines([]);
            setTotal(0);
            setTotalPages(1);
            return null;
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [page, searchQuery, sort]);

    useEffect(() => {
        if (admin) {
            loadInventory();
        } else {
            setLoading(false);
        }
    }, [admin, loadInventory]);

    if (isLoading || loading) {
        return (
            <Container sx={{ my: 4, py: 2, maxWidth: 'xl' }}>
                <LoadingState label="Loading medicine inventory…" minHeight={320} />
            </Container>
        );
    }

    if (!admin) {
        return null;
    }

    return (
        <Container sx={{ my: 4, py: 2, maxWidth: 'xl' }}>
            <Paper
                sx={{
                    p: { xs: 2, sm: 3 },
                    borderRadius: 3,
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                    bgcolor: 'background.paper',
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 2,
                        mb: 3,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Inventory2Icon color="primary" />
                        <Typography variant="h5" sx={{ fontWeight: 800 }}>
                            Medicine Inventory ({total})
                        </Typography>
                    </Box>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={() => loadInventory({ isRefresh: true })}
                        disabled={refreshing}
                    >
                        {refreshing ? 'Refreshing…' : 'Refresh'}
                    </Button>
                </Box>

                <Alert severity="info" sx={{ mb: 3, borderRadius: 3 }}>
                    Read-only overview. The backend reports onHand as available
                    (unreserved) stock; the physical total is onHand + reservedStock.
                    Admin stock-adjustment and inventory-audit endpoints are not
                    currently exposed.
                </Alert>

                {error && (
                    <Box sx={{ mb: 3 }}>
                        <ErrorState message={error} onRetry={() => loadInventory()} />
                    </Box>
                )}

                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 2,
                        mb: 2,
                    }}
                >
                    <TextField
                        label="Search medicines"
                        variant="outlined"
                        size="small"
                        value={searchQuery}
                        onChange={(event) => {
                            setSearchQuery(event.target.value);
                            setPage(1);
                        }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                            endAdornment: searchQuery ? (
                                <InputAdornment position="end">
                                    <Button
                                        size="small"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setPage(1);
                                        }}
                                        aria-label="clear medicine search"
                                    >
                                        <ClearIcon fontSize="small" />
                                    </Button>
                                </InputAdornment>
                            ) : null,
                        }}
                        sx={{ flex: { xs: '1 1 auto', sm: '1 1 320px' } }}
                    />
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}>
                        <InputLabel id="inventory-sort-label">Sort by</InputLabel>
                        <Select
                            labelId="inventory-sort-label"
                            label="Sort by"
                            value={sort}
                            onChange={(event) => {
                                setSort(event.target.value);
                                setPage(1);
                            }}
                        >
                            {INVENTORY_SORT_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Box>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Showing {medicines.length} of {total} medicine
                    {total === 1 ? '' : 's'} on this page
                </Typography>

                {error ? null : medicines.length === 0 ? (
                    <EmptyState
                        icon={<Inventory2Icon />}
                        title={searchQuery.trim() ? 'No medicines match your search' : 'No medicines found'}
                        description={
                            searchQuery.trim()
                                ? 'Try a different medicine name or clear the search.'
                                : 'The catalogue does not contain any medicines yet.'
                        }
                    />
                ) : (
                    <TableContainer
                        component={Paper}
                        sx={{ borderRadius: 3, overflowX: 'auto', boxShadow: 'none' }}
                    >
                        <Table sx={{ minWidth: 900 }} aria-label="medicine inventory table">
                            <TableHead>
                                <TableRow>
                                    <StyledTableCell>Medicine</StyledTableCell>
                                    <StyledTableCell>Category</StyledTableCell>
                                    <StyledTableCell align="right">Available (onHand)</StyledTableCell>
                                    <StyledTableCell align="right">Reserved</StyledTableCell>
                                    <StyledTableCell align="right">Physical total</StyledTableCell>
                                    <StyledTableCell align="right">Stock status</StyledTableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {medicines.map((medicine) => {
                                    const inventory = getInventorySnapshot(medicine);
                                    return (
                                        <StyledTableRow key={medicine._id}>
                                            <StyledTableCell component="th" scope="row">
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {medicine.medicine_name || 'Unnamed medicine'}
                                                </Typography>
                                            </StyledTableCell>
                                            <StyledTableCell>
                                                {medicine.category || '—'}
                                            </StyledTableCell>
                                            <StyledTableCell align="right">
                                                {formatStockQuantity(inventory.available)}
                                            </StyledTableCell>
                                            <StyledTableCell align="right">
                                                {formatStockQuantity(inventory.reserved)}
                                            </StyledTableCell>
                                            <StyledTableCell align="right">
                                                {formatStockQuantity(inventory.physical)}
                                            </StyledTableCell>
                                            <StyledTableCell align="right">
                                                {inventory.hasUnknownStock ? (
                                                    <Chip
                                                        label={UNKNOWN_STOCK_LABEL}
                                                        size="small"
                                                        color="default"
                                                        variant="outlined"
                                                    />
                                                ) : inventory.available === 0 ? (
                                                    <Chip
                                                        label="0 available"
                                                        size="small"
                                                        color="warning"
                                                    />
                                                ) : (
                                                    <Chip
                                                        label="Available"
                                                        size="small"
                                                        color="success"
                                                    />
                                                )}
                                            </StyledTableCell>
                                        </StyledTableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}

                {totalPages > 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                        <Pagination
                            count={totalPages}
                            page={page}
                            onChange={(event, value) => setPage(value)}
                            color="primary"
                        />
                    </Box>
                )}
            </Paper>
        </Container>
    );
};

export default ManageInventory;
