import "./globals.css";
export const metadata = { title: "Epic Mystery Game Hunter" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
