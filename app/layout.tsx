"use client";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/context/auth/AuthContex";
import { AppProvider } from "@/context/AppContext";
import { TenantProvider } from "@/context/TenantContext";
import { TenantGate } from "@/components/TenantGate";
import { ThemeProvider } from "@/context/ThemeProvider";
import { ThemeContextProvider } from "@/context/ThemeContext";
import { AssemblyProvider } from "@/app/(app)/assembly/AssemblyContext";
import { DesktopBridge } from "@/components/desktop/DesktopBridge";
import { Toaster } from "sileo";

// Dentro del proyecto y no desde Google: la app de escritorio se abre sin internet.
const fredoka = localFont({
  src: "./fonts/Fredoka.woff2",
  variable: "--font-fredoka",
  weight: "300 700",
});
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning={true}>
      <head>
        <title>Aqui Nace</title>
        <meta name="description" content="Aqui Nace - Sistema de Gestión" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
        <link rel="icon" href="/icon-512.png" type="image/png" sizes="512x512" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
      </head>
      <body
        className={`${fredoka.variable} ${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange={true}
          storageKey="unica-theme"
        >
          <ThemeContextProvider>
            {/* Primero se resuelve la asociación del dominio; sin ella no hay
                login ni módulos que mostrar. */}
            <TenantProvider>
              <TenantGate>
                <AuthProvider>
                  <AppProvider>
                    <AssemblyProvider>
                      {children}
                      <DesktopBridge />
                      <Toaster position="bottom-right" />
                    </AssemblyProvider>
                  </AppProvider>
                </AuthProvider>
              </TenantGate>
            </TenantProvider>
          </ThemeContextProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
