import { CurrencyCard } from "./currency-card";
import { PlatformForm } from "./platform-form";
import { MemberOrderCard } from "./member-order-card";
import { ProfitsMonthCard } from "./profits-month-card";

export default function SettingsProfilePage() {
  return (
    <div className="space-y-6">
      <CurrencyCard />
      <PlatformForm />
      <ProfitsMonthCard />
      <MemberOrderCard />
    </div>
  );
}
