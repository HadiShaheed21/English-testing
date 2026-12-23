import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "English House AI | English Communication Assessment",
  description:
    "Speak Better. Grow Confidently. Have a natural conversation with Ajay Sir and receive your personalised English assessment.",
  icons: { icon: "/icon.png" },
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
