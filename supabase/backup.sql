-- Sao lưu tự động mỗi đêm trên máy chủ (2 giờ sáng giờ Việt Nam), giữ 14 ngày gần nhất.
-- Cứu được khi xoá / sửa nhầm. KHÔNG thay được file tải về: bản sao nằm chung máy chủ với dữ liệu chính, không gồm ảnh và mật khẩu.
create schema if not exists tmg_backup;
revoke all on schema tmg_backup from public, anon, authenticated;
create table if not exists tmg_backup.daily (ngay date not null, col text not null, id text not null, data jsonb not null, updated_at timestamptz, primary key (ngay, col, id));
create table if not exists tmg_backup.daily_log (ngay date primary key, luc timestamptz not null default now(), so_ban_ghi int not null, ghi_chu text not null default '');
alter table tmg_backup.daily enable row level security;
alter table tmg_backup.daily_log enable row level security;
revoke all on tmg_backup.daily, tmg_backup.daily_log from public, anon, authenticated;

create or replace function tmg_backup.run_daily(p_day date default (now() at time zone 'Asia/Ho_Chi_Minh')::date) returns text language plpgsql set search_path = '' as $$
declare n int; truoc int; note text := '';
begin
  select so_ban_ghi into truoc from tmg_backup.daily_log where ngay < p_day order by ngay desc limit 1;
  delete from tmg_backup.daily where ngay = p_day;
  insert into tmg_backup.daily (ngay, col, id, data, updated_at) select p_day, col, id, data, updated_at from public.tmg_records;
  get diagnostics n = row_count;
  -- số thứ tự mã và danh sách tài khoản (không có mật khẩu)
  insert into tmg_backup.daily (ngay, col, id, data) select p_day, '#seq', col, to_jsonb(s) from public.tmg_seq s;
  insert into tmg_backup.daily (ngay, col, id, data) select p_day, '#tai_khoan', user_id::text, to_jsonb(p) from public.tmg_profiles p;
  -- Dữ liệu bỗng hụt quá nửa so với lần trước: có thể vừa bị xoá nhầm, nên giữ hết các bản cũ, không dọn
  if n < coalesce(truoc, 0) / 2 then note := 'Hụt dữ liệu so với lần trước (' || truoc || '), không dọn bản cũ';
  else
    delete from tmg_backup.daily where ngay not in (select ngay from tmg_backup.daily_log where ngay <> p_day order by ngay desc limit 13) and ngay <> p_day;
    delete from tmg_backup.daily_log l where l.ngay <> p_day and not exists (select 1 from tmg_backup.daily d where d.ngay = l.ngay);
  end if;
  insert into tmg_backup.daily_log (ngay, so_ban_ghi, ghi_chu) values (p_day, n, note)
    on conflict (ngay) do update set luc = now(), so_ban_ghi = excluded.so_ban_ghi, ghi_chu = excluded.ghi_chu;
  return p_day || ': ' || n || ' bản ghi ' || note;
end $$;
revoke all on function tmg_backup.run_daily(date) from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('tmg-sao-luu-moi-dem', '0 19 * * *', 'select tmg_backup.run_daily()'); -- 19:00 UTC = 02:00 Việt Nam
