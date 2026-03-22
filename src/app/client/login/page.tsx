"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { BrandLogo } from "@/components/BrandLogo";

export default function ClientLoginPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <main className="min-h-screen bg-obsidian px-5 py-10 text-crisp-white sm:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl items-center lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
        <section className="space-y-5">
          <BrandLogo />
          <div className="max-w-2xl">
            <div className="text-xs uppercase tracking-[0.24em] text-master-gold">
              One login. One platform.
            </div>
            <h1 className="mt-3 text-5xl leading-tight sm:text-6xl">
              Login once.
              <br />
              The system becomes your business.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-crisp-white/70">
              Enter your email and password, choose Barber, and the system auto-configures the
              rest.
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-crisp-white/10 bg-crisp-white/5 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.3)]">
          <div className="text-xs uppercase tracking-[0.2em] text-master-gold">Client Login</div>
          <h2 className="mt-2 text-3xl">Enter business identity</h2>
          <form
            className="mt-6 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPending(true);
              setError("");
              try {
                const fd = new FormData(e.currentTarget);
                const body = {
                  email: String(fd.get("email") || "").trim(),
                  password: String(fd.get("password") || "").trim(),
                  vertical: String(fd.get("vertical") || "barber"),
                };
                const res = await fetch("/api/client/login", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify(body),
                });
                const json = (await res.json()) as
                  | { ok: true; redirectTo: string }
                  | { ok: false; error?: string };
                if (!res.ok || !json.ok) {
                  setError(json.ok ? "Login failed" : json.error ?? "Login failed");
                  return;
                }
                router.push(json.redirectTo);
              } catch {
                setError("Login failed");
              } finally {
                setPending(false);
              }
            }}
          >
            <input
              name="email"
              type="email"
              required
              placeholder="Email"
              className="h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
            />
            <input
              name="password"
              type="password"
              required
              placeholder="Password"
              className="h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
            />
            <select
              name="vertical"
              className="h-11 w-full rounded-xl border border-crisp-white/10 bg-obsidian px-3 text-sm text-crisp-white"
              defaultValue="barber"
            >
              <option value="barber">Barber</option>
              <option value="wellness">Wellness</option>
              <option value="events">Events</option>
            </select>
            <button
              disabled={pending}
              className="h-11 w-full rounded-xl bg-master-gold px-5 text-sm font-semibold text-obsidian disabled:opacity-60"
            >
              {pending ? "Opening dashboard..." : "Open Client Dashboard"}
            </button>
          </form>
          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
          <p className="mt-4 text-xs leading-5 text-crisp-white/55">
            This creates a session profile and auto-configures the shop from your login details.
          </p>
        </section>
      </div>
    </main>
  );
}
