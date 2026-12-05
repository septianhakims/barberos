import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ResetPasswordForm } from "@/components/auth/password-reset-forms";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  if (typeof token !== "string" || token.length < 20) {
    return (
      <>
        <AuthHeading
          eyebrow="Account recovery"
          title="Link not valid"
          description="This reset link is incomplete or has expired. Request a new one to continue."
        />
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Account recovery" title="Set a new password" />
      <ResetPasswordForm token={token} />
    </>
  );
}
