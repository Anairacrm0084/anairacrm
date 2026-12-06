import { Suspense } from "react";
import ExperienceBookingClient from "./ExperienceBookingClient";

export default function ExperienceBookingPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f4f7f4] px-4 py-8 text-slate-900">
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Loading experience booking…
          </div>
        </main>
      }
    >
      <ExperienceBookingClient />
    </Suspense>
  );
}
