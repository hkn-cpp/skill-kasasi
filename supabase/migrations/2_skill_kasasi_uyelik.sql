-- Üyelik: şifre tarayıcıdan çıkmaz. Tarayıcı şifreden iki anahtar türetir (PBKDF2):
-- biri giriş kanıtı (burada yalnızca özeti durur), diğeri kasa anahtarını şifreler (sarili).
create table public.skil_uyeler (
  ad text primary key check (ad ~ '^[a-z0-9_]{3,20}$'),
  kasa bytea not null unique references public.skil_kasalar(ozet) on delete cascade,
  giris bytea not null,
  sarili text not null check (length(sarili) < 300),
  hata int not null default 0,
  kilit timestamptz
);
alter table public.skil_uyeler enable row level security;
revoke all on public.skil_uyeler from anon, authenticated;

-- Kasa anahtarını bilen kişi üye olur; zaten üyeyse aynı adla şifresini yeniler.
create function public.skil_uye_ol(anahtar text, kullanici text, kanit text, sarili_anahtar text) returns text
language plpgsql security definer set search_path = '' as $$
declare o bytea := public.skil_ozet(anahtar); var_olan text;
begin
  if kanit is null or kanit !~ '^[0-9a-f]{64}$' or sarili_anahtar is null then raise exception 'gecersiz istek'; end if;
  if kullanici is null or kullanici !~ '^[a-z0-9_]{3,20}$' then raise exception 'gecersiz ad'; end if;
  perform 1 from public.skil_kasalar where ozet = o for update;
  if not found then raise exception 'kasa yok'; end if;
  select ad into var_olan from public.skil_uyeler where kasa = o;
  if var_olan is not null then
    if var_olan <> kullanici then raise exception 'ad degismez'; end if;
    update public.skil_uyeler set giris = sha256(convert_to(kanit, 'UTF8')), sarili = sarili_anahtar, hata = 0, kilit = null where kasa = o;
    return 'yenilendi';
  end if;
  insert into public.skil_uyeler(ad, kasa, giris, sarili)
    values (kullanici, o, sha256(convert_to(kanit, 'UTF8')), sarili_anahtar) on conflict (ad) do nothing;
  if not found then return 'ad dolu'; end if;
  return 'tamam';
end $$;

-- 10 yanlış denemeden sonra 15 dakika kilit.
create function public.skil_giris(kullanici text, kanit text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.skil_uyeler;
begin
  select * into u from public.skil_uyeler where ad = kullanici for update;
  if not found then return jsonb_build_object('durum', 'yanlis'); end if;
  if u.kilit > now() then return jsonb_build_object('durum', 'kilitli'); end if;
  if u.giris = sha256(convert_to(coalesce(kanit, ''), 'UTF8')) then
    update public.skil_uyeler set hata = 0, kilit = null where ad = u.ad;
    return jsonb_build_object('durum', 'tamam', 'sarili', u.sarili);
  end if;
  update public.skil_uyeler set hata = case when u.hata >= 9 then 0 else u.hata + 1 end,
    kilit = case when u.hata >= 9 then now() + interval '15 minutes' end where ad = u.ad;
  return jsonb_build_object('durum', 'yanlis');
end $$;

create function public.skil_uyeligim(anahtar text) returns text language sql stable security definer set search_path = '' as $$
  select ad from public.skil_uyeler where kasa = public.skil_ozet(anahtar);
$$;

revoke execute on function public.skil_uye_ol(text, text, text, text), public.skil_giris(text, text), public.skil_uyeligim(text) from public, authenticated;
grant execute on function public.skil_uye_ol(text, text, text, text), public.skil_giris(text, text), public.skil_uyeligim(text) to anon;
