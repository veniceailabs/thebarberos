export function NexusValueProp() {
  return (
    <section className="rounded-3xl border border-crisp-white/10 bg-gradient-to-b from-crisp-white/5 to-transparent p-6 sm:p-8">
      <div className="inline-flex items-center gap-2 rounded-full border border-master-gold/30 bg-master-gold/10 px-4 py-2 font-sans text-xs text-master-gold">
        Powered by Going Digital · Barber OS
      </div>
      <h2 className="mt-4 text-3xl sm:text-4xl">
        The difference between running a barbershop and running a barber operation with systems.
      </h2>
      <p className="mt-4 max-w-3xl font-sans text-sm leading-7 text-crisp-white/75">
        Most barber shops are held hostage by their schedules. This platform flips the script so
        the schedule works for the owner, not the other way around.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-5">
          <h3 className="text-xl">1. Protects Time (5-Minute Clause)</h3>
          <ul className="mt-3 space-y-2 font-sans text-sm text-crisp-white/75">
            <li>
              Automatic enforcement: flags 5+ minute late arrivals, applies no-show logic,
              and alerts the waitlist.
            </li>
            <li>
              Zero confrontation: policy is enforced by the system while you preserve the
              client relationship.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-5">
          <h3 className="text-xl">2. Packs the Schedule (J-Curve Logic)</h3>
          <ul className="mt-3 space-y-2 font-sans text-sm text-crisp-white/75">
            <li>Eliminates wasted chair gaps and stacks appointments with intent.</li>
            <li>
              Expected result: 1-2 more clients per barber/day without longer hours.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-5">
          <h3 className="text-xl">3. Runs 24/7 Concierge (Seedlings)</h3>
          <ul className="mt-3 space-y-2 font-sans text-sm text-crisp-white/75">
            <li>
              Handles onboarding, reminders, and profile intake (hair texture, chair preference,
              beverage).
            </li>
            <li>
              Builds VIP intelligence so every visit feels briefed, personal, and elite.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-5">
          <h3 className="text-xl">4. Manages Team Performance (Proctor HUD)</h3>
          <ul className="mt-3 space-y-2 font-sans text-sm text-crisp-white/75">
            <li>
              Real-time oversight of barber pacing, service timing, and floor efficiency.
            </li>
            <li>
              Automated splits and payout-ready commission math via configurable formulas.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-crisp-white/10 bg-obsidian/70 p-5 md:col-span-2">
          <h3 className="text-xl">5. Recovers Lost Revenue (Harvester Loop)</h3>
          <ul className="mt-3 space-y-2 font-sans text-sm text-crisp-white/75">
            <li>
              Rebook loop: nudges dormant clients with one-tap “Book The Usual” links at
              their preferred times.
            </li>
            <li>
              Product re-up logic: predicts depletion windows and offers pickup at next
              visit.
            </li>
          </ul>
        </article>
      </div>

    </section>
  );
}
