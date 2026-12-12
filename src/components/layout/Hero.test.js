import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Hero from './Hero';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => {
    const actual = jest.requireActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

jest.mock('../../Hooks/useReducedMotion', () => ({
    __esModule: true,
    default: () => false,
}));

const renderHero = () => render(
    <MemoryRouter>
        <Hero />
    </MemoryRouter>
);

beforeEach(() => {
    mockNavigate.mockClear();
});

describe('Homepage hero', () => {
    test('does not navigate for an empty medicine search', () => {
        renderHero();
        const input = screen.getByLabelText('Search medicines');

        fireEvent.change(input, { target: { value: '   ' } });
        fireEvent.click(screen.getByRole('button', { name: 'Search' }));

        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('trims and URI-encodes the medicine query', () => {
        renderHero();

        fireEvent.change(screen.getByLabelText('Search medicines'), {
            target: { value: '  pain relief & fever  ' },
        });
        fireEvent.submit(screen.getByRole('search', { name: 'Homepage medicine search' }));

        expect(mockNavigate).toHaveBeenCalledWith('/search/pain%20relief%20%26%20fever');
    });

    test('keeps the existing medicine and doctor CTA destinations', () => {
        renderHero();

        expect(screen.getByRole('link', { name: 'Browse medicines' })).toHaveAttribute('href', '/explore');
        expect(screen.getByRole('link', { name: 'Find a doctor' })).toHaveAttribute('href', '/doctors');
    });
});
