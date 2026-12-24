import { PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Mesh, type Texture } from "three";
import { Film, type FilmLook } from "./film";
import { Interior, type Files } from "./interior";
import { Lighting } from "./lighting";
import { PersonView, SHADOWS } from "./people";

/** How much work each picture may be. */
export interface Tier extends FilmLook {
  /** The most picture points for each point of the screen. */
  dense: number;
  taps: number;
  shadow: number;
}

export const TIERS: Record<"high" | "middle" | "low", Tier> = {
  high: { smooth: 4, shafts: 22, bloom: true, mirror: true, dense: 2, taps: 9, shadow: 2048 },
  middle: { smooth: 4, shafts: 14, bloom: true, mirror: false, dense: 1.5, taps: 6, shadow: 1536 },
  low: { smooth: 0, shafts: 0, bloom: true, mirror: false, dense: 1.3, taps: 4, shadow: 1024 },
};

/** The room, the people in it, the light and the camera: everything that is needed for one picture. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 60);
  readonly lighting: Lighting;
  readonly interior: Interior;
  readonly film: Film;
  readonly people: PersonView[] = [];
  /** Things that are only there to be seen: dust, steam, falling paper. */
  time = 0;
  private stillShade = true;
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
    this.film = new Film(renderer, this.lighting, tier);
    this.scene.add(this.interior.root);
  }

  add(view: PersonView) {
    this.people.push(view);
    this.interior.root.add(view.group);
  }

  size(wide: number, high: number, ratio: number) {
    const by = Math.min(ratio, this.tier.dense);
    this.wide = Math.max(2, Math.round(wide * by));
    this.high = Math.max(2, Math.round(high * by));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.wide, this.high, false);
    this.film.size(this.wide, this.high);
    this.camera.aspect = wide / high;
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

    camera.updateMatrixWorld();
    interior.open(camera.position);
    renderer.setClearColor(lighting.uniforms.uPage.value, 1);

    if (film.mirror) {
      // The floor is a dull mirror: the room is drawn once upside down.
      const { root, floors, own } = interior;
      this.show(floors, false);
      root.scale.y = -1;
      root.updateMatrixWorld();
      lighting.uniforms.uFlip.value = -1;
      own.uMirror.value = null;
      renderer.setRenderTarget(film.mirror);
      renderer.clear();
      renderer.render(scene, camera);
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

  /** The furniture has moved, so its shadow has to be drawn again. */
  touch() {
    this.stillShade = true;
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
    this.renderer.dispose();
  }
}
