import { PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Group, type Mesh, type Texture, type Vector4 } from "three";
import { canSmooth, Film, type FilmLook } from "./film";
import { Interior, type Files } from "./interior";
import { Lighting } from "./lighting";
import { KeyLight } from "./paper";
import { SHADOWS } from "./layers";

/** How much work each picture may be. */
export interface Tier extends FilmLook {
  /** The most picture points for each point of the window, and the most in all. Very large screens get no more than that. */
  dense: number;
  most: number;
  taps: number;
  shadow: number;
  /** Muezza's coat: how many layers of short fur, and how many locks of long fur. */
  layers: number;
  locks: number;
}

/** Somebody in the room, as the stage draws them. */
export interface Somebody {
  readonly group: Group;
  /** 0 is gone, 1 is there. */
  readonly fade: number;
  /** Brings them up to date before a picture. */
  update(): void;
  /** Puts down the balls that stand in for them when they shade the floor and the furniture, and returns how many there are now. */
  balls(out: Vector4[], from: number): number;
  /** Hears from where they are seen, and how many points high the picture is. */
  seenFrom?(camera: PerspectiveCamera, high: number): void;
  /** Hears when they are drawn for the dull mirror in the floor, where less of them is enough. */
  mirrored?(on: boolean): void;
}

export const TIERS: Record<"high" | "middle" | "low", Tier> = {
  high: { smooth: 4, shafts: 22, bloom: true, mirror: true, dense: 2, most: 4_000_000, taps: 9, shadow: 2048, layers: 14, locks: 26_000 },
  middle: { smooth: 4, shafts: 14, bloom: true, mirror: false, dense: 2, most: 2_400_000, taps: 6, shadow: 1536, layers: 10, locks: 14_000 },
  low: { smooth: 0, shafts: 0, bloom: true, mirror: false, dense: 1.3, most: 1_200_000, taps: 4, shadow: 1024, layers: 7, locks: 8_000 },
};

/** The fewest picture points that still look sharp enough, however slow the device is. */
const LEAST = 900_000;

/** The room, the people in it, the light and the camera: everything that is needed for one picture. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 60);
  readonly lighting: Lighting;
  readonly interior: Interior;
  readonly film: Film;
  readonly people: Somebody[] = [];
  /** The lamp over the paper world on the round table. */
  readonly key: KeyLight;
  time = 0;
  /** How much has been given up so that the picture stays smooth: 0 is nothing. */
  private saved = 0;
  private size0 = { wide: 1, high: 1, ratio: 1 };
  private stillShade = true;
  private firstKey = true;
  private wide = 1;
  private high = 1;

  constructor(
    readonly renderer: WebGLRenderer,
    files: Files,
    prints: Texture,
    readonly tier: Tier,
  ) {
    renderer.autoClear = false;
    this.lighting = new Lighting(files.pack, files.lights, files.lattice, tier.shadow);
    this.interior = new Interior(files, this.lighting, prints, { taps: tier.taps, mirror: tier.mirror });
    const { table } = files.pack.about.places;
    const middle = new Vector3(table.x, table.high + 0.05, table.z);
    this.key = new KeyLight(tier.shadow / 2, middle, middle.clone().add(new Vector3(-0.62, 0.92, 0.78)));
    this.film = new Film(renderer, this.lighting, canSmooth(renderer, tier.smooth) ? tier : { ...tier, smooth: 0 });
    this.scene.add(this.interior.root);
  }

  add(view: Somebody) {
    this.people.push(view);
    this.interior.root.add(view.group);
  }

  /** Gives up a little more, or takes it back: first some of the sharpness, then the reflections, then the lens and the sunbeams. */
  save(level: number) {
    this.saved = level;
    this.film.full = { mirror: level < 2, lens: level < 3, shafts: level < 4 };
    const { wide, high, ratio } = this.size0;
    this.size(wide, high, ratio);
  }

  /** Makes the picture exactly so many points large, whatever has been given up. `size` with the measures of the window puts it back. */
  exactly(wide: number, high: number) {
    this.film.full = { mirror: true, lens: true, shafts: true };
    this.fill(wide, high, wide / high);
  }

  size(wide: number, high: number, ratio: number) {
    this.size0 = { wide, high, ratio };
    const { dense, most } = this.tier;
    const all = wide * high;
    const best = Math.min(ratio, dense, Math.sqrt(most / all));
    const by = Math.max(best * [1, 0.8, 0.8, 0.66, 0.5][this.saved], Math.min(0.6, Math.sqrt(LEAST / all)));
    this.fill(Math.max(2, Math.round(wide * by)), Math.max(2, Math.round(high * by)), wide / high);
  }

  private fill(wide: number, high: number, aspect: number) {
    this.wide = wide;
    this.high = high;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.wide, this.high, false);
    this.film.size(this.wide, this.high);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.interior.own.uView.value = [this.wide, this.high];
  }

  /** Draws one picture. */
  draw() {
    const { renderer, lighting, interior, camera, scene, film } = this;
    lighting.uniforms.uTime.value = this.time;
    lighting.mix(renderer);
    interior.light();
    const balls = lighting.uniforms.uBall.value;
    let count = 0;
    for (const person of this.people) {
      person.seenFrom?.(camera, this.high);
      person.update();
      if (person.fade > 0.05) count = person.balls(balls, count);
    }
    lighting.uniforms.uBalls.value = Math.min(count, balls.length);

    // Without sun there is no shadow, but the maps have to exist from the first picture on.
    if (lighting.hasSun || this.stillShade) {
      const { shade } = lighting;
      if (lighting.aimShade() || this.stillShade) {
        this.stillShade = false;
        shade.camera.layers.set(SHADOWS + 1);
        renderer.setRenderTarget(shade.still);
        renderer.clear();
        renderer.render(scene, shade.camera);
      }
      shade.camera.layers.set(SHADOWS);
      renderer.setRenderTarget(shade.people);
      renderer.clear();
      renderer.render(scene, shade.camera);
    }

    if (this.key.power > 0 || this.firstKey) {
      this.firstKey = false;
      this.key.draw(renderer, scene);
    }

    camera.updateMatrixWorld();
    interior.open(camera.position);
    // three.js changes this colour while the window itself is drawn to.
    renderer.setRenderTarget(film.picture);
    renderer.setClearColor(lighting.uniforms.uPage.value, 1);

    // Without the mirror the floor only shines as much as everything else.
    const mirrored = Boolean(film.mirror && film.full.mirror);
    interior.own.uView.value[0] = mirrored ? this.wide : 0;
    if (film.mirror && mirrored) {
      // The floor is a dull mirror: the room is drawn once upside down.
      const { root, floors, own } = interior;
      this.show(floors, false);
      root.scale.y = -1;
      root.updateMatrixWorld();
      lighting.uniforms.uFlip.value = -1;
      own.uMirror.value = null;
      for (const person of this.people) person.mirrored?.(true);
      renderer.setRenderTarget(film.mirror);
      renderer.clear();
      renderer.render(scene, camera);
      for (const person of this.people) person.mirrored?.(false);
      root.scale.y = 1;
      root.updateMatrixWorld();
      lighting.uniforms.uFlip.value = 1;
      this.show(floors, true);
      own.uMirror.value = film.mirror.texture;
    }

    renderer.setRenderTarget(film.picture);
    renderer.clear();
    renderer.render(scene, camera);
    film.develop(camera);
  }

  /** Builds everything that the graphics card needs, so that the first picture does not stop the page. */
  async prepare() {
    const { renderer, scene, camera, film } = this;
    renderer.setRenderTarget(film.picture);
    await renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
  }

  private show(things: Mesh[], visible: boolean) {
    for (const thing of things) thing.visible = visible;
  }

  /** Where a place in the room is on the screen, from 0 to 1. */
  onScreen(place: Vector3, out: Vector3) {
    return out.copy(place).project(this.camera).multiplyScalar(0.5).addScalar(0.5);
  }

  dispose() {
    this.interior.dispose(this.renderer);
    this.lighting.dispose();
    this.film.dispose();
    this.key.dispose();
    this.renderer.dispose();
  }
}
