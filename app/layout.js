import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
export const metadata = {
  title: "GapFinder AI · Study workspace",
  description: "Find what to revise next through source-grounded practice.",
};
export default function Layout({ children }) {
  return (
    <html lang="en" className={GeistSans.variable + " " + GeistMono.variable}>
      <body>{children}</body>
    </html>
  );
}
