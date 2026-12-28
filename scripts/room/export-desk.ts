import { Group, Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { createClosedLaptop, createLaptop, createPaints } from "../../src/lib/desk/parts";
import { createRoom } from "../../src/lib/desk/room";
import { createDesk } from "../../src/lib/desk/studio";

/** Gives everything a name that the Blender scripts can ask for, and materials the names of their paints. */
const label = (root: Object3D, name: string, paints: ReturnType<typeof createPaints>) => {
  root.name = name;
  let count = 0;
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const material = part.material as MeshStandardMaterial;
    const paint = Object.entries(paints).find(([, value]) => value === material)?.[0];
    if (paint) material.name = paint;
    else if (!material.name) material.name = `${name}-${material.type === "MeshBasicMaterial" ? "flat" : "picture"}-${count}`;
    part.name ||= `${name}.${count}`;
    count++;
  });
  return root;
};

const save = async () => {
  await document.fonts.load("100px Rakkas");
  const paints = createPaints();
  const desk = createDesk(paints);
  const room = createRoom(paints);
  const all = new Group();
  const names = ["table", "monitor-left", "monitor-right", "laptop-front", "laptop-side", "laptop-far", "keyboard", "mouse", "mini", "mug", "desk-lamp", "plant", "notebook", "photo", "desk-mat", "ring-light"];
  [...desk.group.children].forEach((part, index) => all.add(label(part, names[index], paints)));
  all.add(label(room.things.chair, "chair", paints), label(room.things.standard, "standing-lamp", paints), label(room.things.suitcase, "suitcase", paints), label(room.rug, "rug", paints));
  all.add(label(createLaptop(paints, 0).group, "laptop", paints), label(createClosedLaptop(paints), "laptop-closed", paints));
  const file = (await new GLTFExporter().parseAsync(all, { binary: true })) as ArrayBuffer;
  let text = "";
  const bytes = new Uint8Array(file);
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};

Object.assign(window, { save });
