import screen from "../../../public/work/yip/screen.webp";
import button from "../../../public/work/yip/button.webp";
import cheezIt from "../../../public/work/yip/cheez-it.webp";
import field from "../../../public/work/yip/field.webp";
import paprika from "../../../public/work/yip/paprika.webp";
import simba from "../../../public/work/yip/simba.webp";
import stash from "../../../public/work/yip/stash.webp";
import { Block, k, Print, Slab, slabPhoto } from "@/components/slab/slab";
import type { Ref } from "react";
import { siApple, siGoogle } from "simple-icons";
import styles from "./descent.module.css";

/** The parts of the page that lift off it, placed where they sit in the 1600 by 1000 screenshot. */
const PIECES = [
  { src: stash, x: 854, y: 162, w: 257, h: 345, lift: 5 },
  { src: simba, x: 1113, y: 130, w: 257, h: 345, lift: 7.5 },
  { src: paprika, x: 854, y: 509, w: 257, h: 345, lift: 7.5 },
  { src: cheezIt, x: 1113, y: 477, w: 257, h: 345, lift: 5 },
  { src: field, x: 192, y: 532, w: 442, h: 64, lift: 3.5 },
  { src: button, x: 650, y: 534, w: 134, h: 60, lift: 5.5 },
];

const place = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => ({
  left: k(x / 16),
  top: k(y / 16),
  width: k(w / 16),
  height: k(h / 16),
});

const Logo = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: k(9), height: k(9) }}>
    <path d={path} />
  </svg>
);

const ORANGE: [string, string, string, string] = ["#E8651F", "#C24E12", "#A8420D", "#ffffff"];
const PINK: [string, string, string, string] = ["#F6A3D0", "#E27DB6", "#CF66A2", "#3B0F2B"];
const LILAC: [string, string, string, string] = ["#BFC0F7", "#9A9CE8", "#8587DA", "#1C2170"];
const VIOLET: [string, string, string, string] = ["#4650C4", "#3239A0", "#282E87", "#ffffff"];
const WHITE: [string, string, string, string] = ["#ffffff", "#DADDF6", "#C6CAEE", "#1C2170"];
const BLACK: [string, string, string, string] = ["#17181F", "#0A0B10", "#000000", "#ffffff"];

/** Yip in four slabs: the page itself, the way in, the service behind it, and the listings under everything. */
const Stack = ({
  slabs,
  camera,
  cameraRef,
}: {
  slabs: string[];
  camera: string;
  cameraRef: Ref<HTMLDivElement>;
}) => (
  <div className={styles.scene} aria-hidden="true">
    <div ref={cameraRef} className={styles.camera} style={{ transform: camera }}>
      <Slab
        name="The listings"
        transform={slabs[3]}
        colors={{ top: "#0B1440", south: "#1B2A7A", west: "#142061", spine: "#ffffff", dark: "#02051a" }}
        face={<canvas className={slabPhoto} />}
      />

      <Slab
        name="The API"
        transform={slabs[2]}
        colors={{ top: "#FFFBF1", south: "#F0E2C6", west: "#DFCDAA", spine: "#4A3A33", dark: "#a8854a" }}
      >
        <Block x={5} y={6} w={27} h={21} tall={8} colors={ORANGE}>
          Search
        </Block>
        <Block x={36} y={6} w={27} h={21} tall={4} colors={LILAC}>
          Matching
        </Block>
        <Block x={67} y={6} w={28} h={33} tall={11} colors={PINK}>
          Listings
        </Block>
        <Block x={5} y={31} w={18} h={25.5} tall={3.5} colors={PINK} size={2.6}>
          Map
        </Block>
        <Block x={27} y={31} w={36} h={25.5} tall={9.5} colors={VIOLET}>
          Messages
        </Block>
        <Block x={67} y={43} w={28} h={13.5} tall={5} colors={ORANGE} size={2.6}>
          Error alerts
        </Block>
      </Slab>

      <Slab
        name="Accounts"
        transform={slabs[1]}
        colors={{ top: "#3F47A8", south: "#2C3388", west: "#232973", spine: "#ffffff", dark: "#10144a" }}
      >
        <Block x={6} y={7} w={26} h={26} tall={7} colors={BLACK}>
          <Logo path={siApple.path} />
        </Block>
        <Block x={37} y={7} w={26} h={26} tall={7} colors={WHITE}>
          <Logo path={siGoogle.path} />
        </Block>
        <Block x={68} y={7} w={26} h={26} tall={7} colors={PINK}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ width: k(10), height: k(10) }}>
            <path d="M2 5h20v14H2z M2 6l10 8 10-8" />
          </svg>
        </Block>
        <Block x={6} y={39} w={26} h={16} tall={2.5} colors={LILAC} size={2.5}>
          Favourites
        </Block>
        <Block x={37} y={39} w={26} h={16} tall={2.5} colors={LILAC} size={2.5}>
          Messages
        </Block>
        <Block x={68} y={39} w={26} h={16} tall={2.5} colors={LILAC} size={2.5}>
          Applications
        </Block>
      </Slab>

      <Slab
        name="The website"
        transform={slabs[0]}
        colors={{ top: "#FFE5F2", south: "#F28DC4", west: "#DE72AE", spine: "#4A1637" }}
        face={
          <>
            <Print src={screen.src} priority />
            {PIECES.map(({ src, lift, ...box }) => (
              <div
                key={src.src}
                className={styles.cast}
                style={{ ...place(box), translate: `${k(lift * 0.14)} ${k(lift * 0.24)}` }}
              />
            ))}
          </>
        }
      >
        {PIECES.map(({ src, lift, ...box }) => (
          // eslint-disable-next-line @next/next/no-img-element -- already compressed, and placed by hand
          <img
            key={src.src}
            src={src.src}
            alt=""
            className={styles.piece}
            style={{ ...place(box), transform: `translateZ(${k(lift)})` }}
          />
        ))}
      </Slab>
    </div>
  </div>
);

export default Stack;
