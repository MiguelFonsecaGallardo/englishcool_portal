import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Englishcool Academy by April Fonseca",
  description: "English classes portal with teacher availability calendar, reminders, and Y2K pastel teacher mode.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="y2k-bg min-h-screen text-slate-800 antialiased">{children}</body>
    </html>
  );
}
