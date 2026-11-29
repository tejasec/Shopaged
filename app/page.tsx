import Dashboard from "@/components/Dashboard";
import { todayISO } from "@/lib/date";
import { buildSampleStores } from "@/lib/sample-data";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const today = todayISO();
  const stores = buildSampleStores(today);
  return <Dashboard initialStores={stores} today={today} />;
}
