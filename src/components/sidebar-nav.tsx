
"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  ArrowRightLeft,
  BarChart3,
  Target,
  Settings,
  CalendarClock,
  Gift,
  CreditCard,
  Repeat,
  Sparkles,
  Barcode,
  Trophy,
  Landmark,
  Wallet,
} from "lucide-react";

const essentialItems = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/transactions", label: "Gastos Diários", icon: ArrowRightLeft },
  { href: "/bills", label: "Boletos", icon: Barcode },
  { href: "/budgets", label: "Orçamentos", icon: Target },
  { href: "/reports", label: "Relatórios", icon: BarChart3 },
];

const financeItems = [
  { href: "/fixed-income", label: "Ganhos Fixos", icon: CalendarClock },
  { href: "/extra-income", label: "Ganhos Extras", icon: Gift },
  { href: "/fixed-expenses", label: "Despesas Fixas", icon: Repeat },
  { href: "/installments", label: "Contas Parceladas", icon: CreditCard },
];

const planningItems = [
  { href: "/dreams", label: "Meus Sonhos", icon: Trophy },
  { href: "/analysis", label: "Análise Financeira", icon: Sparkles },
  { href: "/invest", label: "Investimentos", icon: Landmark },
];

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

function NavItemsList({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <>
      {items.map((item) => {
        const isActive = item.href === "/dashboard"
          ? pathname === item.href
          : pathname.startsWith(item.href);

        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              isActive={isActive}
              tooltip={item.label}
              className="rounded-full transition-all duration-200 ease-in-out font-medium tracking-tight"
            >
              <Link href={item.href}>
                <item.icon className="w-[18px] h-[18px]" />
                <span className="text-[15px]">{item.label}</span>
              </Link>
            </SidebarMenuButton>

          </SidebarMenuItem>
        );
      })}
    </>
  );
}

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-2 p-3 flex-1">
      {/* Visão Geral */}
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Visão Geral</SidebarGroupLabel>
        <SidebarMenu>
          <NavItemsList items={essentialItems} pathname={pathname} />
        </SidebarMenu>
      </SidebarGroup>

      {/* Contas */}
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Contas</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.startsWith("/banks")}
              tooltip="Minhas Contas"
              className="rounded-full transition-all duration-200 ease-in-out font-medium tracking-tight"
            >
              <Link href="/dashboard">
                <Wallet className="w-[18px] h-[18px]" />
                <span className="text-[15px]">Minhas Contas</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>

      {/* Finanças */}
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Finanças</SidebarGroupLabel>
        <SidebarMenu>
          <NavItemsList items={financeItems} pathname={pathname} />
        </SidebarMenu>
      </SidebarGroup>

      {/* Planejamento */}
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Planejamento</SidebarGroupLabel>
        <SidebarMenu>
          <NavItemsList items={planningItems} pathname={pathname} />
        </SidebarMenu>
      </SidebarGroup>

      {/* Sistema */}
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Sistema</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/settings"} tooltip="Configurações" className="rounded-full transition-all duration-200 ease-in-out font-medium tracking-tight">
              <Link href="/settings">
                <Settings className="w-[18px] h-[18px]" />
                <span className="text-[15px]">Configurações</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>

    </div>
  );
}
