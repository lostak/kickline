// The story's own bus, the 24: one of the street's cars (trafficview.js draws it, drive.js hitCar and bumper know it), but
// it goes where the story says. Pure (tests/lastbus.accuracy.test.js).
import { BUS, busLook } from '../bus.js';

// where it waits when nobody is driving it. The poles where it stands (there, and at the end of the chapter) are its own:
// no other bus stops there while the story runs
export const BAY = { x: -27.4, z: -43.5, yaw: -Math.PI / 2, poles: [[-31.7, -45.2], [10.3, -34.8]] };
export const atBay = (q) => BAY.poles.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 3);

export class StoryBus {
  constructor() { this.car = { ...busLook(0.5), x: 0, z: 0, dx: 0, dz: 1, y: 0, v: 0, grow: 1, brake: true, parked: true, blocked: null }; }
  // pose: { x, z, yaw, v? }. The same car every time, so that whoever holds on to it keeps hold
  put(pose, parked, dt = 0) {
    const c = this.car, v = parked ? 0 : pose.v || 0;
    c.brake = parked || v < 0.2 || (dt > 0 && v < c.v - 0.4 * dt); c.x = pose.x; c.z = pose.z; c.dx = Math.sin(pose.yaw); c.dz = Math.cos(pose.yaw); c.v = v; c.parked = parked; return c;
  }
}
export const LONG = BUS.len;
