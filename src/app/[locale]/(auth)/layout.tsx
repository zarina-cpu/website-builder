import { SiteHeader } from "@/components/common/site-header";
import { FadeIn } from "@/components/motion/fade-in";

export default function AuthLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <FadeIn className="w-full max-w-sm">{children}</FadeIn>
      </main>
    </>
  );
}
