import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthHeading } from "@/components/auth/auth-heading";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/server/auth/session";
import { homeForRole, safeNextPath } from "@/lib/roles";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);

  const user = await getCurrentUser();
  if (user) redirect(homeForRole(user.role));

  const notice = params.reset === "1" ? "Password updated. Sign in with your new password." : null;
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <>
      <AuthHeading
        eyebrow="Welcome back"
        title="Sign in"
        description={next?.startsWith("/booking") ? "Sign in to confirm your booking." : "Manage your bookings and profile."}
      />
      <LoginForm next={next} notice={notice} />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to BARBEROS?{" "}
        <Link href={registerHref} className="text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
