export function formatIDR(value: number): string { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value); }
export function parseIDR(value: string): number { const parsed = Number(value.replace(/[^0-9]/g, "")); return Number.isSafeInteger(parsed) ? parsed : 0; }
