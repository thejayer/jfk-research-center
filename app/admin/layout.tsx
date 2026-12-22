import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/admin",
  title: "Admin",
  description: "Restricted administrative area for the JFK Research Center.",
  index: false,
  follow: false,
});

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
