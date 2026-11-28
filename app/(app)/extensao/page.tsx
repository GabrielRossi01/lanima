import type { Metadata } from "next";
import { ExtensionView } from "@/features/extension/extension-view";

export const metadata: Metadata = { title: "Extensão" };

export default function Page() {
  return <ExtensionView />;
}
