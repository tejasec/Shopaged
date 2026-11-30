"use client";

import type { Store } from "@/lib/types";
import { AppShellChrome } from "./AppShellChrome";
import { ShopProvider, useOptionalShopContext } from "./ShopProvider";
import { OverviewView } from "./WorkspaceViews";

interface DashboardProps {
  initialStores: Store[];
  today: string;
}

export default function Dashboard({ initialStores, today }: DashboardProps) {
  const existingCtx = useOptionalShopContext();

  if (existingCtx) {
    return <OverviewView />;
  }

  return (
    <ShopProvider initialStores={initialStores} today={today}>
      <AppShellChrome>
        <OverviewView />
      </AppShellChrome>
    </ShopProvider>
  );
}
