import Chat from "@/components/chat/chat";
import SiteFooter from "@/components/site/site-footer";
import SiteHeader from "@/components/site/site-header";
import ZSite from "@/components/site/z-site";

export default function MainLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      <Chat />
      <ZSite />
    </>
  );
}
