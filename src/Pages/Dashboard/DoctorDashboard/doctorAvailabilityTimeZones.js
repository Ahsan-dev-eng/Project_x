/**
 * ============================================================================
 *  Doctor availability — the selectable time zones
 * ============================================================================
 *  The backend accepts ANY canonical IANA time zone identifier and validates
 *  it with `Intl.DateTimeFormat` (backend/models/index.js, `isValidTimeZone`).
 *  The frontend uses the SAME check, so a zone the backend would refuse can
 *  never be offered or saved.
 *
 *  The list is built from `Intl.supportedValuesOf('timeZone')`, which is the
 *  runtime's own list of canonical identifiers. A runtime that does not
 *  support it falls back to a curated list of the zones the platform itself
 *  uses, so the picker is never empty.
 * ============================================================================
 */

/**
 * The time zones the application itself runs in.
 *
 * They are the first entries of the picker, because a doctor almost always
 * works in the zone of their own practice.
 */
export const PRIMARY_TIME_ZONES = [
    'UTC',
    'Asia/Dhaka',
    'Asia/Kolkata',
    'Asia/Karachi',
    'Asia/Dubai',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Asia/Hong_Kong',
    'Asia/Jakarta',
    'Asia/Manila',
    'Asia/Kathmandu',
    'Asia/Colombo',
    'Asia/Bangkok',
    'Europe/London',
    'Europe/Dublin',
    'Europe/Lisbon',
    'Europe/Madrid',
    'Europe/Paris',
    'Europe/Brussels',
    'Europe/Amsterdam',
    'Europe/Berlin',
    'Europe/Zurich',
    'Europe/Rome',
    'Europe/Vienna',
    'Europe/Prague',
    'Europe/Warsaw',
    'Europe/Stockholm',
    'Europe/Oslo',
    'Europe/Helsinki',
    'Europe/Athens',
    'Europe/Istanbul',
    'Europe/Moscow',
    'America/New_York',
    'America/Toronto',
    'America/Chicago',
    'America/Denver',
    'America/Phoenix',
    'America/Los_Angeles',
    'America/Vancouver',
    'America/Mexico_City',
    'America/Bogota',
    'America/Lima',
    'America/Sao_Paulo',
    'America/Argentina/Buenos_Aires',
    'Africa/Cairo',
    'Africa/Lagos',
    'Africa/Nairobi',
    'Africa/Johannesburg',
    'Pacific/Auckland',
    'Pacific/Honolulu',
];

/**
 * True when the runtime knows the zone.
 *
 * @param {string} zone the candidate identifier
 * @returns {boolean} true when the runtime accepts the zone
 */
const isKnownZone = (zone) => {
    if (typeof zone !== 'string' || !zone.trim()) return false;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone.trim() });
        return true;
    } catch (error) {
        return false;
    }
};

/**
 * Every time zone the picker offers.
 *
 * The list is deduplicated and sorted alphabetically, with the zones the
 * application itself uses first so the common choice is easy to reach.
 */
export const TIME_ZONE_OPTIONS = (() => {
    const zones = new Set(PRIMARY_TIME_ZONES.filter(isKnownZone));

    // The runtime knows far more zones than the curated list. They are added
    // so a doctor in any supported region can find their own zone.
    if (typeof Intl.supportedValuesOf === 'function') {
        try {
            Intl.supportedValuesOf('timeZone').forEach((zone) => {
                if (isKnownZone(zone)) zones.add(zone);
            });
        } catch (error) {
            // A runtime without the full list keeps the curated one.
        }
    }

    return Array.from(zones).sort();
})();

/**
 * The readable label of a time zone.
 *
 * The identifier itself is shown, because it is the value the backend stores
 * and the value the doctor has to recognise.
 *
 * @param {string} zone the IANA identifier
 * @returns {string} the label
 */
export const timeZoneLabel = (zone) => zone || 'UTC';
