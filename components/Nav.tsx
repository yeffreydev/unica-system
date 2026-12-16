"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, LayoutDashboard, Users, TrendingUp, BarChart3, PiggyBank, HandCoins, FileBarChart, Settings, ClipboardCheck, Wallet, FileSpreadsheet, Calculator, History, CalendarCheck2 } from "lucide-react";
import { cn } from "@/lib/utils";

const mainItems = [
  { title: "Dashboard", href: "/", icon: LayoutDashboard },
  // { title: "Puki Chat", href: "/chat", icon: MessageCircle },
  { title: "Asamblea", href: "/assembly", icon: Users },
  { title: "Historial", href: "/history", icon: History },
];

const reportsItems = [
  { title: "Asistencia", href: "/reports/attendance", icon: ClipboardCheck },
  { title: "Ahorros", href: "/reports/savings", icon: PiggyBank },
  { title: "Prestamos", href: "/reports/loans", icon: HandCoins },
  { title: "Cuotas", href: "/reports/loans/installments", icon: CalendarCheck2 },
  { title: "Acciones", href: "/reports/stocks", icon: BarChart3 },
  { title: "Otros Movimientos", href: "/reports/other-movements", icon: FileSpreadsheet },
  { title: "Utilidades", href: "/reports/dividends", icon: Wallet },
  { title: "Ingresos y Egresos", href: "/reports/movements", icon: TrendingUp },
  { title: "Cuadre de Caja", href: "/reports/cash-count", icon: Calculator },
]

const otherItems = [
  // { title: "Documentos", href: "/docs" },
  // { title: "Asistencia", href: "/attendance" },
  { title: "Usuarios", href: "/users", icon: Users },
  { title: "Ajustes", href: "/settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [reportsOpen, setReportsOpen] = useState(() => pathname.startsWith("/reports"));

  const allHrefs = [...mainItems, ...reportsItems, ...otherItems].map((i) => i.href);
  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    if (!pathname.startsWith(path)) return false;
    // Si otro ítem más específico también coincide (p. ej. /reports/loans/installments), gana ese.
    return !allHrefs.some((h) => h !== path && h.startsWith(path) && pathname.startsWith(h));
  };

  const customNavClass = "group mb-0.5 flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98]";
  const activeClass = "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_22px_-12px_hsl(var(--primary)/0.8)]";
  const inactiveClass = "text-muted-foreground hover:translate-x-0.5 hover:bg-accent hover:text-accent-foreground";

  return (
    <nav className="flex flex-col space-y-1">
      {mainItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            customNavClass,
            isActive(item.href) ? activeClass : inactiveClass
          )}
        >
          <item.icon className={cn("mr-3 h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110", isActive(item.href) ? "text-primary-foreground" : "text-muted-foreground/60 group-hover:text-accent-foreground")} />
          {item.title}
        </Link>
      ))}

      <div className="pt-4">
        <div className="px-3 mb-1.5">
          <p className="text-xs font-medium text-muted-foreground">Finanzas</p>
        </div>
        
        {/* Reportes Section */}
        <div className="mb-2">
          <button
            onClick={() => setReportsOpen(!reportsOpen)}
            className={cn(
              customNavClass,
              "w-full justify-between",
              reportsOpen ? "text-foreground bg-accent" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <div className="flex items-center">
              <FileBarChart className="mr-3 h-[18px] w-[18px]" />
              <span>Reportes</span>
            </div>
            <ChevronDown className={cn("w-4 h-4 transition-transform duration-300", reportsOpen ? "rotate-180" : "")} />
          </button>
          
          <div className={cn(
            "grid pl-4 transition-all duration-300 ease-out",
            reportsOpen ? "mt-1 grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
          )}>
            <div className="min-h-0 overflow-hidden border-l border-border/70 pl-2">
            {reportsItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-0.5 flex items-center rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200",
                  isActive(item.href) ? "text-primary font-semibold bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                )}
              >
                <item.icon className="mr-2 h-4 w-4" />
                {item.title}
              </Link>
            ))}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-3 mt-1 border-t border-border/40">
        <div className="px-3 mb-1.5 mt-2">
          <p className="text-xs font-medium text-muted-foreground">Sistema</p>
        </div>
        {otherItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              customNavClass,
              isActive(item.href) ? activeClass : inactiveClass
            )}
          >
            <item.icon className={cn("mr-3 h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110", isActive(item.href) ? "text-primary-foreground" : "text-muted-foreground/60 group-hover:text-accent-foreground")} />
            {item.title}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export default function Nav() {
  return (
    <div className="flex flex-col h-full">
      <AppSidebar />
    </div>
  );
}