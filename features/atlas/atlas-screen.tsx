"use client";

import dynamic from "next/dynamic";

/**
 * The Atlas renders only in the browser: it asks the device whether it runs WebGL and what she
 * chose before (3D or 2D). Rendered on the server, that first answer would differ and flicker.
 */
const AtlasView = dynamic(() => import("./atlas-view"), {
  ssr: false,
  loading: () => (
    <div aria-busy className="flex flex-col gap-4">
      <div className="h-16 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
      <div className="h-[420px] animate-pulse rounded-[28px] bg-surface-alt motion-reduce:animate-none" />
    </div>
  ),
});

export function AtlasScreen() {
  return <AtlasView />;
}
