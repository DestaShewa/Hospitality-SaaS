import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const appTitle = 'Hospitality SaaS';
const appDescription =
  'Multi-tenant Hospitality SaaS platform for restaurants and cafes with bilingual English and Amharic QR menus.';

export const metadata: Metadata = {
  title: appTitle,
  description: appDescription,
  openGraph: {
    title: appTitle,
    description: appDescription,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: appTitle,
    description: appDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}
