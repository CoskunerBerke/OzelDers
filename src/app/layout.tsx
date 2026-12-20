import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "İngilizce Çalışma Defteri",
  description: "5. ve 6. sınıf etkileşimli İngilizce kelime, dilbilgisi ve okuma çalışmaları.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8F7F4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={jakarta.variable}>
      <body className="min-h-screen bg-[#F8F7F4] text-[#1C2422] antialiased selection:bg-[#D4EAEB] selection:text-[#0B4F52]">
        {children}
      </body>
    </html>
  );
}
