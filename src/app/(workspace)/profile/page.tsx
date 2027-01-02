import type { Metadata } from "next";
import { CareerProfileWorkspace } from "@/components/profile/CareerProfileWorkspace";

export const metadata: Metadata = { title: "Career Profile" };

export default function ProfilePage() {
  return <CareerProfileWorkspace />;
}
