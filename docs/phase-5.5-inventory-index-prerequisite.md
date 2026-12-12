# Phase 5.5 inventory index deployment prerequisite

The MediMart frontend never creates backend indexes and must not attempt to
create the following MongoDB index:

`phase5_inventory_audit_actor_idempotency_unique`

The backend registers this unique compound index for the manual inventory
audit ledger. It is the final arbiter when two administrators submit the same
`Idempotency-Key` concurrently.

Before relying on the Admin inventory adjustment feature in a live
environment, the backend deployment must ensure that this index exists in
MongoDB. Until then, normal sequential retries are still protected by the
backend's ledger lookup, but **concurrent duplicate protection is not fully
guaranteed by the database**.

This is a backend deployment prerequisite only. The frontend sends the
`Idempotency-Key` header and preserves that key for a safe retry; it does not
send a client fingerprint and it does not create or modify database indexes.
