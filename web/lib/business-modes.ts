export const BUSINESS_MODES = [
  { id: "warteg", label: "Warteg", group: "food" },
  { id: "kedai_kopi", label: "Kedai kopi", group: "food" },
  { id: "booth_makanan_minuman", label: "Booth makanan/minuman", group: "food" },
  { id: "angkringan", label: "Angkringan", group: "food" },
  { id: "barber", label: "Barber", group: "service" },
  { id: "salon", label: "Salon", group: "service" },
  { id: "steam_cuci_mobil_motor", label: "Steam cuci mobil/motor", group: "service" },
  { id: "sembako", label: "Sembako", group: "retail" },
  { id: "kosmetik", label: "Kosmetik", group: "retail" },
  { id: "petshop", label: "Petshop", group: "retail" },
  { id: "agen", label: "Agen", group: "retail" },
  { id: "toko", label: "Toko", group: "retail" },
] as const;

export type BusinessMode = (typeof BUSINESS_MODES)[number]["id"];

export const BUSINESS_MODE_LABELS: Record<BusinessMode, string> = Object.fromEntries(
  BUSINESS_MODES.map((mode) => [mode.id, mode.label]),
) as Record<BusinessMode, string>;

export function normalizeBusinessMode(value: string | null | undefined): BusinessMode {
  return BUSINESS_MODES.some((mode) => mode.id === value)
    ? (value as BusinessMode)
    : "warteg";
}

export function isFoodBusinessMode(mode: BusinessMode): boolean {
  return BUSINESS_MODES.find((item) => item.id === mode)?.group === "food";
}

export function isServiceBusinessMode(mode: BusinessMode): boolean {
  return BUSINESS_MODES.find((item) => item.id === mode)?.group === "service";
}
