-- FR-06. Thành viên phụ trách xem và tự áp dụng trên Supabase thật sau khi review; agent không chạy tệp này.
begin;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id),
  room_id text not null references public.rooms(id),
  rating int not null check (rating between 1 and 5),
  title text not null,
  comment text not null,
  detail_ratings jsonb not null default '{}'::jsonb,
  author_name text,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

drop policy if exists "Công khai đọc đánh giá" on public.reviews;
create policy "Công khai đọc đánh giá" on public.reviews for select using (true);

-- Không có policy UPDATE/DELETE: đánh giá đã gửi không sửa được qua khóa công khai.
-- Giới hạn đã biết: chưa có token mời, ai có anon key vẫn gửi được cho một đơn đã trả phòng chưa có đánh giá.
drop policy if exists "Gửi đánh giá cho đơn đã trả phòng" on public.reviews;
create policy "Gửi đánh giá cho đơn đã trả phòng" on public.reviews for insert with check (
  exists (
    select 1 from public.bookings b
    where b.id = reviews.booking_id and b.room_id = reviews.room_id and b.status = 'da_tra_phong'
  )
);

commit;
