import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import {
  cimento,
  drawEasing,
  fonts,
  shadow,
  textEasing,
  white,
} from "../theme";

/** The helix, viewBox 0 0 24 24: two strands and three rungs, each its own path to draw. */
const STRANDS = ["M5 3c0 6 14 12 14 18", "M19 3c0 6-14 12-14 18"] as const;
const RUNGS = ["M8 6h8", "M10 12h4", "M8 18h8"] as const;
const NAME = "Lanima";

export interface LogoTiming {
  /** The square springs in (frames from the logo's start). */
  tile: number;
  /** Each strand starts drawing. */
  strands: readonly [number, number];
  /** Each rung appears (on the beat). */
  rungs: readonly [number, number, number];
  /** The first letter rises; the others follow 2 frames apart. */
  letters: number;
}

/** As in Marca-Animacao.html (lm-tile, lm-draw, lm-letter), at 30 fps. */
export const DEFAULT_TIMING: LogoTiming = {
  tile: 0,
  strands: [8, 11],
  rungs: [29, 31, 33],
  letters: 38,
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

interface LanimaLogoProps {
  /** The square's side, in px; the name and the gap scale with it. */
  size: number;
  /** White name on dark backgrounds; #1F2A33 on light ones. */
  onDark?: boolean;
  /** Without the name: the symbol alone. */
  symbolOnly?: boolean;
  /** Animate the opening (else: drawn at once). */
  timing?: LogoTiming;
}

/**
 * The official logo (section 2): the DNA helix in #DCE4EA, stroke 2, on a flat #2E404D square with
 * 22.37% corners, and "Lanima" in Fraunces 600 with −3.5% letter spacing.
 */
export const LanimaLogo: React.FC<LanimaLogoProps> = ({
  size,
  onDark = true,
  symbolOnly = false,
  timing,
}) => {
  const frame = useCurrentFrame();
  const t = timing;
  const drawn = (start: number, length: number) =>
    t
      ? interpolate(frame, [start, start + length], [1, 0], {
          ...clamp,
          easing: drawEasing,
        })
      : 0;
  const fontSize = size * 0.97;
  const gap = size * 0.26;
  // "Lanima" in Fraunces 600 at −3.5% spacing is about 3.44 font sizes wide. While only the symbol
  // shows, it stands in the middle; it slides aside as the letters rise.
  const nameWidth = fontSize * 3.44;
  const shift =
    t && !symbolOnly
      ? interpolate(
          frame,
          [t.letters - 8, t.letters + 10],
          [(gap + nameWidth) / 2, 0],
          {
            ...clamp,
            easing: textEasing,
          },
        )
      : 0;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap,
        translate: `${shift}px 0px`,
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: "22.37%",
          background: cimento[800],
          boxShadow: onDark
            ? shadow.tile
            : "0 1px 2px rgba(20,27,33,0.15), 0 18px 40px -16px rgba(20,27,33,0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          opacity: t
            ? interpolate(frame, [t.tile, t.tile + 10], [0, 1], clamp)
            : 1,
          scale: t
            ? interpolate(
                frame,
                [t.tile, t.tile + 10, t.tile + 16],
                [0.6, 1.04, 1],
                { ...clamp, easing: textEasing },
              )
            : 1,
        }}
      >
        <svg
          width={size * 0.59}
          height={size * 0.59}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cimento[100]}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {STRANDS.map((d, i) => (
            <path
              key={d}
              d={d}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={drawn(t?.strands[i] ?? 0, 20)}
            />
          ))}
          {RUNGS.map((d, i) => (
            <path
              key={d}
              d={d}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={drawn(t?.rungs[i] ?? 0, 7)}
            />
          ))}
        </svg>
      </div>
      {!symbolOnly && (
        <span
          aria-label={NAME}
          style={{
            fontFamily: fonts.display,
            fontWeight: 600,
            fontSize,
            lineHeight: 1,
            letterSpacing: `${-0.035 * fontSize}px`,
            color: onDark ? white : cimento[900],
            display: "inline-flex",
          }}
        >
          {NAME.split("").map((letter, i) => {
            const start = (t?.letters ?? 0) + i * 2;
            return (
              <span
                key={i}
                aria-hidden
                style={{
                  display: "inline-block",
                  opacity: t
                    ? interpolate(frame, [start, start + 13], [0, 1], {
                        ...clamp,
                        easing: textEasing,
                      })
                    : 1,
                  translate: t
                    ? `0px ${interpolate(frame, [start, start + 13], [fontSize * 0.11, 0], { ...clamp, easing: textEasing })}px`
                    : "0px 0px",
                }}
              >
                {letter}
              </span>
            );
          })}
        </span>
      )}
    </div>
  );
};
