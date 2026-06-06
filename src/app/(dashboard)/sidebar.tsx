"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  PiggyBank,
  Tags,
  BarChart3,
  Settings,
  Menu,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

const navItems = [
  { href: "/dashboard", label: "总览", icon: LayoutDashboard },
  { href: "/transactions", label: "流水", icon: ArrowLeftRight },
  { href: "/accounts", label: "账户", icon: Wallet },
  { href: "/budgets", label: "预算", icon: PiggyBank },
  { href: "/categories", label: "分类", icon: Tags },
  { href: "/reports", label: "报表", icon: BarChart3 },
  { href: "/settings", label: "设置", icon: Settings },
];

function SidebarContent({ pathname }: { pathname: string }) {
  return (
    <div className="flex h-full flex-col p-4">
      <Link
        href="/dashboard"
        className="mb-6 flex items-center gap-2.5 px-3"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-foreground text-background text-sm font-bold">
          F
        </div>
        <span className="text-base font-semibold tracking-tight">FinWise</span>
      </Link>
      <nav className="flex flex-col gap-0.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-secondary text-foreground font-semibold"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <Icon className="h-4.5 w-4.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border/50 pt-4">
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
        >
          <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          退出登录
        </button>
      </div>
    </div>
  );
}

export function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 border-r border-border/50 bg-sidebar md:block">
        <ScrollArea className="h-full">
          <SidebarContent pathname={pathname} />
        </ScrollArea>
      </aside>

      {/* Mobile sheet */}
      <Sheet>
        <SheetTrigger
          className="fixed left-4 top-3 z-50 flex items-center justify-center md:hidden"
        >
          <Menu className="h-5 w-5" />
        </SheetTrigger>
        <SheetContent side="left" className="w-56 p-0">
          <ScrollArea className="h-full">
            <SidebarContent pathname={pathname} />
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}
