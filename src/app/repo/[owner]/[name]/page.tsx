import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/container";
import { Message } from "@/components/message";
import { RepoReportView } from "@/components/repo/repo-report-view";
import { RepoSkeleton } from "@/components/repo/repo-skeleton";
import { SearchBox } from "@/components/search/search-box";
import { resolveRepoReport } from "@/lib/repo";

type Props = PageProps<"/repo/[owner]/[name]">;

const SEGMENT = /^[\w.-]{1,100}$/;

async function repoRef(params: Props["params"]) {
  const { owner, name } = await params;
  const ref = { owner: decodeURIComponent(owner), repo: decodeURIComponent(name) };
  return SEGMENT.test(ref.owner) && SEGMENT.test(ref.repo) ? ref : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ref = await repoRef(params);
  const slug = ref ? `${ref.owner}/${ref.repo}` : "Repository";
  return {
    title: `${slug} dependencies`,
    description: `Which of ${slug}'s npm dependencies need a closer look, and what to switch to.`,
  };
}

export default function RepoPage({ params }: Props) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<RepoSkeleton />}>
        <RepoReport params={params} />
      </Suspense>
    </Container>
  );
}

async function RepoReport({ params }: { params: Props["params"] }) {
  const ref = await repoRef(params);
  if (!ref) return <NotFound slug="that address" />;

  const slug = `${ref.owner}/${ref.repo}`;
  const result = await resolveRepoReport(ref);

  switch (result.status) {
    case "ok":
      if (result.report.manifest.manifests === 0) {
        return (
          <Message title={`No package.json in ${result.report.manifest.fullName}`}>
            <p>
              Repository reports read the npm dependencies in a repository&apos;s package.json
              files, and there isn&apos;t one at the root of this one.
            </p>
          </Message>
        );
      }
      return <RepoReportView report={result.report} />;
    case "not-found":
      return <NotFound slug={slug} />;
    case "rate-limited":
      return (
        <Message title="That's a lot of repositories">
          <p>
            Each report reads a repository from GitHub, so they&apos;re limited to a few every ten
            minutes. Reports already checked by anyone still open instantly. Try {slug} again in a
            few minutes.
          </p>
        </Message>
      );
    case "unavailable":
      return (
        <Message title="Couldn't reach GitHub">
          <p>GitHub didn&apos;t answer in time. Try again in a minute.</p>
        </Message>
      );
  }
}

function NotFound({ slug }: { slug: string }) {
  return (
    <Message title={`No public repository at ${slug}`}>
      <p>Check the owner and name, or paste the repository&apos;s GitHub URL:</p>
      <SearchBox size="md" placeholder="github.com/owner/repo" />
    </Message>
  );
}
