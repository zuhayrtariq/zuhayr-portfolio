import type { Experience } from "./experience";
import { INK, sheet, siteFonts } from "./pen";

/** The size of the printed photo, and of the picture on it. It is as high as LinkedIn and Instagram show one. */
const PRINT = { wide: 1080, high: 1350, edge: 44, picture: 1130 };

/** Takes the photo and prints it on paper with a white edge, with a title under the picture. */
export const printPhoto = (room: Experience, title: string, address?: string) => {
  const { wide, high, edge, picture } = PRINT;
  const photo = room.photo(wide - 2 * edge, picture);
  const { canvas, pen } = sheet(wide, high);
  const { poster, plain } = siteFonts();
  pen.fillStyle = "#fffdf8";
  pen.fillRect(0, 0, wide, high);
  pen.drawImage(photo, edge, edge);
  const middle = (edge + picture + high) / 2;
  pen.textBaseline = "middle";
  pen.fillStyle = INK.deep;
  pen.font = `58px ${poster}`;
  pen.fillText(title, edge, middle);
  if (address) {
    pen.textAlign = "right";
    pen.font = `600 30px ${plain}`;
    pen.fillText(address, wide - edge, middle + 6);
  }
  return canvas;
};

/** The print as a file. */
export const fileOf = (canvas: HTMLCanvasElement, name: string) =>
  new Promise<File>((done, fail) => canvas.toBlob((blob) => (blob ? done(new File([blob], name, { type: "image/jpeg" })) : fail(new Error("no picture"))), "image/jpeg", 0.92));
