import Link from "next/link";
import { redirect } from "next/navigation";

import { BrandLogo } from "@/components/BrandLogo";
import { resolveDashboard, resolveClientProfileFromRequest } from "@/lib/client-os";

export default async function ClientDashboardPage() {
  const profile = await resolveClientProfileFromRequest();
  if (!profile) redirect("/client/login");

  const config = resolveDashboard(profile);
  const actionFeed =
    profile.vertical === "barber"
      ? [
          "⚠️ 2:00 PM gap — fill now",
          "🔁 4 clients due — rebook",
          "💰 Upsell opportunity detected (+$120)",
        ]
      : profile.vertical === "wellness"
        ? [
            "⚠️ Session gap — fill now",
            "🔁 Clients due for follow-up",
            "💰 Package upgrade detected",
          ]
        : [
            "⚠️ Open booking window — fill now",
            "🔁 Guests due for confirmation",
            "💰 Add-on opportunity detected",
          ];

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <BrandLogo className="mb-4" />
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
              {config.brand} • {config.title}
            </div>
            <h1 className="mt-3 text-4xl sm:text-5xl">{config.hero}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-crisp-white/70">
              Logged in as {profile.businessName}. The system resolved your vertical, loaded the
              correct modules, and is ready to run the business logic behind the skin.
            </p>
          </div>
          <div className="rounded-3xl border border-master-gold/20 bg-master-gold/10 p-5 lg:min-w-[280px]">
            <div className="text-xs uppercase tracking-[0.2em] text-master-gold">Session</div>
            <div className="mt-2 text-2xl">{profile.businessName}</div>
            <div className="mt-2 text-sm text-crisp-white/70">{profile.email}</div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-crisp-white/65">
              <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/60 p-3">
                <div className="uppercase tracking-[0.16em] text-crisp-white/40">Vertical</div>
                <div className="mt-1 text-crisp-white">{profile.vertical}</div>
              </div>
              <div className="rounded-2xl border border-crisp-white/10 bg-obsidian/60 p-3">
                <div className="uppercase tracking-[0.16em] text-crisp-white/40">Brand</div>
                <div className="mt-1 text-crisp-white">{profile.brandName}</div>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-5">
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">Modules</div>
            <nav className="mt-4 space-y-2">
              {config.sidebar.map((item) => (
                <div
                  key={item}
                  className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 text-sm text-crisp-white/80"
                >
                  {item}
                </div>
              ))}
            </nav>
          </aside>

          <div className="space-y-4">
            <section className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
                    Action Feed
                  </div>
                  <h2 className="mt-1 text-2xl">The system is already working</h2>
                </div>
                <div className="rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 text-xs uppercase tracking-[0.18em] text-master-gold">
                  Auto-running
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {actionFeed.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 px-4 py-3 text-sm text-crisp-white"
                  >
                    {item}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                {config.primaryActions.map((action) => (
                  <Link
                    key={action}
                    href={profile.vertical === "barber" ? "/dashboard" : "/client/portal"}
                    className="rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 text-sm text-master-gold"
                  >
                    {action}
                  </Link>
                ))}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
                <div className="text-xs uppercase tracking-[0.2em] text-crisp-white/45">
                  Lifecycle
                </div>
                <div className="mt-2 text-lg">Login → resolve → render</div>
                <div className="mt-2 text-sm text-crisp-white/65">
                  The dashboard is injected from profile context, not duplicated as another app.
                </div>
              </div>
              <div className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
                <div className="text-xs uppercase tracking-[0.2em] text-crisp-white/45">
                  Features
                </div>
                <div className="mt-2 text-lg">{profile.features.length} enabled</div>
                <div className="mt-2 text-sm text-crisp-white/65">
                  {profile.features.join(" • ")}
                </div>
              </div>
              <div className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6">
                <div className="text-xs uppercase tracking-[0.2em] text-crisp-white/45">
                  Next Step
                </div>
                <div className="mt-2 text-lg">
                  {profile.vertical === "barber"
                    ? "Activate barber modules"
                    : "Launch vertical-specific modules"}
                </div>
                <div className="mt-2 text-sm text-crisp-white/65">
                  Same platform, different operating model.
                </div>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
