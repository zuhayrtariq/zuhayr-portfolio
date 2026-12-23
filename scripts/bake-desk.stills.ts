import { Box3, Mesh, PerspectiveCamera, PlaneGeometry, ShadowMaterial } from "three";
import { createDeskScene, loadPicture } from "../src/components/desk/scene";
import { createStackScene } from "../src/components/play/stack-scene";
import type { Look } from "../src/constants/looks";
import { PILE } from "../src/constants/pile";
import { createLaptop, createPaints, show } from "../src/lib/desk/parts";
import { createStudio } from "../src/lib/desk/studio";

/** Draws the opening view at a fixed size, with the desk where desk.module.css expects it in the picture. */
const still = async (pictures: string[], unit: number, look: Look) => {
  const canvas = document.querySelector("canvas")!;
  const scene = await createDeskScene(canvas, pictures, { still: true, unit, look });
  scene.goTo(0, true);
};

/** A pile of laptops from the game, for the way into the Play page. */
const pile = () => {
  createStackScene(document.querySelector("canvas")!, {
    lids: PILE,
    onLand: () => {},
    onFall: () => {},
    pose: [[0, 0], [0.3, -0.1], [0.1, 0.25], [-0.35, 0.1], [-0.1, -0.2], [0.4, 0.1], [0.75, -0.15], [0.35, 0.2], [0.05, -0.1], [0.5, 0.15], [0.9, 0.05]],
  });
};

/** One product on a laptop, on its own, for the Work page and the product's own page. */
const product = async (picture: string) => {
  const canvas = document.querySelector("canvas")!;
  const { renderer, scene, sun } = createStudio(canvas, { reach: 4 });
  // From behind, so that the shadow falls towards the front and the laptop stands on something.
  sun.position.set(-8, 11, -10);
  sun.shadow.radius = 9;
  const { group, screen } = createLaptop(createPaints(), 112);
  const texture = await loadPicture(picture);
  texture.anisotropy = 16;
  show(screen, texture);
  // The lid is seen by this light from its edge, and would throw a thin line across the ground.
  group.updateMatrixWorld(true);
  group.traverse((part) => {
    if (part instanceof Mesh && new Box3().setFromObject(part).max.y > 0.4) part.castShadow = false;
  });
  const ground = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ color: "#050a24", opacity: 0.34 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(group, ground);
  const camera = new PerspectiveCamera(20.5, canvas.clientWidth / canvas.clientHeight, 1, 60);
  camera.position.set(-3.6, 3.1, 8.6);
  camera.lookAt(0.05, 0.78, -0.05);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
};

Object.assign(window, { still, pile, product });
