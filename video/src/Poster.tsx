import React from "react";
import { Img, staticFile, useVideoConfig } from "remotion";
import { Caption } from "./components/Caption";
import { DarkBackdrop } from "./components/DarkBackdrop";
import { DeviceFrame, deviceHeight } from "./components/DeviceFrame";
import { LanimaLogo } from "./components/LanimaLogo";
import type { SceneProps } from "./components/Stage";
import { copy } from "./copy";
import { cimento, fonts, marker } from "./theme";

/**
 * The poster (section 1): the thumbnail (1920×1080) and GitHub's preview card (1280×640). The
 * logo, the opening sentence and the line under it on the left; the 3D atlas on an iPad and the home
 * screen on an iPhone on the right. Laid out on a 1920-wide canvas, then scaled to the still's size.
 */

const CANVAS_W = 1920;

const Shot: React.FC<{ src: string }> = ({ src }) => (
  <Img
    src={staticFile(src)}
    style={{
      width: "100%",
      height: "100%",
      objectFit: "cover",
      objectPosition: "top",
    }}
  />
);

export const Poster: React.FC<SceneProps> = ({ lang }) => {
  const { width, height } = useVideoConfig();
  const scale = width / CANVAS_W;
  const canvasH = height / scale;
  const ipadW = 940;
  const iphoneW = 250;
  const ipadH = deviceHeight("ipad", ipadW);
  const iphoneH = deviceHeight("iphone", iphoneW);
  return (
    <DarkBackdrop>
      <div
        style={{
          position: "absolute",
          width: CANVAS_W,
          height: canvasH,
          scale: String(scale),
          transformOrigin: "0 0",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 130,
            top: 0,
            bottom: 0,
            width: 740,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 48,
          }}
        >
          <LanimaLogo size={104} onDark />
          <Caption
            caption={copy[lang].colors}
            layout="landscape"
            from={-30}
            until={1_000}
            variant="title"
            onDark
            align="left"
            size={80}
          />
          <div
            style={{
              fontFamily: fonts.text,
              fontWeight: 600,
              fontSize: 26,
              letterSpacing: 5,
              textTransform: "uppercase",
              color: cimento[300],
            }}
          >
            {copy[lang].tagline.split(" · ").map((part, i, all) => (
              <React.Fragment key={part}>
                {part}
                {i < all.length - 1 && (
                  <span style={{ color: marker.amarelo }}> · </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 960,
            top: canvasH / 2 - ipadH / 2 - 30,
            rotate: "-3deg",
          }}
        >
          <DeviceFrame kind="ipad" width={ipadW}>
            <Shot src={`clips/${lang}/shots/07-atlas-ipad-femur.png`} />
          </DeviceFrame>
        </div>
        <div
          style={{
            position: "absolute",
            left: 880,
            top: canvasH / 2 - iphoneH / 2 + 110,
            rotate: "4deg",
          }}
        >
          <DeviceFrame kind="iphone" width={iphoneW}>
            <Shot src={`clips/${lang}/shots/09-inicio-iphone-inicio.png`} />
          </DeviceFrame>
        </div>
      </div>
    </DarkBackdrop>
  );
};
