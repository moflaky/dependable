import { fetchJson } from "@/lib/http";

const OSV_QUERY = "https://api.osv.dev/v1/query";

export type Severity = "critical" | "high" | "moderate" | "low" | "unknown";

export interface Advisory {
  id: string;
  summary: string;
  severity: Severity;
  url: string;
}

interface OsvVuln {
  id: string;
  summary?: string;
  aliases?: string[];
  database_specific?: { severity?: string };
}

export interface OsvResponse {
  vulns?: OsvVuln[];
}

const SEVERITIES = new Set<Severity>(["critical", "high", "moderate", "low"]);
const SEVERITY_ORDER: Severity[] = ["critical", "high", "moderate", "low", "unknown"];

function severityOf(vuln: OsvVuln): Severity {
  const raw = vuln.database_specific?.severity?.toLowerCase() as Severity | undefined;
  return raw && SEVERITIES.has(raw) ? raw : "unknown";
}

/** Prefer the GitHub advisory ID: it has the most readable page. */
function advisoryUrl(vuln: OsvVuln): string {
  const ghsa = [vuln.id, ...(vuln.aliases ?? [])].find((id) => id.startsWith("GHSA-"));
  return ghsa
    ? `https://github.com/advisories/${ghsa}`
    : `https://osv.dev/vulnerability/${vuln.id}`;
}

export function toAdvisories(response: OsvResponse): Advisory[] {
  return (response.vulns ?? [])
    .map((vuln) => ({
      id: vuln.id,
      summary: vuln.summary ?? vuln.id,
      severity: severityOf(vuln),
      url: advisoryUrl(vuln),
    }))
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
}

/** Known advisories affecting one exact published version. */
export async function fetchAdvisories(name: string, version: string): Promise<Advisory[]> {
  const response = await fetchJson<OsvResponse>(OSV_QUERY, {
    method: "POST",
    body: { package: { name, ecosystem: "npm" }, version },
  });
  return toAdvisories(response);
}
