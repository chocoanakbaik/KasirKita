alter table public.kk_businesses
  drop constraint if exists kk_businesses_business_mode_check;

alter table public.kk_businesses
  add constraint kk_businesses_business_mode_check
  check (business_mode in (
    'warteg',
    'kedai_kopi',
    'booth_makanan_minuman',
    'angkringan',
    'barber',
    'salon',
    'steam_cuci_mobil_motor',
    'sembako',
    'kosmetik',
    'petshop',
    'agen',
    'toko'
  ));
