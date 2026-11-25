/**
 * MUI v7 component style overrides. These replace the ad-hoc `sx` styling that
 * was previously scattered across every page, giving the app one coherent look.
 */
const components = {
    MuiCssBaseline: {
        styleOverrides: {
            body: {
                WebkitFontSmoothing: 'antialiased',
                MozOsxFontSmoothing: 'grayscale',
            },
            '*:focus-visible': {
                outline: '2px solid #0F766E',
                outlineOffset: '2px',
            },
        },
    },
    MuiButton: {
        defaultProps: {
            disableElevation: true,
        },
        styleOverrides: {
            root: {
                borderRadius: 12,
                minHeight: 44,
                paddingInline: 20,
                transition: 'all 0.2s ease',
            },
            containedPrimary: {
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)',
                '&:hover': {
                    boxShadow: '0 6px 16px -4px rgba(15, 118, 110, 0.45)',
                    transform: 'translateY(-1px)',
                },
            },
            outlined: {
                borderWidth: 1.5,
                '&:hover': {
                    borderWidth: 1.5,
                },
            },
            sizeLarge: {
                minHeight: 52,
                paddingInline: 28,
                fontSize: '1rem',
            },
        },
    },
    MuiCard: {
        defaultProps: {
            elevation: 0,
        },
        styleOverrides: {
            root: {
                borderRadius: 16,
                border: '1px solid #E2E8F0',
                backgroundImage: 'none',
                transition: 'box-shadow 0.25s ease, transform 0.25s ease, border-color 0.25s ease',
            },
        },
    },
    MuiPaper: {
        defaultProps: {
            elevation: 0,
        },
        styleOverrides: {
            root: {
                backgroundImage: 'none',
            },
        },
    },
    MuiOutlinedInput: {
        styleOverrides: {
            root: {
                borderRadius: 10,
                backgroundColor: '#FFFFFF',
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderWidth: 2,
                },
                '& fieldset': {
                    borderColor: '#CBD5E1',
                },
                '&:hover fieldset': {
                    borderColor: '#94A3B8',
                },
            },
        },
    },
    MuiInputLabel: {
        styleOverrides: {
            root: {
                fontWeight: 500,
            },
        },
    },
    MuiAppBar: {
        defaultProps: {
            elevation: 0,
            color: 'default',
        },
        styleOverrides: {
            root: {
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                borderBottom: '1px solid #E2E8F0',
            },
        },
    },
    MuiDrawer: {
        styleOverrides: {
            paper: {
                borderRight: '1px solid #E2E8F0',
                backgroundImage: 'none',
            },
        },
    },
    MuiTableCell: {
        styleOverrides: {
            root: {
                borderBottom: '1px solid #F1F5F9',
                padding: '12px 16px',
            },
            head: {
                fontWeight: 700,
                color: '#334155',
                backgroundColor: '#F8FAFC',
            },
        },
    },
    MuiTableRow: {
        styleOverrides: {
            root: {
                '&:last-child td': {
                    borderBottom: 0,
                },
            },
        },
    },
    MuiAlert: {
        styleOverrides: {
            root: {
                borderRadius: 12,
                alignItems: 'center',
            },
        },
    },
    MuiDialog: {
        styleOverrides: {
            paper: {
                borderRadius: 16,
                boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.18)',
            },
        },
    },
    MuiChip: {
        styleOverrides: {
            root: {
                fontWeight: 600,
                borderRadius: 8,
            },
        },
    },
    MuiPagination: {
        styleOverrides: {
            root: {
                '& .MuiPaginationItem-root': {
                    borderRadius: 10,
                    fontWeight: 600,
                    minWidth: 40,
                    height: 40,
                },
            },
        },
    },
    MuiRating: {
        styleOverrides: {
            root: {
                '& .MuiRating-iconEmpty': {
                    color: '#CBD5E1',
                },
            },
        },
    },
    MuiTooltip: {
        styleOverrides: {
            tooltip: {
                backgroundColor: '#0F172A',
                borderRadius: 8,
                fontSize: '0.75rem',
                padding: '6px 10px',
            },
        },
    },
    MuiLinearProgress: {
        styleOverrides: {
            root: {
                borderRadius: 999,
                backgroundColor: '#E2E8F0',
            },
            bar: {
                borderRadius: 999,
            },
        },
    },
    MuiBadge: {
        styleOverrides: {
            badge: {
                fontWeight: 700,
                fontSize: '0.7rem',
                height: 20,
                minWidth: 20,
            },
        },
    },
    MuiSkeleton: {
        defaultProps: {
            animation: 'wave',
        },
        styleOverrides: {
            root: {
                borderRadius: 8,
            },
        },
    },
    MuiStepLabel: {
        styleOverrides: {
            label: {
                fontWeight: 600,
            },
        },
    },
    MuiStepIcon: {
        styleOverrides: {
            root: {
                color: '#CBD5E1',
                '&.Mui-active': { color: '#0F766E' },
                '&.Mui-completed': { color: '#14B8A6' },
            },
        },
    },
};

export default components;

