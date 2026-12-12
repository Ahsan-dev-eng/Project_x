import theme from './index';
import { colors, elevation, layout, radii, spacing } from './tokens';

describe('MediMart shared design theme', () => {
    test('exposes the healthcare marketplace palette from the shared tokens', () => {
        expect(theme.palette.primary.main).toBe(colors.brandDark);
        expect(theme.palette.primary.dark).toBe(colors.brandDarker);
        expect(theme.palette.secondary.main).toBe(colors.accent);
        expect(theme.palette.background.default).toBe(colors.page);
        expect(theme.palette.background.paper).toBe(colors.surface);
        expect(theme.palette.text.primary).toBe(colors.textPrimary);
        expect(theme.palette.text.secondary).toBe(colors.textSecondary);
        expect(theme.palette.text.disabled).toBe(colors.textDisabled);
        expect(theme.palette.divider).toBe(colors.border);
    });

    test('keeps semantic status colours available for feedback states', () => {
        ['success', 'warning', 'error', 'info'].forEach((status) => {
            expect(theme.palette[status].main).toMatch(/^#[0-9A-F]{6}$/i);
            expect(theme.palette[status].contrastText).toBeTruthy();
        });
    });

    test('exposes shared spacing, radius, elevation, and layout scales', () => {
        expect(theme.spacingTokens).toStrictEqual(spacing);
        expect(theme.radii).toStrictEqual(radii);
        expect(theme.elevation).toStrictEqual(elevation);
        expect(theme.layout).toStrictEqual(layout);
        expect(theme.shape.borderRadius).toBe(radii.md);
        expect(theme.typography.h1.fontSize).toBe('2.5rem');
        expect(theme.typography.body1.fontSize).toBe('1rem');
    });
});
