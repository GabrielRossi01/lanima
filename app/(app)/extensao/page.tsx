import type { Metadata } from "next";
import { Suspense } from "react";
import { ExtensionView } from "@/features/extension/extension-view";

export const metadata: Metadata = { title: "Extensão" };

// ?projeto= and ?aba= (links from the search and Início) need a Suspense boundary on a static page.
export default function Page() {
  return (
    <Suspense>
      <ExtensionView />
    </Suspense>
  );
}
