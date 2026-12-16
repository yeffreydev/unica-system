import { Metadata } from "next";

import { SidebarNav } from "./side-navbar";

export const metadata: Metadata = {
  title: "Ajustes",
  description: "Configuración de la asociación",
};

const sidebarNavItems = [
  {
    title: "Plataforma",
    href: "/settings/platform/",
  },
  {
    title: "Asamblea",
    href: "/settings/assembly/",
  },
  {
    title: "Cuenta de acceso",
    href: "/settings/account/",
  },
];

interface SettingsLayoutProps {
  children: React.ReactNode;
}

export default function SettingsLayout({ children }: SettingsLayoutProps) {
  return (
    <>
      <div className="space-y-6 pb-16">
        <h1 className="text-3xl font-semibold tracking-tight">Ajustes</h1>
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
          <aside className="lg:w-56 lg:shrink-0">
            <SidebarNav items={sidebarNavItems} />
          </aside>
          <div className="min-w-0 flex-1 lg:max-w-2xl">{children}</div>
        </div>
      </div>
    </>
  );
}
