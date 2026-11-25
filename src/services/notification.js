/**
 * Lightweight, framework-agnostic notification broker.
 *
 * The UI lives in `src/components/ui/NotificationProvider.js`; this module only
 * owns the request queue and the promise that resolves once the user acts.
 */

const subscribers = new Set();
let current = null;

export const subscribe = (subscriber) => {
    subscribers.add(subscriber);
    return () => subscribers.delete(subscriber);
};

export const notify = (options = {}) =>
    new Promise((resolve) => {
        current = { options, resolve };
        subscribers.forEach((subscriber) => subscriber(current));
    });

export const resolveNotification = (result) => {
    if (!current) return;
    const { resolve } = current;
    current = null;
    resolve(result);
};

/**
 * SweetAlert2-compatible facade so existing call sites keep working while the
 * rendering is handled by MUI (consistent with the rest of the design system).
 */
export const swal = {
    fire: (options) => notify(options),
    close: () => resolveNotification({ isConfirmed: false, isDismissed: true }),
};

export default swal;
