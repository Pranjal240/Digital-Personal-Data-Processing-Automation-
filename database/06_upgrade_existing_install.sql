-- 06_upgrade_existing_install.sql
-- Only for a database created with an earlier copy of 01_fresh_install.sql.
-- Safe to run more than once. Run 03_seed_dpdp_catalogue.sql afterwards.
BEGIN;
ALTER TABLE dpdp_requirements ALTER COLUMN status TYPE varchar(64);
ALTER TABLE generated_reports DROP CONSTRAINT IF EXISTS generated_reports_file_format_check;
ALTER TABLE generated_reports ADD CONSTRAINT generated_reports_file_format_check
  CHECK (file_format IN ('json','csv','xlsx','pdf','docx','doc','svg','png','mmd'));
COMMIT;
