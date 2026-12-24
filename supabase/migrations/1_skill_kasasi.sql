-- Skill Kasası: tablolara doğrudan erişim yok, her şey anahtarla çalışan fonksiyonlardan geçer.
create table public.skil_kasalar (
  ozet bytea primary key,               -- sha256(kasa anahtarı); anahtarın kendisi saklanmaz
  veri jsonb not null,
  surum int not null default 1,
  guncellendi timestamptz not null default now()
);
create table public.skil_listeler (
  id text primary key,
  kasa bytea not null references public.skil_kasalar(ozet) on delete cascade,
  baslik text not null,
  ogeler jsonb not null,
  olusturuldu timestamptz not null default now()
);
create index skil_listeler_kasa_idx on public.skil_listeler(kasa);
alter table public.skil_kasalar enable row level security;
alter table public.skil_listeler enable row level security;
revoke all on public.skil_kasalar, public.skil_listeler from anon, authenticated;

create function public.skil_ozet(anahtar text) returns bytea language plpgsql immutable set search_path = '' as $$
begin
  if anahtar is null or anahtar !~ '^[A-Za-z0-9_-]{32}$' then raise exception 'gecersiz anahtar'; end if;
  return sha256(convert_to(anahtar, 'UTF8'));
end $$;

create function public.skil_oku(anahtar text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('veri', veri, 'surum', surum) from public.skil_kasalar where ozet = public.skil_ozet(anahtar);
$$;

create function public.skil_yaz(anahtar text, yeni jsonb, beklenen int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare o bytea := public.skil_ozet(anahtar); s int; k public.skil_kasalar;
begin
  if yeni is null or jsonb_typeof(yeni) <> 'object' or octet_length(yeni::text) > 600000 then raise exception 'kasa cok buyuk'; end if;
  -- Ortak veritabanını koru: bu uygulama en fazla ~100 MB kullanır.
  if pg_total_relation_size('public.skil_kasalar') > 100000000 then raise exception 'depo dolu'; end if;
  if beklenen = 0 then
    insert into public.skil_kasalar(ozet, veri) values (o, yeni) on conflict do nothing returning surum into s;
  else
    update public.skil_kasalar set veri = yeni, surum = surum + 1, guncellendi = now()
      where ozet = o and surum = beklenen returning surum into s;
  end if;
  if s is not null then return jsonb_build_object('tamam', true, 'surum', s); end if;
  select * into k from public.skil_kasalar where ozet = o;
  return jsonb_build_object('tamam', false, 'surum', coalesce(k.surum, 0), 'veri', k.veri);
end $$;

create function public.skil_kasa_sil(anahtar text) returns void language sql security definer set search_path = '' as $$
  delete from public.skil_kasalar where ozet = public.skil_ozet(anahtar);
$$;

create function public.skil_paylas(anahtar text, ad text, icerik jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare o bytea := public.skil_ozet(anahtar); yeni_id text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  if ad is null or length(trim(ad)) not between 1 and 80 then raise exception 'baslik gerekli'; end if;
  if icerik is null or jsonb_typeof(icerik) <> 'array' or octet_length(icerik::text) > 300000 then raise exception 'liste cok buyuk'; end if;
  if pg_total_relation_size('public.skil_listeler') > 50000000 then raise exception 'depo dolu'; end if;
  perform 1 from public.skil_kasalar where ozet = o for update;
  if not found then raise exception 'kasa yok'; end if;
  if (select count(*) from public.skil_listeler where kasa = o) >= 20 then raise exception 'en fazla 20 liste'; end if;
  insert into public.skil_listeler(id, kasa, baslik, ogeler) values (yeni_id, o, trim(ad), icerik);
  return yeni_id;
end $$;

create function public.skil_listelerim(anahtar text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'baslik', baslik, 'adet', jsonb_array_length(ogeler)) order by olusturuldu desc), '[]')
  from public.skil_listeler where kasa = public.skil_ozet(anahtar);
$$;

create function public.skil_paylasim_sil(anahtar text, liste text) returns void language sql security definer set search_path = '' as $$
  delete from public.skil_listeler where id = liste and kasa = public.skil_ozet(anahtar);
$$;

create function public.skil_liste(liste text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('baslik', baslik, 'ogeler', ogeler) from public.skil_listeler where id = liste;
$$;

revoke execute on function public.skil_ozet(text) from public, anon, authenticated;
revoke execute on function public.skil_oku(text), public.skil_yaz(text, jsonb, int), public.skil_kasa_sil(text),
  public.skil_paylas(text, text, jsonb), public.skil_listelerim(text), public.skil_paylasim_sil(text, text), public.skil_liste(text) from public, authenticated;
grant execute on function public.skil_oku(text), public.skil_yaz(text, jsonb, int), public.skil_kasa_sil(text),
  public.skil_paylas(text, text, jsonb), public.skil_listelerim(text), public.skil_paylasim_sil(text, text), public.skil_liste(text) to anon;
