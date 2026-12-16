"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

interface SidebarNavProps extends React.HTMLAttributes<HTMLElement> {
  items: {
    href: string;
    title: string;
  }[];
}

export function SidebarNav({ className, items, ...props }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        "flex gap-1 overflow-x-auto rounded-2xl bg-muted p-1 lg:flex-col lg:bg-transparent lg:p-0",
        className
      )}
      {...props}
    >
      {items.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex-1 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-center text-sm font-medium transition-all duration-200 active:scale-[0.98] lg:text-left",
              isActive
                ? "bg-card text-primary shadow-soft lg:bg-primary/10 lg:shadow-none"
                : "text-muted-foreground hover:text-foreground lg:hover:translate-x-0.5 lg:hover:bg-accent"
            )}
          >
            {item.title}
          </Link>
        );
      })}
    </nav>
  );
}
