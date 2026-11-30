"use client";

import { cn } from "@/lib/cn";
import { structuresOf, type Layer } from "@/lib/atlas/model";

/**
 * The Atlas in 2D (section 7.6: "on a weak device or without WebGL, 2D illustrations with the same
 * clickable points"): Lanima's own drawings, and every structure of the layer as a point. The
 * featured ones and the selected one keep their name beside the point.
 */
export function Stage2D({
  layer,
  selected,
  onSelect,
  labelled,
}: {
  layer: Layer;
  selected: string | null;
  onSelect: (id: string) => void;
  labelled: readonly string[];
}) {
  const wide = layer === "celulas" || layer === "tecidos";
  return (
    <div className="flex h-full w-full items-center justify-center px-4 pt-20 pb-12">
      <div className={cn("relative h-full max-h-full", wide ? "aspect-[2/1] max-w-full" : "aspect-[200/420]")}>
        <Illustration layer={layer} />
        {structuresOf(layer).map((s) => {
          const on = s.id === selected;
          const named = on || labelled.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              aria-label={named ? undefined : s.name}
              title={s.name}
              onClick={() => onSelect(s.id)}
              style={{ left: `${s.pin2d[0]}%`, top: `${s.pin2d[1]}%` }}
              className={cn(
                "absolute flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center",
                // On the body, a name goes left of its point (dot on the point), so it doesn't cover
                // the points to the right; on the wide drawings it sits centered over its point.
                named && !wide ? "min-w-0 -translate-x-[calc(100%-15px)]" : "-translate-x-1/2",
                named && "min-w-0",
              )}
            >
              {named ? (
                <span
                  className={cn(
                    "inline-flex h-9 items-center gap-2 rounded-full text-[13px] font-semibold whitespace-nowrap",
                    wide ? "pr-3.5 pl-2.5" : "flex-row-reverse pr-2.5 pl-3.5",
                    on ? "bg-[#F7E38A] text-[#1F2A33]" : "border border-white/20 bg-[#141B21]/75 text-[#ECEEED]",
                  )}
                >
                  <span aria-hidden className={cn("size-2.5 rounded-full", on ? "bg-[#1F2A33]" : "bg-[#F7E38A]")} />
                  {s.name}
                </span>
              ) : (
                <span aria-hidden className="size-3.5 rounded-full border-2 border-[#141B21] bg-[#F7E38A] shadow" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LINE = {
  fill: "none",
  stroke: "#9FB3C0",
  strokeWidth: 2.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Illustration({ layer }: { layer: Layer }) {
  if (layer === "celulas") return <NeuronDrawing />;
  if (layer === "tecidos") return <TissueDrawing />;
  return (
    <svg
      viewBox="0 0 200 420"
      className="h-full w-full"
      role="img"
      aria-label={layer === "ossos" ? "Esqueleto de frente" : "Músculos de frente"}
    >
      {layer === "musculos" && <BodyOutline />}
      <g opacity={layer === "musculos" ? 0.35 : 1}>
        <Skeleton />
      </g>
      {layer === "musculos" && <Muscles />}
    </svg>
  );
}

function BodyOutline() {
  return (
    <path
      {...LINE}
      stroke="#5F7686"
      d="M100 6c-14 0-24 12-24 28s10 30 24 30 24-14 24-30S114 6 100 6zM86 66l-30 14-14 92-8 80M114 66l30 14 14 92 8 80M70 84v116l6 200M130 84v116l-6 200M100 210v190"
    />
  );
}

function Skeleton() {
  return (
    <g {...LINE}>
      <ellipse cx="100" cy="34" rx="24" ry="28" fill="rgba(159,179,192,0.10)" />
      <path d="M86 56c4 8 24 8 28 0" />
      <path d="M100 62v18M76 84h48M100 80v120" />
      <path d="M80 100h40M78 118h44M78 136h44M80 154h40" />
      <path d="M128 92l12 12M72 92l-12 12" />
      <path d="M70 86l-22 92M48 178l-8 74M54 178l-2 74M130 86l22 92M152 178l8 74M146 178l2 74" />
      <path d="M72 200c10 18 46 18 56 0M80 206l-8 104M120 206l8 104" strokeWidth={4} />
      <circle cx="74" cy="312" r="6" />
      <circle cx="126" cy="312" r="6" />
      <path d="M74 320l-2 76M128 320l2 76M64 322l-2 74M138 322l2 74M60 398h20M120 398h20" />
    </g>
  );
}

function Muscles() {
  const m = { fill: "#C9726A", fillOpacity: 0.85, stroke: "#8C443E", strokeWidth: 1 } as const;
  return (
    <g>
      <path {...m} d="M90 62l-6 26 8 2zM110 62l6 26-8 2z" />
      <ellipse {...m} cx="60" cy="96" rx="14" ry="18" />
      <ellipse {...m} cx="140" cy="96" rx="14" ry="18" />
      <path {...m} d="M100 92c-14 0-26 4-28 22 8 10 22 10 28 4zM100 92c14 0 26 4 28 22-8 10-22 10-28 4z" />
      <ellipse {...m} cx="50" cy="140" rx="9" ry="28" />
      <ellipse {...m} cx="150" cy="140" rx="9" ry="28" />
      <rect {...m} x="88" y="128" width="24" height="68" rx="8" />
      <path {...m} d="M80 132l-8 50 14 14V132zM120 132l8 50-14 14V132z" />
      <ellipse {...m} cx="84" cy="258" rx="14" ry="46" />
      <ellipse {...m} cx="116" cy="258" rx="14" ry="46" />
      <path {...m} d="M72 212l30 96-6 2-30-90z" />
      <ellipse {...m} cx="80" cy="352" rx="7" ry="32" />
      <ellipse {...m} cx="120" cy="352" rx="7" ry="32" />
    </g>
  );
}

function NeuronDrawing() {
  return (
    <svg viewBox="0 0 400 200" className="h-full w-full" role="img" aria-label="Neurônio">
      <g {...LINE} stroke="#86B4D4" strokeWidth={3}>
        <path d="M100 84L60 56L30 36M60 56L40 70L18 72M100 100L56 124L34 150M56 124L30 120M110 76L104 40L112 18M110 108L102 150L110 178" />
        <path d="M138 92H362" strokeWidth={4} />
        <path d="M362 92l18-18M362 92l22-2M362 92l18 18" />
      </g>
      <circle cx="118" cy="92" r="26" fill="#9DC3DD" />
      <circle cx="122" cy="94" r="10" fill="#6E5A9E" />
      {[176, 220, 264, 308].map((x) => (
        <rect key={x} x={x} y="84" width="34" height="16" rx="8" fill="#E9E1CF" />
      ))}
      {[
        [380, 74],
        [384, 90],
        [380, 110],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="#D7C26A" />
      ))}
    </svg>
  );
}

function TissueDrawing() {
  const tile = (x: number, y: number, fill: string) => <rect x={x} y={y} width="112" height="70" rx="10" fill={fill} />;
  return (
    <svg viewBox="0 0 400 200" className="h-full w-full" role="img" aria-label="Seis tipos de tecido">
      {tile(16, 22, "#F2C4CE")}
      {tile(144, 22, "#F1E4C4")}
      {tile(272, 22, "#CFE3EE")}
      {tile(16, 108, "#E6DDC8")}
      {tile(144, 108, "#D98880")}
      {tile(272, 108, "#C8DCEA")}
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={i} x={24 + i * 20} y="30" width="16" height="22" rx="3" fill="#E59AAE" />
      ))}
      <path d="M156 50c30-12 60 12 90 0M156 70c30-10 60 10 90-2" fill="none" stroke="#D9B87A" strokeWidth="3" />
      {[
        [296, 48],
        [326, 66],
        [356, 46],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="8" fill="#7FA9C4" />
      ))}
      {[48, 88].map((x) => (
        <g key={x} fill="none" stroke="#B8A57E" strokeWidth="2.5">
          <circle cx={x} cy="143" r="6" />
          <circle cx={x} cy="143" r="12" />
          <circle cx={x} cy="143" r="18" />
        </g>
      ))}
      {[120, 132, 144, 156, 168].map((y) => (
        <rect key={y} x="152" y={y} width="96" height="8" rx="4" fill="#B5534C" />
      ))}
      <g fill="#6F9CC0" stroke="#6F9CC0" strokeWidth="2.5">
        <circle cx="300" cy="136" r="7" />
        <circle cx="346" cy="156" r="7" />
        <path d="M307 136h30M339 156h-30" fill="none" />
      </g>
    </svg>
  );
}
