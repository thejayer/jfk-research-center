import type { Metadata } from "next";
import { ArchiveNotFound } from "@/components/layout/archive-not-found";
import { notFoundMetadata } from "@/lib/seo";

export const metadata: Metadata = notFoundMetadata();

export default function NotFound() {
  return <ArchiveNotFound />;
}
