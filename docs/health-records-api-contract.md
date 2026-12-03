# MediMart — Patient Health Records: Frontend ↔ Backend API Contract

Module 2 (Patient Health Record Management) frontend is complete and ready for the
backend to be developed against. This document lists every endpoint the frontend
calls, the payload it sends and the shape it expects back.

**Frontend service layer:** `src/services/healthRecordsService.js`
**Endpoint registry:** `src/services/endpoints.js` (key prefix `healthRecord*`)

---

## 1. Authentication & authorization

All endpoints below are called through the shared Axios instance
(`src/services/api.js`), so each request carries:

```
Authorization: Bearer <firebase-id-token | backend-session-token>
```

Rules the backend must enforce:

| Rule | Detail |
|------|--------|
| Patient scoping | The patient is resolved from the bearer token. The client **never** sends a patient id, email or `_id`. |
| Ownership | A patient may only read/write their own records. Requests for another patient must return `403`. |
| Unauthenticated | `401` — the existing interceptor will clear the session and prompt a re-login. |
| Error shape | `{ "error": "Human readable message" }` (the existing `getApiErrorMessage` also understands `{ message }` and plain strings). |

---

## 2. Endpoints

### 2.1 Overview

`GET /health-records/overview` → `200`

```json
{
  "profileComplete": true,
  "profileCompletion": 92,
  "counts": {
    "medicalHistory": 3,
    "allergies": 2,
    "documents": 3,
    "prescriptions": 4,
    "consultations": 3,
    "activeAccessGrants": 1
  },
  "lastUpdatedAt": "2026-11-19T09:12:00.000Z"
}
```

### 2.2 Health profile

`GET /health-records/profile` → `200` (or `404` when no profile exists yet). The
frontend treats only the exact `404` body `{ "error": "Health profile not found" }`
as the first-time empty state; other `404` responses remain API errors.

```json
{
  "_id": "...",
  "fullName": "Alex Patient",
  "dateOfBirth": "1990-05-14",
  "bloodGroup": "O+",
  "gender": "Female",
  "heightCm": 168,
  "weightKg": 63,
  "emergencyContactName": "Sam Patient",
  "emergencyContactPhone": "+15550104242",
  "address": "1 Example Street",
  "chronicConditions": "Seasonal allergies",
  "updatedAt": "2026-11-19T09:12:00.000Z"
}
```

`PUT /health-records/profile` — create or update (upsert). Request body is the
same object without `_id`/`updatedAt`. Height and weight are sent as numbers or
`null`. → `200` with the saved profile.

### 2.3 Medical history

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/health-records/history` | Returns an array (a `{ records: [...] }` wrapper is also accepted). |
| `POST` | `/health-records/history` | Create an entry. |
| `PUT` | `/health-records/history/:id` | Update an entry. |
| `DELETE` | `/health-records/history/:id` | Delete an entry. |

Entry shape:

```json
{
  "_id": "...",
  "condition": "Seasonal allergic rhinitis",
  "diagnosedOn": "2024-05-14",
  "status": "Active",
  "treatingDoctor": "Dr Sample — General Medicine",
  "notes": "Managed with over-the-counter antihistamines.",
  "createdAt": "2024-05-14T10:00:00.000Z"
}
```

`status` ∈ `Active` | `Resolved`. Dates are `YYYY-MM-DD` strings.

### 2.4 Allergies

| Method | Path |
|--------|------|
| `GET` | `/health-records/allergies` |
| `POST` | `/health-records/allergies` |
| `PUT` | `/health-records/allergies/:id` |
| `DELETE` | `/health-records/allergies/:id` |

```json
{
  "_id": "...",
  "allergen": "Penicillin",
  "reaction": "Skin rash",
  "severity": "Moderate",
  "reportedOn": "2024-01-10",
  "notes": ""
}
```

`severity` ∈ `Mild` | `Moderate` | `Severe`.

### 2.5 Medical documents

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/health-records/documents` | List metadata for the signed-in patient. |
| `POST` | `/health-records/documents` | `multipart/form-data` upload. |
| `GET` | `/health-records/documents/:id/download` | Streams the file. |
| `DELETE` | `/health-records/documents/:id` | Removes the document. |

**Upload request**

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `file` | binary | yes | PDF, JPEG, PNG or WEBP. Max 10 MB (enforced in the browser too). |
| `title` | string | yes | 2–120 characters. |
| `category` | string | yes | `Lab Report` \| `Imaging` \| `Prescription` \| `Discharge Summary` \| `Referral` \| `Other`. |

**Upload response** → `200` / `201`

```json
{
  "_id": "...",
  "title": "Full blood count report",
  "category": "Lab Report",
  "fileName": "fbc-report.pdf",
  "mimeType": "application/pdf",
  "size": 182400,
  "uploadedAt": "2026-11-19T09:12:00.000Z"
}
```

**Download requirements (important)**

- The endpoint is called with the bearer token and returns the bytes
  (`Content-Type` matching the stored file, `Content-Disposition: attachment`).
- The frontend downloads it as a Blob and saves it locally, so **no storage URL
  is ever exposed to the browser**.
- Stored documents must live in a private bucket. Never return a publicly
  readable URL (for example a raw public object-storage link).

### 2.6 Prescriptions (read-only)

`GET /health-records/prescriptions` → `200`

```json
[
  {
    "_id": "...",
    "medicine": "Cetirizine 10mg",
    "dosage": "10mg",
    "frequency": "Once daily",
    "duration": "30 days",
    "prescribedBy": "Dr Sample — General Medicine",
    "prescribedOn": "2026-11-10",
    "status": "Active",
    "notes": ""
  }
]
```

`status` ∈ `Active` | `Completed` | `Pending`. These records are authored by a
clinician — the frontend intentionally offers no create/update/delete.

### 2.7 Consultations (read-only)

`GET /health-records/consultations` → `200`

```json
[
  {
    "_id": "...",
    "doctor": "Dr Sample — General Medicine",
    "specialty": "General Medicine",
    "consultationDate": "2026-11-10",
    "reason": "Recurring sneezing and itchy eyes.",
    "diagnosis": "Seasonal allergic rhinitis.",
    "notes": "Review in 4 weeks.",
    "nextAppointment": "2026-12-08"
  }
]
```

### 2.8 Access and consent

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/health-records/access/grants` | All consent grants for the patient. |
| `POST` | `/health-records/access/grant` | Create a grant. |
| `POST` | `/health-records/access/grants/:id/revoke` | Revoke a grant. |
| `GET` | `/health-records/access/logs` | Audit trail of record access. |

**Grant request**

```json
{
  "doctorId": "<doctor _id>",
  "doctorName": "Dr Sample — Internal Medicine",
  "specialty": "Internal Medicine",
  "recordScopes": ["profile", "history", "allergies"],
  "expiresOn": "2027-01-01"
}
```

`recordScopes` is a non-empty subset of:
`profile` | `history` | `allergies` | `documents` | `prescriptions` | `consultations`.

`expiresOn` is `YYYY-MM-DD` or `null` for open-ended access. The backend should
reject an expiry in the past (`422`).

**Grant response**

```json
{
  "_id": "...",
  "doctorId": "...",
  "doctorName": "Dr Sample — Internal Medicine",
  "specialty": "Internal Medicine",
  "recordScopes": ["profile", "history", "allergies"],
  "status": "Active",
  "grantedAt": "2026-11-19T09:12:00.000Z",
  "expiresOn": "2027-01-01",
  "revokedAt": null
}
```

`status` ∈ `Active` | `Revoked` | `Expired`. Revoking must take effect
immediately for subsequent doctor reads.

**Access log response**

```json
[
  {
    "_id": "...",
    "actor": "Dr Sample — Internal Medicine",
    "actorRole": "Doctor",
    "action": "Viewed medical history",
    "resource": "Medical history",
    "occurredAt": "2026-11-20T08:03:00.000Z"
  }
]
```

### 2.9 Doctors (existing endpoint, reused)

`GET /doctor_info` is already used by the Doctors page and is reused here to
populate the "grant access" doctor picker. The frontend normalises each doctor
to `{ id, name, specialty }`, accepting `_id`/`id` and
`specialization`/`specialty` from the response.

---

## 3. Status codes

| Code | Meaning |
|------|---------|
| `200` / `201` | Success. |
| `400` | Malformed request body. |
| `401` | Missing/expired token — handled by the existing Axios interceptor. |
| `403` | Attempting to access another patient's records, or a doctor without an active grant. |
| `404` | Record not found (or the route is not deployed yet). |
| `409` | Duplicate grant for the same doctor and scope. |
| `413` | Uploaded file exceeds the server limit. |
| `422` | Semantic validation failure (e.g. expiry date in the past). |
| `500` | Server error — the frontend shows the generic retry message. |

---

## 4. Development fixture mode

Until the endpoints above exist, the frontend can run against clearly-labelled
sample data:

```
REACT_APP_HEALTH_RECORDS_FIXTURES=true
```

- Implemented in `src/services/healthRecordsService.js` + `src/services/healthRecordsFixtures.js`.
- **Every screen shows a persistent "Sample data — not your medical record" banner.**
- Write operations mutate an in-memory copy only; the UI states that the change
  was *not* saved to any server.
- Document uploads are **never transmitted** in fixture mode; the file is shown
  with a "Not uploaded" chip and an explicit note.
- Never enable this flag in production. Remove the fixture branches once the
  backend is deployed.

---

## 5. Outstanding backend dependencies

The following must be delivered by the backend team before the module is fully
functional against live data:

1. All endpoints in section 2 (`/health-records/*`).
2. Patient resolution from the bearer token on every route.
3. Private document storage plus an authenticated download stream (§2.5).
4. Consent enforcement on the doctor-facing read endpoints — a doctor may only
   read a record type listed in an `Active`, unexpired grant.
5. Access-log write on every doctor read of a patient record.
6. Validation responses that match the field rules in
   `src/validation/schemas.js` so the frontend can surface precise messages.


