import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "MJAYTRADE", description: "MJAYTRADE — trade demo funds against live real market prices." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#060d1a" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
