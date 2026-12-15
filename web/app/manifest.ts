import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest { return { name: "KasirKita", short_name: "KasirKita", description: "Aplikasi kasir untuk berbagai jenis usaha", start_url: "/", display: "standalone", background_color: "#f5f7fb", theme_color: "#101828", icons: [] }; }
