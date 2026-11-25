import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import endpoints from '../services/endpoints';
import useAuth from '../Hooks/useAuth';

const CartContext = createContext(null);

/**
 * Single source of truth for cart state.
 * Replaces the previous `window.dispatchEvent('cartUpdated')` event bus, which was
 * global, untyped and impossible to reason about across components.
 */
export const CartProvider = ({ children }) => {
    const { user, token } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const refreshCart = useCallback(async () => {
        if (!user?.email || !token) {
            setItems([]);
            return [];
        }
        setLoading(true);
        try {
            const response = await api.get(endpoints.cart);
            const cartItems = Array.isArray(response.data) ? response.data : [];
            setItems(cartItems);
            setError('');
            return cartItems;
        } catch (err) {
            console.error('Error fetching cart:', err);
            setError(err.response?.data?.error || err.message || 'Failed to load cart');
            setItems([]);
            return [];
        } finally {
            setLoading(false);
        }
    }, [user?.email, token]);

    useEffect(() => {
        refreshCart();
    }, [refreshCart]);

    const addItem = useCallback(async (item) => {
        const response = await api.post(endpoints.cart, { ...item, quantity: 1 });
        await refreshCart();
        return response.data;
    }, [refreshCart]);

    const updateItems = useCallback(async (nextItems) => {
        const validItems = nextItems.filter(
            (item) => item.productId && item.medicineName && item.price > 0 && item.quantity >= 1
        );
        await api.put(endpoints.cart, {
            items: validItems.map((item) => ({
                productId: item.productId,
                medicineName: item.medicineName,
                price: item.price,
                image_url: item.image_url,
                quantity: item.quantity,
            })),
        });
        setItems(validItems);
        return validItems;
    }, []);

    const clearCart = useCallback(async () => {
        await api.delete(endpoints.cart);
        setItems([]);
    }, []);

    const count = useMemo(
        () => items.reduce((sum, item) => sum + (item.quantity || 0), 0),
        [items]
    );

    const value = useMemo(
        () => ({ items, count, loading, error, refreshCart, addItem, updateItems, clearCart }),
        [items, count, loading, error, refreshCart, addItem, updateItems, clearCart]
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
};

export default CartProvider;
