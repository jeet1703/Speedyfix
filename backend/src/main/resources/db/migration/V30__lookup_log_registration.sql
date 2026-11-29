-- Reg checks now keep the plate the shopper typed, and their account when they were signed in, so staff can see
-- who searched for what. Rows are still deleted after 40 days (LookupLog).
ALTER TABLE lookup_log ADD COLUMN registration varchar(10);
ALTER TABLE lookup_log ADD COLUMN customer_id varchar(80);
