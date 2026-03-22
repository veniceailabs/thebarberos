import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { BoardroomReschedule } from "@/components/dashboard/BoardroomReschedule";

export default function DashboardBoardroomPage() {
  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <BrandLogo showWordmark={false} size={54} className="mb-3" />
        <Link href="/dashboard" className="font-sans text-sm text-master-gold">
          Back to Dashboard
        </Link>
        <h1 className="mt-2 text-4xl">Boardroom</h1>
        <p className="mt-2 font-sans text-sm text-crisp-white/70">
          Team coordination for rescheduling and controlled client transfer approvals.
        </p>
        <div className="mt-6">
          <BoardroomReschedule />
        </div>
      </div>
    </main>
  );
}

