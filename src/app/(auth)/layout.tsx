import Image from "next/image";
import { Logo } from "@/components/public/logo";

const AUTH_IMAGE =
  "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1400&q=75";

/** Split-screen shell for sign-in, sign-up and password recovery. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh flex-1 lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden lg:block">
        <Image src={AUTH_IMAGE} alt="" fill preload sizes="50vw" className="object-cover grayscale-[40%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-background/10" />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="max-w-md font-display text-4xl leading-tight text-foreground">
            &ldquo;A good haircut is a quiet kind of confidence.&rdquo;
          </p>
          <p className="eyebrow mt-6">BARBEROS · Jakarta</p>
        </div>
      </aside>

      <main id="main" className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{children}</div>
      </main>
    </div>
  );
}
