-- Part requests now keep the full registration, so staff can check the car themselves. Requests sent before this
-- keep the masked plate they were saved with (AB12 ***); the rest of those plates was never stored.
ALTER TABLE part_requests RENAME COLUMN masked_registration TO registration;
