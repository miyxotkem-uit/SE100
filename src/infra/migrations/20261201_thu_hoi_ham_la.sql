-- #206: thu hồi quyền EXECUTE của PUBLIC/anon/authenticated và cố định search_path cho ba hàm trigger lạ trên production mà không xóa hay đổi thân hàm
begin;

do $$
declare
  ten_ham text;
  ds_ham text[] := array[
    'validate_booking_claim',
    'release_booking_claims',
    'log_initial_booking'
  ];
begin
  foreach ten_ham in array ds_ham loop
    if to_regprocedure(format('public.%I()', ten_ham)) is not null then
      execute format('revoke execute on function public.%I() from public, anon, authenticated', ten_ham);
      execute format('alter function public.%I() set search_path = ''''', ten_ham);
    end if;
  end loop;
end
$$;

commit;
