-- =====================================================================
-- TMG TMS - cài đặt máy chủ dữ liệu Supabase (chạy 1 lần, chạy lại cũng an toàn)
-- Supabase Dashboard -> SQL Editor -> New query -> dán toàn bộ file -> Run
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Bảng ----------
-- Mọi bảng nghiệp vụ (xe, tài xế, chuyến, doanh thu, chi phí...) lưu chung 1 bảng,
-- mỗi dòng = 1 bản ghi JSON, phân biệt bằng cột col (giống cấu trúc trong ứng dụng)
create table if not exists public.tmg_records (
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists tmg_records_updated_idx on public.tmg_records (updated_at);
create index if not exists tmg_records_vehicle_idx on public.tmg_records (col, (data->>'vehicle_id'));
create index if not exists tmg_records_driver_idx on public.tmg_records (col, (data->>'driver_id'));

create table if not exists public.tmg_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text,
  role text not null check (role in ('admin', 'accountant', 'dispatcher', 'driver')),
  driver_id text,
  created_at timestamptz not null default now()
);
-- Tài khoản Điều vận được Quản trị viên cấp thêm quyền nhập cước / lương chuyến
alter table public.tmg_profiles add column if not exists can_price boolean not null default false;
create table if not exists public.tmg_seq (col text primary key, n bigint not null default 0);

-- ---------- Hàm hỗ trợ phân quyền ----------
create or replace function public.tmg_role() returns text language sql stable security definer set search_path = public as
$$ select role from public.tmg_profiles where user_id = auth.uid() $$;

-- Được nhập cước, doanh thu, lương chuyến: Quản trị viên, Kế toán, hoặc Điều vận được cấp quyền
create or replace function public.tmg_can_price() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select role in ('admin', 'accountant') or (role = 'dispatcher' and can_price) from public.tmg_profiles where user_id = auth.uid()), false) $$;

-- Doanh thu, lợi nhuận, lương: chỉ Quản trị viên, Kế toán và người được cấp quyền (can_price) đọc / ghi được.
-- Người khác ở văn phòng (điều vận): không thấy các mục dưới đây; đơn hàng và hồ sơ tài xế chỉ có bản đã bỏ giá cước, lương (order_ops, driver_ops)
create or replace function public.tmg_money_col(p_col text) returns boolean language sql immutable set search_path = public as
$$ select p_col in ('revenue', 'invoice', 'customer_payment', 'receipt_voucher', 'op_cost', 'salary', 'advance_salary', 'salary_extra', 'contract_salary', 'payroll', 'time_sheet', 'price_quote', 'contract') $$;
create or replace function public.tmg_money_keys(p_col text) returns text[] language sql immutable set search_path = public as
$$ select case p_col when 'order' then array['freight', 'anchor_fee', 'storage_fee', 'extra_fee', 'vat', 'revenue', 'trip_wage', 'hire_cost'] when 'driver' then array['base_salary', 'salary_from', 'salary_to', 'pin'] else '{}'::text[] end $$;
create or replace function public.tmg_office_can(p_full boolean, p_col text, p_data jsonb) returns boolean language sql immutable set search_path = public as $$
  select p_col not in ('order_lite', 'wage_lite') and case when p_full then p_col not in ('order_ops', 'driver_ops')
    else p_col not in ('order', 'driver') and not public.tmg_money_col(p_col) and not (p_col = 'cost_request' and coalesce(p_data->>'pay_method', '') = 'Ứng lương (trừ vào lương)') end
$$;

create or replace function public.tmg_driver() returns text language sql stable security definer set search_path = public as
$$ select driver_id from public.tmg_profiles where user_id = auth.uid() $$;

-- Các xe tài xế được làm việc: xe phụ trách trong hồ sơ tài xế + xe nhận tài xế này là tài xế chính
create or replace function public.tmg_my_vehicles() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct v), '{}') from (
    select data->>'vehicle_id' as v from public.tmg_records
      where col = 'driver' and id = public.tmg_driver() and coalesce(data->>'vehicle_id', '') <> ''
    union
    select id from public.tmg_records where col = 'vehicle' and data->>'driver_id' = public.tmg_driver()
  ) s
$$;

create or replace function public.tmg_driver_name() returns text language sql stable security definer set search_path = public as
$$ select data->>'name' from public.tmg_records where col = 'driver' and id = public.tmg_driver() $$;

create or replace function public.tmg_driver_can_read(p_col text, p_id text, p_data jsonb) returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_col in ('vehicle_group', 'location', 'cost_category', 'customer', 'goods_type', '_settings') then true
    -- KHÔNG cho tài xế đọc doanh thu công ty: đơn hàng (có giá cước) chỉ đọc qua bản rút gọn order_lite,
    -- doanh thu chỉ đọc được khoản thu do chính tài xế báo từ App
    when p_col = 'revenue' then (p_data->>'driver_id') = public.tmg_driver() and (p_data->>'source') = 'App'
    -- chứng từ / nhật ký do chính tài xế tạo (cần để ghi kiểu upsert)
    when p_col = 'document' then (p_data->>'created_by') = public.tmg_driver_name()
    when p_col = 'activity_log' then (p_data->>'user') = public.tmg_driver_name()
    when p_col = 'vehicle' then p_id = any(public.tmg_my_vehicles())
    when p_col = 'driver' then p_id = public.tmg_driver()
    -- lương / ứng lương: chỉ đúng tài xế đó đọc được, kể cả khi hai người chạy chung một xe
    when p_col in ('wage_lite', 'salary_extra') then (p_data->>'driver_id') = public.tmg_driver()
    when p_col = 'cost_request' and (p_data->>'pay_method') = 'Ứng lương (trừ vào lương)' then (p_data->>'driver_id') = public.tmg_driver()
    -- không gồm op_cost (chi phí vận hành: có lương tài xế, khấu hao, lãi vay của công ty)
    when p_col in ('route', 'order_lite', 'cost_request', 'route_fuel', 'incident', 'repair_ticket', 'driver_task') then (p_data->>'vehicle_id') = any(public.tmg_my_vehicles())
    when p_col = 'salary' then (p_data->>'driver_id') = public.tmg_driver() and (p_data->>'status') in ('Gửi tài xế', 'Chờ xác nhận', 'Đã xác nhận', 'Đã duyệt')
    -- phiếu chi tạm ứng văn phòng lập cho chính tài xế (để báo trên App và trừ dần)
    when p_col = 'payment_voucher' then (p_data->>'driver_id') = public.tmg_driver()
    else false end
$$;

create or replace function public.tmg_driver_can_write(p_col text, p_id text, p_data jsonb) returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_col = 'revenue' then (p_data->>'driver_id') = public.tmg_driver() and (p_data->>'source') = 'App' and (p_data->>'vehicle_id') = any(public.tmg_my_vehicles())
    when p_col in ('route', 'cost_request', 'route_fuel', 'incident', 'driver_task') then (p_data->>'vehicle_id') = any(public.tmg_my_vehicles())
    when p_col = 'vehicle' then p_id = any(public.tmg_my_vehicles())
    when p_col = 'driver' then p_id = public.tmg_driver()
    when p_col = 'salary' then (p_data->>'driver_id') = public.tmg_driver()
    when p_col in ('document', 'activity_log') then true
    else false end
$$;

-- ---------- Quyền truy cập bảng (project mới không tự cấp) ----------
revoke all on public.tmg_records, public.tmg_profiles, public.tmg_seq from anon;
grant select, insert, update, delete on public.tmg_records to authenticated;
grant select on public.tmg_profiles to authenticated;

-- ---------- Phân quyền dòng (RLS) ----------
alter table public.tmg_records enable row level security;
alter table public.tmg_profiles enable row level security;
alter table public.tmg_seq enable row level security;

drop policy if exists tmg_sel on public.tmg_records;
drop policy if exists tmg_ins on public.tmg_records;
drop policy if exists tmg_upd on public.tmg_records;
drop policy if exists tmg_del on public.tmg_records;
create policy tmg_sel on public.tmg_records for select to authenticated using (((select public.tmg_role()) in ('admin', 'accountant', 'dispatcher') and public.tmg_office_can((select public.tmg_can_price()), col, data)) or ((select public.tmg_role()) = 'driver' and public.tmg_driver_can_read(col, id, data)));
create policy tmg_ins on public.tmg_records for insert to authenticated with check (((select public.tmg_role()) in ('admin', 'accountant', 'dispatcher') and public.tmg_office_can((select public.tmg_can_price()), col, data)) or ((select public.tmg_role()) = 'driver' and public.tmg_driver_can_write(col, id, data)));
create policy tmg_upd on public.tmg_records for update to authenticated
  using (((select public.tmg_role()) in ('admin', 'accountant', 'dispatcher') and public.tmg_office_can((select public.tmg_can_price()), col, data)) or ((select public.tmg_role()) = 'driver' and public.tmg_driver_can_write(col, id, data)))
  with check (((select public.tmg_role()) in ('admin', 'accountant', 'dispatcher') and public.tmg_office_can((select public.tmg_can_price()), col, data)) or ((select public.tmg_role()) = 'driver' and public.tmg_driver_can_write(col, id, data)));
create policy tmg_del on public.tmg_records for delete to authenticated using ((select public.tmg_role()) = 'admin');

drop policy if exists tmg_prof_sel on public.tmg_profiles;
create policy tmg_prof_sel on public.tmg_profiles for select to authenticated using (user_id = auth.uid() or (select public.tmg_role()) = 'admin');
-- tmg_seq: chỉ truy cập qua hàm

-- ---------- Kiểm soát nghiệp vụ phía máy chủ ----------
create or replace function public.tmg_before_write() returns trigger language plpgsql security definer set search_path = public as $$
declare
  r text := public.tmg_role(); s_new text := new.data->>'status'; s_old text;
  od jsonb;        -- bản đang có trên máy chủ (null = bản ghi mới)
  keys text[];     -- các trường tài xế được sửa trên bản ghi đã có
begin
  new.updated_at := now();
  -- mã bản ghi chỉ gồm chữ, số và _ : . - (chặn gài mã độc vào màn hình văn phòng)
  if new.id !~ '^[A-Za-z0-9_:.-]{1,80}$' or new.col !~ '^[a-z_]{1,40}$' then raise exception 'Mã bản ghi không hợp lệ'; end if;
  -- bản rút gọn đơn hàng: chỉ máy chủ tự ghi (xem tmg_order_lite)
  if new.col in ('order_lite', 'wage_lite', 'order_ops', 'driver_ops') then
    if pg_trigger_depth() > 1 or current_setting('tmg.setup', true) = '1' then return new; end if;
    raise exception 'Không được ghi trực tiếp mục này';
  end if;
  if r is null then raise exception 'Tài khoản chưa được cấp quyền'; end if;
  if new.col in ('salary', 'advance_salary', 'salary_extra') and r = 'dispatcher' then raise exception 'Chỉ Kế toán / Quản trị viên được nhập lương'; end if;
  -- Ứng dụng ghi kiểu upsert nên bước INSERT cũng chạy với bản ghi ĐÃ CÓ => phải tự tìm bản cũ để so sánh
  if tg_op = 'UPDATE' then od := old.data;
  else select data into od from public.tmg_records where col = new.col and id = new.id; end if;

  -- Điều vận chưa được cấp quyền: không nhập / sửa được giá cước, lương chuyến (giữ nguyên số đang có), không tự ghi doanh thu
  if r = 'dispatcher' and new.col in ('order', 'revenue') and not public.tmg_can_price() then
    if new.col = 'order' then
      new.data := (new.data - public.tmg_money_keys('order'))
        || coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(od) e where e.key = any(public.tmg_money_keys('order'))), '{}'::jsonb);
    elsif od is null or (new.data->>'amount') is distinct from (od->>'amount') or (new.data->>'total') is distinct from (od->>'total') then
      -- ngoại lệ: doanh thu phần mềm tự ghi từ đơn đã có cước do kế toán nhập
      if not exists (select 1 from public.tmg_records o where o.col = 'order' and o.id = new.data->>'order_id' and nullif(new.data->>'amount', '')::numeric =
          coalesce(nullif(o.data->>'freight', '')::numeric, 0) + coalesce(nullif(o.data->>'anchor_fee', '')::numeric, 0) + coalesce(nullif(o.data->>'storage_fee', '')::numeric, 0) + coalesce(nullif(o.data->>'extra_fee', '')::numeric, 0)) then
        raise exception 'Chỉ Kế toán hoặc người được cấp quyền mới nhập được cước / doanh thu';
      end if;
    end if;
  end if;

  if r = 'dispatcher' and new.col = 'driver' and not public.tmg_can_price() then
    new.data := (new.data - public.tmg_money_keys('driver')) || coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(od) e where e.key = any(public.tmg_money_keys('driver'))), '{}'::jsonb);
  end if;

  -- Tài xế: chỉ được sửa đúng các trường App tài xế dùng, trường khác giữ nguyên bản trên máy chủ
  if r = 'driver' then
    if od is null then
      if new.col in ('vehicle', 'driver', 'salary', 'order', 'driver_task') then raise exception 'Tài xế không được tạo mục này'; end if;
    else
      keys := case new.col
        when 'route' then array['status', 'km_start', 'actual_start', 'km_end', 'km_actual', 'actual_end', 'drop_date', 'note', 'cont_no', 'seal_no', 'updated_at', 'updated_by']
        when 'order' then array['status', 'drop_date', 'order_no', 'seal_no', 'driver_id', 'accepted_by', 'accepted_at', 'updated_at', 'updated_by']
        when 'vehicle' then array['state', 'odometer', 'updated_at', 'updated_by']
        -- yêu cầu của văn phòng: tài xế chỉ bấm xác nhận từng bước
        when 'driver_task' then array['status', 'received_at', 'dropped_at', 'picked_at', 'done_at', 'updated_at', 'updated_by']
        -- đề nghị chi phí của chính mình: chưa duyệt thì được xoá (vào thùng rác), đã duyệt thì chỉ được gửi yêu cầu xoá
        when 'cost_request' then case when (od->>'driver_id') is distinct from public.tmg_driver() then '{}'::text[]
          when od->>'status' = 'Chờ duyệt' then array['_deleted', '_deleted_by', 'updated_at', 'updated_by']
          when new.data->>'del_status' = 'Chờ duyệt xoá' then array['del_status', 'del_reason', 'del_at', 'del_reply', 'updated_at', 'updated_by'] else '{}'::text[] end
        when 'salary' then case when s_new = 'Đã xác nhận' and od->>'status' = 'Gửi tài xế' then array['status', 'updated_at', 'updated_by'] else '{}'::text[] end
        else '{}'::text[] end;
      new.data := od || coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(new.data) e where e.key = any(keys)), '{}'::jsonb);
      s_new := new.data->>'status';
    end if;
  end if;
  s_old := od->>'status';
  -- Khoản chi đã duyệt thì không được đổi số tiền (muốn đổi: quản trị viên sửa)
  if new.col = 'cost_request' and od is not null and (new.data->>'amount') is distinct from (od->>'amount')
     and ((s_old in ('Đã duyệt', 'Đã chi') and r <> 'admin') or (s_old = 'Kế toán đã duyệt' and r not in ('admin', 'accountant'))) then
    raise exception 'Đề nghị đã duyệt, không được sửa số tiền';
  end if;
  -- Duyệt chi 2 cấp: Kế toán duyệt -> Quản trị viên xác nhận ("Đã duyệt") -> chi ("Đã chi")
  if new.col = 'cost_request' and s_new in ('Kế toán đã duyệt', 'Đã duyệt', 'Từ chối', 'Đã chi') and s_new is distinct from s_old and r not in ('admin', 'accountant') then
    raise exception 'Không có quyền duyệt chi phí';
  end if;
  if new.col = 'cost_request' and s_new = 'Đã duyệt' and s_new is distinct from s_old and r <> 'admin' then
    raise exception 'Chỉ Quản trị viên được xác nhận duyệt chi';
  end if;
  if new.col = 'cost_request' and s_new = 'Đã chi' and s_new is distinct from s_old and r <> 'admin' and coalesce(s_old, '') <> 'Đã duyệt' then
    raise exception 'Đề nghị phải được Quản trị viên xác nhận trước khi chi';
  end if;
  if new.col = 'payment_voucher' and new.data->>'adv_status' = 'Đã quyết toán' and r not in ('admin', 'accountant')
     and (od->>'adv_status') is distinct from 'Đã quyết toán' then
    raise exception 'Chỉ Kế toán / Quản trị viên được quyết toán tạm ứng';
  end if;
  if new.col = 'route' and new.data->>'settle' = 'Đã quyết toán' and r not in ('admin', 'accountant')
     and (od->>'settle') is distinct from 'Đã quyết toán' then
    raise exception 'Chỉ Kế toán / Quản trị viên được quyết toán chuyến';
  end if;
  if new.col = 'revenue' and s_new in ('Đã xác nhận', 'Từ chối') and s_new is distinct from s_old and r = 'driver' then
    raise exception 'Tài xế không được tự xác nhận doanh thu';
  end if;
  if new.col = 'route' and r = 'driver' and new.data->>'approve' = 'Đã phê duyệt'
     and (od->>'approve') is distinct from 'Đã phê duyệt' then
    raise exception 'Tài xế không được tự phê duyệt chuyến';
  end if;
  return new;
end $$;
drop trigger if exists tmg_before_write on public.tmg_records;
create trigger tmg_before_write before insert or update on public.tmg_records for each row execute function public.tmg_before_write();

-- ---------- Che doanh thu với tài xế ----------
-- Bản rút gọn đơn hàng cho App tài xế: không có cước, phụ phí, doanh thu
create or replace function public.tmg_order_brief(d jsonb) returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(d)
  where key in ('code', 'order_no', 'customer_id', 'vehicle_id', 'driver_id', 'status', 'pickup_date', 'drop_date', '_deleted',
    'name', 'pickup_location', 'drop_location', 'stuff_place', 'cont_size', 'move_type', 'driver_note', 'seal_no')
$$;
create or replace function public.tmg_after_write() returns trigger language plpgsql security definer set search_path = public as $$
declare wid text;  -- mã bản ghi lương chuyến
begin
  if tg_op = 'DELETE' then
    if old.col in ('order', 'driver') then delete from public.tmg_records where col = old.col || '_ops' and id = old.id; end if;
    if old.col = 'order' then delete from public.tmg_records where (col = 'order_lite' and id = old.id) or (col = 'wage_lite' and data->>'order_id' = old.id); end if;
    return null;
  end if;
  if new.col = 'order' then
    insert into public.tmg_records (col, id, data) values ('order_lite', new.id, public.tmg_order_brief(new.data))
      on conflict (col, id) do update set data = excluded.data where public.tmg_records.data is distinct from excluded.data;
  end if;
  -- Điều vận không thấy doanh thu nên máy họ không tự gỡ được: xoá / huỷ đơn thì máy chủ đưa doanh thu tự ghi và chi hộ nhập trên đơn vào thùng rác,
  -- khôi phục đơn thì trả lại. Khách đã từng trả tiền thì giữ nguyên để kế toán xem (mục Kiểm tra thất thoát sẽ báo)
  if new.col = 'order' and tg_op = 'UPDATE' and public.tmg_role() = 'dispatcher' and not public.tmg_can_price() then
    if (new.data ? '_deleted' or new.data->>'status' is distinct from 'Hoàn thành') and not (old.data ? '_deleted') then
      update public.tmg_records r set data = r.data || jsonb_build_object('del_with', new.id, '_deleted', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS'), '_deleted_by', coalesce(new.data->>'_deleted_by', new.data->>'updated_by', ''))
        where r.data->>'order_id' = new.id and not (r.data ? '_deleted')
          and ((r.col = 'revenue' and (coalesce(r.data->>'auto', '') <> '' or coalesce(r.data->>'note', '') like 'Cont %')) or (r.col = 'chi_ho' and new.data ? '_deleted' and coalesce(r.data->>'cost_request_id', '') = ''))
          and not exists (select 1 from public.tmg_records p where p.col in ('customer_payment', 'receipt_voucher') and not (p.data ? '_deleted') and p.data->>'customer_id' = r.data->>'customer_id');
    elsif not (new.data ? '_deleted') then
      update public.tmg_records r set data = r.data - '_deleted' - '_deleted_by' - 'del_with'
        where r.data->>'del_with' = new.id and r.data ? '_deleted' and ((r.col = 'revenue' and new.data->>'status' = 'Hoàn thành') or (r.col = 'chi_ho' and old.data ? '_deleted'));
    end if;
  end if;
  -- Bản không có giá cước / lương cho điều vận chưa được cấp quyền
  if new.col in ('order', 'driver') then
    insert into public.tmg_records (col, id, data) values (new.col || '_ops', new.id, new.data - public.tmg_money_keys(new.col))
      on conflict (col, id) do update set data = excluded.data where public.tmg_records.data is distinct from excluded.data;
  end if;
  -- Lương chuyến: tách riêng cho đúng tài xế của đơn (không nằm trong order_lite vì người chạy cùng xe đọc được)
  if new.col = 'order' then
    wid := case when not (new.data ? '_deleted') and coalesce(new.data->>'driver_id', '') <> '' and coalesce(new.data->>'trip_wage', '') ~ '^[0-9]+(\.[0-9]+)?$' and (new.data->>'trip_wage')::numeric > 0
      then new.id || ':' || (new.data->>'driver_id') end;
    update public.tmg_records w set data = w.data || jsonb_build_object('_deleted', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'))
      where w.col = 'wage_lite' and w.data->>'order_id' = new.id and w.id is distinct from wid and not (w.data ? '_deleted');
    if wid is not null then
      insert into public.tmg_records (col, id, data) values ('wage_lite', wid, jsonb_build_object('order_id', new.id, 'driver_id', new.data->>'driver_id', 'amount', (new.data->>'trip_wage')::numeric,
          'status', new.data->>'status', 'date', coalesce(nullif(new.data->>'drop_date', ''), new.data->>'pickup_date')))
        on conflict (col, id) do update set data = excluded.data where public.tmg_records.data is distinct from excluded.data;
    end if;
  end if;
  if new.col = 'route' and public.tmg_role() = 'driver' and jsonb_typeof(new.data->'order_ids') = 'array' then
    -- Tài xế tiếp nhận đơn (tạo chuyến cho đơn văn phòng vừa giao)
    if tg_op = 'INSERT' then
      update public.tmg_records o set data = o.data || jsonb_build_object('status', case new.data->>'status' when 'Đang chạy' then 'Đang vận chuyển' when 'Hoàn thành' then 'Hoàn thành' else 'Chờ nhận hàng' end, 'driver_id', coalesce(nullif(o.data->>'driver_id', ''), public.tmg_driver()), 'accepted_by', public.tmg_driver_name(),
          'accepted_at', left(coalesce(new.data->>'created_at', ''), 16), 'updated_at', coalesce(new.data->'created_at', '""'::jsonb), 'updated_by', coalesce(new.data->'created_by', '""'::jsonb))
        where o.col = 'order' and new.data->'order_ids' ? o.id and o.data->>'vehicle_id' = new.data->>'vehicle_id' and o.data->>'status' = 'Chờ tài xế xác nhận';
    end if;
    -- Tài xế báo số container: chỉ điền khi đơn chưa có số, hoặc sửa lại số do chính tài xế báo
    if coalesce(new.data->>'cont_no', '') <> '' and new.data->>'cont_no' is distinct from old.data->>'cont_no' and jsonb_array_length(new.data->'order_ids') = 1 then
      update public.tmg_records o set data = o.data || jsonb_build_object('order_no', new.data->'cont_no', 'updated_at', coalesce(new.data->'updated_at', '""'::jsonb), 'updated_by', coalesce(new.data->'updated_by', '""'::jsonb))
        where o.col = 'order' and new.data->'order_ids' ? o.id and o.data->>'vehicle_id' = new.data->>'vehicle_id'
          and (coalesce(o.data->>'order_no', '') = '' or o.data->>'order_no' = old.data->>'cont_no');
    end if;
  end if;
  -- Số seal tài xế báo (đọc từ phiếu EIR): điền khi đơn chưa có, hoặc sửa lại số do chính tài xế báo
  if new.col = 'route' and public.tmg_role() = 'driver' and tg_op = 'UPDATE' and coalesce(new.data->>'seal_no', '') <> '' and new.data->>'seal_no' is distinct from old.data->>'seal_no'
     and jsonb_typeof(new.data->'order_ids') = 'array' and jsonb_array_length(new.data->'order_ids') = 1 then
    update public.tmg_records o set data = o.data || jsonb_build_object('seal_no', new.data->'seal_no', 'updated_at', coalesce(new.data->'updated_at', '""'::jsonb), 'updated_by', coalesce(new.data->'updated_by', '""'::jsonb))
      where o.col = 'order' and new.data->'order_ids' ? o.id and o.data->>'vehicle_id' = new.data->>'vehicle_id'
        and (coalesce(o.data->>'seal_no', '') = '' or o.data->>'seal_no' = old.data->>'seal_no');
  end if;
  -- Tài xế bắt đầu / hoàn thành chuyến -> máy chủ cập nhật các đơn trong chuyến (tài xế không ghi trực tiếp vào đơn hàng)
  if new.col = 'route' and public.tmg_role() = 'driver' and tg_op = 'UPDATE' and new.data->>'status' in ('Đang chạy', 'Hoàn thành')
     and new.data->>'status' is distinct from old.data->>'status' and jsonb_typeof(new.data->'order_ids') = 'array' then
    update public.tmg_records o set data = o.data
        || jsonb_build_object('status', case when new.data->>'status' = 'Hoàn thành' then 'Hoàn thành' else 'Đang vận chuyển' end,
             'updated_at', coalesce(new.data->'updated_at', '""'::jsonb), 'updated_by', coalesce(new.data->'updated_by', '""'::jsonb))
        || case when new.data->>'status' = 'Hoàn thành' and new.data ? 'drop_date' then jsonb_build_object('drop_date', new.data->'drop_date') else '{}'::jsonb end
      where o.col = 'order' and new.data->'order_ids' ? o.id and o.data->>'vehicle_id' = new.data->>'vehicle_id';
  end if;
  return null;
end $$;
drop trigger if exists tmg_after_write on public.tmg_records;
create trigger tmg_after_write after insert or update or delete on public.tmg_records for each row execute function public.tmg_after_write();
-- Điều vận chưa được cấp quyền lưu đơn hàng / hồ sơ tài xế qua hàm này (không đọc được bản gốc nên không ghi thẳng);
-- giá cước, lương đang có trên máy chủ được giữ nguyên (tmg_before_write)
create or replace function public.tmg_ops_write(p_rows jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.tmg_role(), '') <> 'dispatcher' then raise exception 'Không có quyền'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) x where coalesce(x->>'col', '') not in ('order', 'driver')) then raise exception 'Mục không hợp lệ'; end if;
  insert into public.tmg_records (col, id, data) select x->>'col', x->>'id', x->'data' from jsonb_array_elements(p_rows) x
    on conflict (col, id) do update set data = excluded.data;
end $$;

-- Tạo bản rút gọn cho các đơn đang có
select set_config('tmg.setup', '1', false);
insert into public.tmg_records (col, id, data) select col || '_ops', id, data - public.tmg_money_keys(col) from public.tmg_records where col in ('order', 'driver')
  on conflict (col, id) do update set data = excluded.data where public.tmg_records.data is distinct from excluded.data;
insert into public.tmg_records (col, id, data) select 'order_lite', id, public.tmg_order_brief(data) from public.tmg_records where col = 'order'
  on conflict (col, id) do update set data = excluded.data where public.tmg_records.data is distinct from excluded.data;
select set_config('tmg.setup', '', false);

-- ---------- Tài khoản ----------
create or replace function public._tmg_new_auth_user(p_email text, p_password text) returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare uid uuid := gen_random_uuid(); em text := lower(trim(p_email));
begin
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email không hợp lệ: %', p_email; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Mật khẩu / PIN tối thiểu 6 ký tự'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'Email đã có tài khoản: %', em; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  return uid;
end $$;
revoke all on function public._tmg_new_auth_user(text, text) from public, anon, authenticated;

-- PIN tài xế: ít nhất 6 số, không dùng dãy quá dễ đoán. Văn phòng: ít nhất 8 ký tự
create or replace function public._tmg_check_password(p_role text, p_password text) returns void language plpgsql immutable set search_path = public as $$
begin
  if p_role = 'driver' then
    if length(coalesce(p_password, '')) < 6 then raise exception 'PIN tối thiểu 6 số'; end if;
    if p_password ~ '^(.)\1+$' or strpos('01234567890', p_password) > 0 or strpos('09876543210', p_password) > 0 or p_password in ('123123', '112233', '121212') then raise exception 'PIN này quá dễ đoán, hãy chọn số khác'; end if;
  elsif length(coalesce(p_password, '')) < 8 then raise exception 'Mật khẩu tối thiểu 8 ký tự'; end if;
end $$;
revoke all on function public._tmg_check_password(text, text) from public, anon, authenticated;

create or replace function public.tmg_status() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', true, 'version', 11,
    'has_admin', exists (select 1 from public.tmg_profiles where role = 'admin'),
    'role', p.role, 'name', p.name, 'driver_id', p.driver_id, 'email', p.email, 'can_price', public.tmg_can_price())
  from (select 1) x left join public.tmg_profiles p on p.user_id = auth.uid()
$$;

-- Tạo quản trị viên đầu tiên (chỉ chạy được khi hệ thống chưa có quản trị viên nào)
create or replace function public.tmg_bootstrap_admin(p_email text, p_password text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  perform pg_advisory_xact_lock(712001);
  if exists (select 1 from public.tmg_profiles where role = 'admin') then raise exception 'Hệ thống đã có quản trị viên'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Mật khẩu quản trị tối thiểu 8 ký tự'; end if;
  uid := public._tmg_new_auth_user(p_email, p_password);
  insert into public.tmg_profiles (user_id, email, name, role) values (uid, lower(trim(p_email)), p_name, 'admin');
  return uid;
end $$;

create or replace function public.tmg_create_user(p_email text, p_password text, p_name text, p_role text, p_driver_id text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if coalesce(public.tmg_role(), '') not in ('admin', 'dispatcher') then raise exception 'Chỉ quản trị viên được tạo tài khoản'; end if;
  -- Điều vận: chỉ cấp tài khoản cho tài xế có hồ sơ, đúng số điện thoại trong hồ sơ. Không tạo được tài khoản văn phòng
  if public.tmg_role() = 'dispatcher' then
    if p_role is distinct from 'driver' then raise exception 'Điều vận chỉ được tạo tài khoản tài xế'; end if;
    if not exists (select 1 from public.tmg_records where col = 'driver' and id = p_driver_id and not (data ? '_deleted')
        and lower(trim(p_email)) = 'tx' || regexp_replace(coalesce(data->>'phone', ''), '\D', '', 'g') || '@taixe.tmgtms.vn' and coalesce(data->>'phone', '') ~ '\d') then raise exception 'Không thấy hồ sơ tài xế, hoặc số điện thoại không khớp hồ sơ'; end if;
  end if;
  if p_role not in ('admin', 'accountant', 'dispatcher', 'driver') then raise exception 'Vai trò không hợp lệ'; end if;
  if p_role = 'driver' and coalesce(p_driver_id, '') = '' then raise exception 'Thiếu tài xế'; end if;
  if p_role = 'driver' and exists (select 1 from public.tmg_profiles where driver_id = p_driver_id) then raise exception 'Tài xế này đã có tài khoản'; end if;
  perform public._tmg_check_password(p_role, p_password);
  uid := public._tmg_new_auth_user(p_email, p_password);
  insert into public.tmg_profiles (user_id, email, name, role, driver_id) values (uid, lower(trim(p_email)), p_name, p_role, nullif(p_driver_id, ''));
  return uid;
end $$;

create or replace function public.tmg_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if auth.uid() is null or p_user is distinct from auth.uid() and coalesce(public.tmg_role(), '') <> 'admin' then raise exception 'Không có quyền'; end if;
  perform public._tmg_check_password((select role from public.tmg_profiles where user_id = p_user), p_password);
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_user;
end $$;

create or replace function public.tmg_set_price_perm(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.tmg_role(), '') <> 'admin' then raise exception 'Chỉ quản trị viên được cấp quyền'; end if;
  update public.tmg_profiles set can_price = coalesce(p_on, false) where user_id = p_user and role = 'dispatcher';
end $$;

create or replace function public.tmg_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if coalesce(public.tmg_role(), '') <> 'admin' then raise exception 'Chỉ quản trị viên được xoá tài khoản'; end if;
  if p_user = auth.uid() then raise exception 'Không thể tự xoá tài khoản đang dùng'; end if;
  delete from auth.users where id = p_user;
end $$;

create or replace function public.tmg_list_users() returns table (user_id uuid, email text, name text, role text, driver_id text, last_sign_in_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if coalesce(public.tmg_role(), '') not in ('admin', 'dispatcher') then raise exception 'Chỉ quản trị viên'; end if;
  -- Điều vận chỉ thấy tài khoản tài xế
  return query select p.user_id, p.email, p.name, p.role, p.driver_id, u.last_sign_in_at, p.created_at
    from public.tmg_profiles p join auth.users u on u.id = p.user_id where public.tmg_role() = 'admin' or p.role = 'driver' order by p.created_at;
end $$;

-- ---------- Số thứ tự mã chứng từ (không trùng giữa các máy) ----------
create or replace function public.tmg_reserve_many(p_cols text[], p_n int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text; res jsonb := '{}'; v bigint;
begin
  if public.tmg_role() is null then raise exception 'Chưa đăng nhập'; end if;
  foreach c in array p_cols loop
    insert into public.tmg_seq (col, n) values (c, p_n)
      on conflict (col) do update set n = public.tmg_seq.n + p_n returning n into v;
    res := res || jsonb_build_object(c, v - p_n + 1);
  end loop;
  return res;
end $$;

create or replace function public.tmg_seq_floor(p_vals jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v text;
begin
  if coalesce(public.tmg_role(), '') <> 'admin' then raise exception 'Chỉ quản trị viên'; end if;
  for k, v in select * from jsonb_each_text(p_vals) loop
    insert into public.tmg_seq (col, n) values (k, v::bigint) on conflict (col) do update set n = greatest(public.tmg_seq.n, excluded.n);
  end loop;
end $$;

-- Người chưa đăng nhập chỉ được gọi 2 hàm: xem trạng thái và tạo quản trị viên đầu tiên
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'tmg\_%' loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.tmg_before_write() from authenticated;
revoke execute on function public.tmg_after_write() from authenticated;
revoke execute on function public.tmg_set_password(uuid, text) from public, anon;
grant execute on function public.tmg_set_password(uuid, text) to authenticated;
grant execute on function public.tmg_status() to anon, authenticated;
grant execute on function public.tmg_bootstrap_admin(text, text, text) to anon, authenticated;

-- ---------- Ảnh chứng từ ----------
insert into storage.buckets (id, name, public) values ('tmg-files', 'tmg-files', false) on conflict (id) do nothing;
drop policy if exists "tmg files read" on storage.objects;
drop policy if exists "tmg files write" on storage.objects;
drop policy if exists "tmg files update" on storage.objects;
-- Văn phòng xem mọi ảnh. Tài xế: ảnh mình chụp, hoặc ảnh của phiếu mà tài xế được xem
create or replace function public.tmg_driver_can_see_file(p_name text) returns boolean language sql stable security definer set search_path = public as $$
  select public.tmg_role() = 'driver' and exists (select 1 from public.tmg_records r
    where r.col in ('cost_request', 'route_fuel', 'incident', 'repair_ticket', 'document', 'payment_voucher', 'route') and r.data->>'image' = 'idb:' || regexp_replace(p_name, '\.jpg$', '') and public.tmg_driver_can_read(r.col, r.id, r.data))
$$;
revoke execute on function public.tmg_driver_can_see_file(text) from public, anon;
grant execute on function public.tmg_driver_can_see_file(text) to authenticated;
create policy "tmg files read" on storage.objects for select to authenticated using (bucket_id = 'tmg-files' and (public.tmg_role() in ('admin', 'accountant', 'dispatcher') or (public.tmg_role() = 'driver' and (owner_id = auth.uid()::text or public.tmg_driver_can_see_file(name)))));
create policy "tmg files write" on storage.objects for insert to authenticated with check (bucket_id = 'tmg-files' and public.tmg_role() is not null);
create policy "tmg files update" on storage.objects for update to authenticated using (bucket_id = 'tmg-files' and (public.tmg_role() in ('admin', 'accountant', 'dispatcher') or (public.tmg_role() = 'driver' and owner_id = auth.uid()::text)));

-- ---------- Cập nhật tức thời giữa các máy ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tmg_records') then
    alter publication supabase_realtime add table public.tmg_records;
  end if;
end $$;

select public.tmg_status() as "Cài đặt xong — trạng thái";

