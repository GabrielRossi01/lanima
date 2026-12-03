import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import type { Caption as CaptionCopy } from "../copy";
import {
  cimento,
  fonts,
  marker,
  textEasing,
  white,
  type Layout,
  type MarkerColor,
} from "../theme";

/**
 * A caption (section 4): at most 6 words, at least 48 px (16:9) or 64 px (9:16), with a maximum
 * width and balanced wrapping; its keyword gets the brand's marker stroke, sweeping in from the left
 * in 9 frames behind the word (section 5).
 */

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

interface CaptionProps {
  caption: CaptionCopy;
  layout: Layout;
  /** Frame (in the scene) when it comes in, and when it leaves. */
  from?: number;
  until: number;
  /** The marker's color (the subject's, or yellow). */
  color?: MarkerColor;
  /** On a dark background: white text. */
  onDark?: boolean;
  /** "title": the big Fraunces line of scenes 2 and 10, in the middle. */
  variant?: "caption" | "title";
  /** Left-aligned beside a picture (the poster); centered elsewhere. */
  align?: "center" | "left";
  /** The title's size, when the layout sets it (the poster). */
  size?: number;
}

/** The keyword's place in the text (the first match, any case). */
function split(text: string, keyword: string): [string, string, string] {
  const i = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (i < 0) return [text, "", ""];
  return [
    text.slice(0, i),
    text.slice(i, i + keyword.length),
    text.slice(i + keyword.length),
  ];
}

export const Caption: React.FC<CaptionProps> = ({
  caption,
  layout,
  from = 6,
  until,
  color = "amarelo",
  onDark = false,
  variant = "caption",
  align = "center",
  size,
}) => {
  const frame = useCurrentFrame();
  const portrait = layout === "portrait";
  const title = variant === "title";
  const base = title ? (portrait ? 96 : 100) : portrait ? 64 : 52;
  // Longer texts (Portuguese) step down, never under the minimum.
  const min = portrait ? 64 : 48;
  const maxChars = title ? (portrait ? 26 : 36) : portrait ? 26 : 44;
  const fontSize =
    size ??
    Math.max(
      min,
      Math.min(
        base,
        Math.round((base * maxChars) / Math.max(caption.text.length, maxChars)),
      ),
    );
  const [before, word, after] = split(caption.text, caption.highlight);
  const glued = /^\S*/.exec(after)![0];
  const rest = after.slice(glued.length);
  const sweep = interpolate(frame, [from + 8, from + 17], [0, 1], {
    ...clamp,
    easing: textEasing,
  });

  return (
    <div
      style={{
        maxWidth: portrait ? 920 : title ? 1500 : 1400,
        textAlign: align,
        textWrap: "balance",
        fontFamily: title ? fonts.display : fonts.text,
        fontWeight: title ? 600 : 700,
        fontSize,
        lineHeight: 1.18,
        letterSpacing: title
          ? `${-0.02 * fontSize}px`
          : `${-0.01 * fontSize}px`,
        color: onDark ? white : cimento[900],
        opacity: interpolate(
          frame,
          [from, from + 8, until - 6, until],
          [0, 1, 1, 0],
          clamp,
        ),
        translate: `0px ${interpolate(frame, [from, from + 10], [24, 0], { ...clamp, easing: textEasing })}px`,
      }}
    >
      {before}
      {/* The punctuation right after the word stays on its line. */}
      <span style={{ whiteSpace: "nowrap" }}>
        {word && (
          <span
            style={{
              position: "relative",
              display: "inline-block",
              whiteSpace: "nowrap",
            }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute",
                left: "-0.12em",
                right: "-0.12em",
                // On light pages a low stroke under the word; on dark ones the whole word, as a marker
                // on paper (the word turns dark on it).
                top: onDark ? "0.06em" : "0.52em",
                bottom: onDark ? "0.02em" : "0.04em",
                borderRadius: "0.12em",
                background: marker[color],
                transformOrigin: "left center",
                scale: `${sweep} 1`,
                zIndex: 0,
              }}
            />
            {/* On the dark page the marked word turns dark, as on paper. */}
            <span
              style={{
                position: "relative",
                zIndex: 1,
                color: onDark && sweep > 0.5 ? cimento[900] : undefined,
              }}
            >
              {word}
            </span>
          </span>
        )}
        {glued}
      </span>
      {rest}
    </div>
  );
};
