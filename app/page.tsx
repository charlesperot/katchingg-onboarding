import Wizard from "./Wizard";
import { Topbar } from "./Topbar";
import { AGENCY_NAME, CREAS_SHARE_EMAIL } from "@/lib/config";
import { getOnboarding } from "@/lib/store";
import { tokenOk } from "@/lib/onboarding";
import type { OnboardingData } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ resume?: string; t?: string }> }) {
  const { resume, t } = await searchParams;
  let resumeData: { id: string; token: string; data: OnboardingData } | undefined;
  if (resume && t) {
    const o = await getOnboarding(resume);
    if (o && tokenOk(o.token, t)) resumeData = { id: o.id, token: o.token, data: o.data };
  }
  return (
    <div className="shell">
      <Topbar right={resumeData ? <span className="small muted">Modification de l'onboarding {resumeData.data.brandName}</span> : null} />
      <main className="main">
        <Wizard agencyName={AGENCY_NAME} creasShareEmail={CREAS_SHARE_EMAIL} resume={resumeData} />
      </main>
    </div>
  );
}
