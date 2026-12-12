/**
 * Shared F2 design tokens.
 *
 * MUI theme values remain the source of truth for component defaults. This
 * module adds semantic layout tokens that are not represented cleanly by MUI's
 * standard palette (for example the dashboard sidebar) and keeps spacing,
 * radii, and elevation on one predictable scale.
 */
export const colors = {
    brandDark: '#0F766E',
    brandDarker: '#134E4A',
    sidebar: '#123B3A',
    sidebarHover: 'rgba(45, 212, 191, 0.12)',
    sidebarActive: 'rgba(45, 212, 191, 0.18)',
    accent: '#14B8A6',
    accentSoft: '#CCFBF1',
    page: '#F5F8F8',
    surface: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textDisabled: '#94A3B8',
    border: '#E2E8F0',
    borderStrong: '#CBD5E1',
    borderMuted: '#F1F5F9',
    tableHead: '#F8FAFC',
    success: '#059669',
    successLight: '#10B981',
    successDark: '#047857',
    warning: '#D97706',
    warningLight: '#F59E0B',
    warningDark: '#B45309',
    error: '#B91C1C',
    errorLight: '#EF4444',
    errorDark: '#991B1B',
    info: '#0284C7',
    infoLight: '#38BDF8',
    infoDark: '#0369A1',
};

export const spacing = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
};

export const radii = {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
};

export const elevation = {
    header: '0 1px 3px rgba(15, 23, 42, 0.06)',
    card: '0 1px 3px rgba(15, 23, 42, 0.08)',
    drawer: '0 20px 40px rgba(15, 23, 42, 0.18)',
};

export const layout = {
    sidebarWidth: 264,
    collapsedSidebarWidth: 80,
    headerHeight: 72,
    mobileDrawerWidth: 280,
};

export const designTokens = { colors, spacing, radii, elevation, layout };

export default designTokens;
