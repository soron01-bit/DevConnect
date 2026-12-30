import type { Metadata } from "next";
import { Inter, Manrope, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DevConnect — The Power of Connection",
  description:
    "Sometimes, all it takes is one spark. Connect. Collaborate. Create.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} ${spaceGrotesk.variable} h-full light antialiased`}
    >
      <body className="min-h-full bg-[#070709] font-sans text-zinc-100 antialiased selection:bg-[#F5A623]/30 selection:text-[#FFF3DC]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
