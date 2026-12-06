import type { Metadata } from "next";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { TrackedDashboard } from "@/components/tracking/tracked-dashboard";

export const metadata: Metadata = {
  title: "Tracked",
  description: "The packages and repositories you're keeping an eye on.",
};

export default function TrackedPage() {
  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-14">
      <PageHeader kicker="Your watchlist" title="Tracked">
        <p>
          The packages and repositories you&apos;re keeping an eye on, and what changed since you
          last looked. The list lives in this browser only. No account, and nothing about you is
          stored on our side.
        </p>
      </PageHeader>
      <TrackedDashboard />
    </Container>
  );
}
