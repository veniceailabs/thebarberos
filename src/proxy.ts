import { NextResponse, type NextRequest } from "next/server";

const RESERVED_PATHS = new Set([
  "api",
  "book",
  "dashboard",
  "client",
]);

const RESERVED_SUBDOMAINS = new Set(["www", "app", "api"]);

function inferSubdomainShop(hostHeader: string | null) {
  const host = (hostHeader || "").split(":")[0].toLowerCase();
  if (!host) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;
  const parts = host.split(".");
  if (parts.length < 3) return null;
  const sub = parts[0];
  if (!sub || RESERVED_SUBDOMAINS.has(sub)) return null;
  return sub;
}

export function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/robots") ||
    pathname.startsWith("/sitemap") ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0]?.toLowerCase() || null;
  const subdomainShop = inferSubdomainShop(req.headers.get("host"));

  const headers = new Headers(req.headers);

  // Path-style tenant routing: /:shopSlug/(...)
  if (
    first &&
    !RESERVED_PATHS.has(first) &&
    first !== "ops" &&
    first !== "admin"
  ) {
    const rewritten = req.nextUrl.clone();
    const stripped = `/${segments.slice(1).join("/")}` || "/";
    rewritten.pathname = stripped === "/" ? "/" : stripped.replace(/\/+$/, "");
    rewritten.searchParams.set("shop", first);

    headers.set("x-shop", first);

    const response = NextResponse.rewrite(rewritten, {
      request: { headers },
    });
    response.cookies.set("gd_shop", first, { path: "/", sameSite: "lax" });
    return response;
  }

  // Subdomain-style tenant routing: foo.gd.app
  if (subdomainShop) {
    headers.set("x-shop", subdomainShop);
    const response = NextResponse.next({ request: { headers } });
    response.cookies.set("gd_shop", subdomainShop, { path: "/", sameSite: "lax" });
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
