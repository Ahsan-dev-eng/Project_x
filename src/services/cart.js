export const changeCartQuantity = (cart, index, delta) => {
    if (!Array.isArray(cart) || index < 0 || index >= cart.length) {
        return cart;
    }

    return cart.map((item, itemIndex) => (
        itemIndex === index
            ? { ...item, quantity: Math.max(1, (Number(item.quantity) || 0) + delta) }
            : item
    ));
};
