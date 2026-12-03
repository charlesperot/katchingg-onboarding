import { AGENCY_NAME } from "@/lib/config";

export function Topbar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-dot" />
        {AGENCY_NAME}
      </div>
      <div>{right}</div>
    </header>
  );
}
