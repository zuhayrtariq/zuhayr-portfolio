import picture from "../../../public/work/yip/pippa.png";

/** The number of pets on Yip in the screenshot on the top slab. */
const PETS = 48_300;
export const COLUMNS = picture.width;

const INK = "#0B1440";
const COLORS = ["#FFF1E6", "#F0782B", "#5561D8", "#E27DB6"];

let loading: Promise<Uint8ClampedArray> | undefined;

/**
 * The picture the dots make, one pixel to a dot: red holds the size, green the colour.
 * It is drawn from the photograph of Pippa on Yip's front page.
 */
const load = () =>
  (loading ??= (async () => {
    const image = new Image();
    image.src = picture.src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext("2d", { colorSpace: "srgb", willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, picture.width, picture.height).data;
  })());

/** One dot for each pet, `pitch` pixels apart. */
export async function drawPets(canvas: HTMLCanvasElement, pitch: number) {
  const data = await load();
  canvas.width = COLUMNS * pitch;
  canvas.height = picture.height * pitch;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;
  context.fillStyle = INK;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const paths = COLORS.map(() => new Path2D());
  for (let pet = 0; pet < PETS; pet++) {
    const x = ((pet % COLUMNS) + 0.5) * pitch;
    const y = (Math.floor(pet / COLUMNS) + 0.5) * pitch;
    const radius = (data[pet * 4] / 255) * pitch * 0.5;
    const path = paths[Math.round(data[pet * 4 + 1] / 60)];
    path.moveTo(x + radius, y);
    path.arc(x, y, radius, 0, Math.PI * 2);
  }
  paths.forEach((path, index) => {
    context.fillStyle = COLORS[index];
    context.fill(path);
  });
}
