import { Topbar } from "@/app/Topbar";
import { listOnboardings } from "@/lib/store";
import { googleAdsConfigured } from "@/lib/google-ads";
import { MCC_ID_DISPLAY } from "@/lib/config";
import AdminBoard from "./AdminBoard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const items = await listOnboardings();
  return (
    <div className="shell">
      <Topbar right={<a href="/" className="btn btn-ghost btn-sm" target="_blank">Voir le formulaire client ↗</a>} />
      <main className="main">
        <div className="container wide">
          <AdminBoard initial={items} googleAdsApi={googleAdsConfigured()} mccId={MCC_ID_DISPLAY} />
        </div>
      </main>
    </div>
  );
}
