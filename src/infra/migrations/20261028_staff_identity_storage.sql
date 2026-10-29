-- Chạy thủ công trong SQL Editor của đúng dự án Supabase sau khi review.
-- Chỉ tài khoản Auth có App Metadata role staff/manager được thao tác ảnh CCCD.
-- Mỗi ảnh có tên riêng; UI không dùng upsert nên không cần quyền UPDATE.

BEGIN;

DROP POLICY IF EXISTS "staff_identity_insert" ON storage.objects;
CREATE POLICY "staff_identity_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'guest-identification'
  AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('staff', 'manager')
);

DROP POLICY IF EXISTS "staff_identity_select" ON storage.objects;
CREATE POLICY "staff_identity_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'guest-identification'
  AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('staff', 'manager')
);

DROP POLICY IF EXISTS "staff_identity_delete" ON storage.objects;
CREATE POLICY "staff_identity_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'guest-identification'
  AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('staff', 'manager')
);

COMMIT;
