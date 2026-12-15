import type { Metadata, Viewport } from "next";
import TcsAccountSync from "@/components/tcs-account-sync";
import "./globals.css";

export const metadata: Metadata = {
  title: "KasirKita | Kasir usaha yang praktis",
  description: "Kasir modern untuk warung makan, jasa, toko, dan usaha kebutuhan harian.",
  applicationName: "KasirKita",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#101828", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><TcsAccountSync/>{children}</body></html>;
}
