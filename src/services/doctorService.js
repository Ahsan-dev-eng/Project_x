/**
 * ============================================================================
 *  Public doctor profile - dedicated API service layer
 * ============================================================================
 *  The patient-facing doctor profile is read through the existing public
 *  catalogue endpoint (`GET /doctor_info/:id`), which already hides every
 *  doctor that is not published and never returns a credential document.
 *
 *  The backend contract (verified against backend/routes/catalog.js and
 *  backend/models/index.js)
 *  -------------------------------------------------------------------------
 *  - GET /doctor_info/:id  (public)
 *
 *  ONLY the fields a patient may see are kept. The licence number, the
 *  verification note, the credential documents and the account linkage are
 *  never read, so they can never reach the interface.
 *
 *  THE AVAILABILITY OF THE DOCTOR
 *  ------------------------------
 *  The public profile also carries the availability the doctor configured:
 *  `weeklyWorkingHours` (the current representation), the legacy `availability`
 *  list of weekday names, the `timeZone` the schedule refers to and the
 *  `slotDurationMinutes` of one appointment. The DAILY CAPACITY is NOT part of
 *  the public profile - it is an internal limit and is never exposed here.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `getApiErrorMessage(error)`.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import {
    normaliseLegacyAvailabilityDays,
    normaliseWeeklyWorkingHours,
} from './doctorAvailabilityView';
import {
    DOCTOR_AVAILABILITY_SLOT_DURATIONS,
    isValidIanaTimeZone,
} from '../validation/schemas';

/**
 * Normalises the public doctor profile.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised profile
 */
export const normaliseDoctorProfile = (payload = {}) => ({
    _id: payload._id || '',
    name: payload.name || '',
    image: payload.image || '',
    qualifications: payload.qualifications || '',
    specializations: payload.specializations || '',
    department: payload.department || '',
    experience: typeof payload.experience === 'number' ? payload.experience : null,
    hospital: payload.hospital || '',
    location: payload.location || '',
    rating: typeof payload.rating === 'number' ? payload.rating : 0,
    // The consultation fee is an existing, authoritative catalogue field.
    // It is only DISPLAYED - the booking price is always resolved by the
    // backend itself.
    consultationFee: typeof payload.consultation_fee === 'number'
        ? payload.consultation_fee
        : null,
    // The availability the doctor configured. The weekly schedule has the
    // priority; the legacy weekday list stays as the fallback. The daily
    // capacity is deliberately NOT part of the public profile.
    weeklyWorkingHours: normaliseWeeklyWorkingHours(payload.weeklyWorkingHours),
    availability: normaliseLegacyAvailabilityDays(payload.availability),
    timeZone:
        typeof payload.timeZone === 'string' && isValidIanaTimeZone(payload.timeZone)
            ? payload.timeZone.trim()
            : '',
    slotDurationMinutes: DOCTOR_AVAILABILITY_SLOT_DURATIONS.includes(
        payload.slotDurationMinutes
    )
        ? payload.slotDurationMinutes
        : null,
});

/**
 * GET /doctor_info/:id
 *
 * The public profile of ONE doctor.
 *
 * @param {string} doctorId the doctor profile id
 * @returns {Promise<object>} the normalised profile
 */
export const fetchDoctorProfile = async (doctorId) => {
    const { data } = await api.get(endpoints.doctorById(doctorId));
    return normaliseDoctorProfile(data);
};

/**
 * Normalises an Axios error into a message that is safe to show.
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeDoctorProfileError = (
    error,
    fallback = 'The doctor could not be loaded. Please try again.'
) => getApiErrorMessage(error, fallback);

const doctorService = {
    normaliseDoctorProfile,
    fetchDoctorProfile,
    describeDoctorProfileError,
};

export default doctorService;
