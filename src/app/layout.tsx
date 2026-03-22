import type { Metadata } from "next";
import Script from "next/script";
import { Fraunces, Manrope } from "next/font/google";
import { NexusGate } from "@/components/NexusGate";
import { TenantSkinProvider } from "@/components/TenantSkinProvider";
import { AppFooter } from "@/components/AppFooter";
import "./globals.css";

const heading = Fraunces({
  variable: "--font-heading",
  subsets: ["latin"],
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Barber OS | B.O.S.",
  description: "Barber OS is the barber-first booking and management platform for modern barbershops.",
  icons: {
    icon: "/hom-logo.svg",
    shortcut: "/hom-logo.svg",
    apple: "/hom-logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-obsidian text-crisp-white">
      <body className={`${heading.variable} ${body.variable} antialiased`}>
        <Script id="global-polyfill" strategy="beforeInteractive">
          {`if (typeof globalThis !== 'undefined' && typeof globalThis.global === 'undefined') { globalThis.global = globalThis; }`}
        </Script>
        <NexusGate>
          <TenantSkinProvider>
            {children}
            <AppFooter />
          </TenantSkinProvider>
        </NexusGate>
      </body>
    </html>
  );
}
