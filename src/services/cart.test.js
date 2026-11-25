import { changeCartQuantity } from './cart';

describe('changeCartQuantity', () => {
    const cart = [
        { productId: 'one', quantity: 2 },
        { productId: 'two', quantity: 1 },
    ];

    test('updates the requested item without mutating the original cart', () => {
        const updated = changeCartQuantity(cart, 0, 1);

        expect(updated).not.toBe(cart);
        expect(updated[0]).not.toBe(cart[0]);
        expect(updated[0].quantity).toBe(3);
        expect(updated[1]).toBe(cart[1]);
        expect(cart[0].quantity).toBe(2);
    });

    test('does not allow a quantity below one', () => {
        expect(changeCartQuantity(cart, 0, -10)[0].quantity).toBe(1);
    });

    test('leaves the cart unchanged for an invalid index', () => {
        expect(changeCartQuantity(cart, 5, 1)).toBe(cart);
    });
});
