import { Vector3 } from "three";
import type { Take } from "./clock";
import { chairTo, explain, eyesOf } from "./manners";
import { ease, mix } from "./numbers";
import type { Spot } from "./path";
import type { HandGoal } from "./person";
import type { World } from "./world";

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** The way from one place on the floor to another. */
export const towards = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);

/** What Zuhayr does from scene to scene: they get up for the visitor, walk with them and show them what is in the room. */
export class Guide {
  constructor(
    private readonly t: Take,
    private readonly w: World,
    /** Whether this is a scene of the tour, which takes the place of what they do by themselves. */
    private readonly scene = true,
  ) {}

  /** Leaves what they did by themselves: the hands are free, and the eyes are on the visitor. */
  attend(smile = 0.8) {
    const { w } = this;
    const { host } = w;
    if (this.scene) w.hostDoes("scene");
    host.hush();
    host.lean(0);
    host.crouch(0, 0.8);
    host.tilt(0);
    for (const side of ["L", "R"] as const) {
      host.release(side);
      host.relax(side);
    }
    host.face.smile.goal = smile;
    host.look(eyesOf(w, "guest"));
  }

  /** Stands up from wherever they sit. The chair is left away from the desk, turned to where they go. */
  async up(toward?: Spot) {
    const { t, w } = this;
    const { host, prop, seats } = w;
    this.attend();
    if (!host.seated) return;
    if (host.seat === seats.chair) {
      const from = prop.near;
      if (from > 0.01) {
        w.play("roll", at(seats.chair.x, 0.1, seats.chair.z), 0.6);
        await t.move(0.7 * from + 0.2, (v) => (prop.near = mix(from, 0, v)), ease);
      }
      await t.for(host.swivel(towards(seats.chair, toward ?? w.guest), 1.15));
    }
    await t.for(host.rise(1.05));
  }

  /** Walks to a place, around the visitor and around Muezza, and ends facing a way. */
  async go(spot: Spot, facing: number, pace = 1) {
    const { t, w } = this;
    const { host, guest, cat, floor } = w;
    await this.up(spot);
    const goal = floor.nearest(spot);
    if (Math.hypot(goal.x - host.x, goal.z - host.z) < 0.08 && !host.busy) return t.for(host.turnTo(facing));
    const others: (Spot & { r: number })[] = [];
    if (!w.inPaper && w.prop.small <= 0) for (const place of [guest, guest.goal]) if (place && Math.hypot(place.x - goal.x, place.z - goal.z) > 0.5) others.push({ x: place.x, z: place.z, r: 0.45 });
    if (!w.perch && !cat.walking && !cat.flying && Math.hypot(cat.x - goal.x, cat.z - goal.z) > 0.42) others.push({ x: cat.x, z: cat.z, r: 0.3 });
    await t.for(host.walk(floor.way({ x: host.x, z: host.z }, goal, others), facing, pace));
  }

  /** Sits down on their own chair, away from the desk and turned to a place in the room. */
  async sit(toward: Spot) {
    const { t, w } = this;
    this.attend();
    if (w.host.seated && w.host.seat !== w.seats.chair) await t.for(w.host.rise(1));
    await chairTo(t, w, towards(w.seats.chair, toward), 0);
  }

  /** Sits down on the window seat, beside the visitor. */
  async sitBeside() {
    const { t, w } = this;
    const { host, seats } = w;
    if (host.seat === seats.beside && host.seated >= 1) return;
    if (host.seat !== seats.beside) {
      await this.go(host.before(seats.beside), seats.beside.facing, 1.1);
      w.play("sit", at(seats.beside.x, seats.beside.high, seats.beside.z), 0.8);
    }
    await t.for(host.sit(seats.beside));
  }

  /**
   * Shows something with an open hand, on the side on which it is, and says something about it. The hand stays out until the
   * scene ends or `rest` is called.
   */
  async show(target: Vector3 | (() => Vector3), seconds: number) {
    const { t, w } = this;
    const { host } = w;
    const { figure } = host;
    const place = () => (target instanceof Vector3 ? target : target());
    const to = place();
    const right = (to.x - host.x) * -Math.cos(host.facing) + (to.z - host.z) * Math.sin(host.facing) > 0;
    const side = right ? "R" : "L";
    const sign = right ? -1 : 1;
    const goal = (): HandGoal => {
      const shoulder = figure.place[figure.at[`arm${side}`]];
      const way = place().clone().sub(shoulder);
      const far = way.length();
      way.normalize();
      // The arm is not quite straight, and the hand never above the shoulder.
      const hand = shoulder.clone().addScaledVector(way, Math.min(0.5, far * 0.7));
      hand.y = Math.min(hand.y, shoulder.y - 0.04);
      const [sin, cos] = [Math.sin(host.facing), Math.cos(host.facing)];
      const out = at(sign * cos, 0, -sign * sin);
      return { at: hand, along: way.clone().setY(way.y * 0.6).normalize(), back: at(0, -1, 0).addScaledVector(out, 0.55).normalize(), elbow: at(0, -0.8, 0).addScaledVector(out, 0.6) };
    };
    host.grip(side, [0.05, 0.1, 0.14, 0.2], 0.05);
    host.look(place);
    host.say(seconds);
    await t.for(host.hand(side, goal, 0.75));
    await t.wait(Math.max(0.2, seconds - 0.75));
    this.rest();
  }

  /** Lets the arms hang again, and looks at the visitor. */
  rest() {
    const { host } = this.w;
    for (const side of ["L", "R"] as const) {
      host.release(side, 0.7);
      host.relax(side);
    }
    host.look(eyesOf(this.w, "guest"));
  }

  /** Goes down on their heels in front of Muezza, until the scene ends. */
  async kneel(to: Spot) {
    const { t, w } = this;
    const { host, cat } = w;
    t.last(() => {
      host.lean(0);
      host.crouch(0, 0.9);
    });
    await t.wait(0.5);
    await t.for(host.turnTo(towards(host, to)));
    host.look(() => cat.eyesAt());
    host.lean(0.3);
    host.crouch(1.9, 1);
  }

  /** Talks to the visitor with the hands, for this long. */
  async tell(seconds: number) {
    this.w.host.look(eyesOf(this.w, "guest"));
    await explain(this.t, this.w, "host", seconds);
  }
}
