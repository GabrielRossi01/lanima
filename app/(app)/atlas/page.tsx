import type { Metadata } from "next";
import { AtlasScreen } from "@/features/atlas/atlas-screen";

export const metadata: Metadata = { title: "Atlas 3D" };

export default function Page() {
  return <AtlasScreen />;
}
