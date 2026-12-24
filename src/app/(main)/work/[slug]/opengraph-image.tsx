import { CASES, getCase } from "@/constants/projects";
import { OG_SIZE } from "@/lib/og";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const alt = "A project by Zuhayr Tariq";
export const size = OG_SIZE;
export const contentType = "image/png";

export const generateStaticParams = () => CASES.map(({ slug }) => ({ slug }));

/**
 * next/og cannot read WOFF2 or variable fonts, so these are TrueType copies from Google Fonts with the Latin letters only.
 * They are kept here because a build would fail whenever Google could not be reached. Both have the SIL Open Font License.
 */
const font = (file: string) => readFile(path.join(process.cwd(), "assets/fonts", file));

/** The project in its own colours, on a laptop. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getCase((await params).slug)!;
  const byline = "by Zuhayr Tariq";
  const kind = project.kind.charAt(0).toUpperCase() + project.kind.slice(1);
  const [poster, text, picture] = await Promise.all([
    font("rakkas.ttf"),
    font("alegreya-sans-500.ttf"),
    // next/og cannot read WebP, so the still of the product on a laptop is turned into a PNG.
    project.image ? sharp(path.join(process.cwd(), "public/desk", `${project.slug}.webp`)).resize(900).png().toBuffer() : undefined,
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: "64px 72px",
          background: project.ground,
          color: project.text,
          fontFamily: "Text",
          fontWeight: 500,
          fontSize: 42,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: picture ? 390 : 1000 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "Poster", fontWeight: 400, fontSize: picture ? 92 : 112, lineHeight: 0.95 }}>{project.title}</div>
            <div style={{ marginTop: 28, lineHeight: 1.3 }}>{kind}</div>
          </div>
          <div>{byline}</div>
        </div>
        {picture && (
          // eslint-disable-next-line jsx-a11y/alt-text -- next/og draws plain HTML
          <img
            src={`data:image/png;base64,${picture.toString("base64")}`}
            width={800}
            height={597}
            style={{ position: "absolute", left: 460, top: 60 }}
          />
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Poster", data: poster, weight: 400, style: "normal" },
        { name: "Text", data: text, weight: 500, style: "normal" },
      ],
    }
  );
}
