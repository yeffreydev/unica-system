"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck2, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/reports/loans", label: "Resumen mensual", icon: LayoutGrid, exact: true },
  { href: "/reports/loans/installments", label: "Cuotas", icon: CalendarCheck2, exact: false },
];

export default function LoansReportLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname().replace(/\/$/, "");
  return (
    <div>
      <div className="mb-5">
        <nav className="inline-flex items-center gap-1 rounded-xl bg-muted p-1">
          {TABS.map((t) => {
            const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-card text-primary shadow-soft"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </div>
  );
}
