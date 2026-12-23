import { CASES, getCase } from "@/constants/projects";
import { loadGoogleFont, OG_SIZE } from "@/lib/og";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "A project by Zuhayr Tariq";
export const size = OG_SIZE;
export const contentType = "image/png";

export const generateStaticParams = () => CASES.map(({ slug }) => ({ slug }));

/** The project in its own colours, with its front page running off the corner. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getCase((await params).slug)!;
  const byline = "by Zuhayr Tariq";
  const kind = project.kind.charAt(0).toUpperCase() + project.kind.slice(1);
  const [wide, text, picture] = await Promise.all([
    loadGoogleFont("Special+Gothic+Expanded+One", project.title),
    loadGoogleFont("Special+Gothic", kind + byline),
    project.image ? readFile(path.join(process.cwd(), "public", project.image)) : undefined,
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
          fontSize: 38,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: picture ? 520 : 1000 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "Wide", fontSize: 80, lineHeight: 1, letterSpacing: "-0.02em" }}>{project.title}</div>
            <div style={{ marginTop: 28, lineHeight: 1.3 }}>{kind}</div>
          </div>
          <div>{byline}</div>
        </div>
        {picture && (
          // eslint-disable-next-line jsx-a11y/alt-text -- next/og draws plain HTML
          <img
            src={`data:image/jpeg;base64,${picture.toString("base64")}`}
            width={960}
            height={600}
            style={{ position: "absolute", left: 660, top: 130 }}
          />
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Wide", data: wide, weight: 400, style: "normal" },
        { name: "Text", data: text, weight: 400, style: "normal" },
      ],
    }
  );
}
