import type { Metadata } from "next";
import { Container } from "@/components/container";
import { TrackedDashboard } from "@/components/tracking/tracked-dashboard";

export const metadata: Metadata = {
  title: "Tracked",
  description: "The packages and repositories you're keeping an eye on.",
};

export default function TrackedPage() {
  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-14">
      <header className="flex max-w-2xl flex-col gap-3">
        <p className="eyebrow">Your watchlist</p>
        <h1 className="font-serif text-[2.5rem] leading-none font-medium tracking-[-0.02em]">
          Tracked
        </h1>
        <p className="text-pretty text-muted">
          The packages and repositories you&apos;re keeping an eye on, and what changed since you
          last looked. The list lives in this browser only. No account, and nothing about you is
          stored on our side.
        </p>
      </header>
      <TrackedDashboard />
    </Container>
  );
}
