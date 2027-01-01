import { REALISM_CONFIG } from "../realism";
import initJolt from "jolt-physics/wasm-compat";
import { Vector3, Box3 } from "three";
import type { Deck } from "./movement";

// This build embeds WASM so the standalone game also works on file://.
const J = await initJolt().catch((error: unknown) => {
  if (typeof document !== "undefined") {
    const load = document.querySelector(".load");
    if (load)
      load.textContent =
        "Jolt Physics could not start. Enable WebAssembly and reload.";
  }
  throw error;
});

const TERRAIN = 0,
  PLAYER = 1;
const radius = 0.35,
  halfHeight = 0.48;
const thickness = 4;

function createWorld(count: number) {
  const pairs = new J.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(TERRAIN, PLAYER);
  const layers = new J.BroadPhaseLayerInterfaceTable(2, 1);
  const layer = new J.BroadPhaseLayer(0);
  layers.MapObjectToBroadPhaseLayer(TERRAIN, layer);
  layers.MapObjectToBroadPhaseLayer(PLAYER, layer);
  J.destroy(layer);
  const settings = new J.JoltSettings();
  settings.mMaxWorkerThreads = 0;
  settings.mMaxBodies = Math.max(128, 2 ** Math.ceil(Math.log2(count + 1)));
  settings.mMaxBodyPairs = 256;
  settings.mMaxContactConstraints = 128;
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = layers;
  settings.mObjectVsBroadPhaseLayerFilter =
    new J.ObjectVsBroadPhaseLayerFilterTable(layers, 1, pairs, 2);
  // The three layer interfaces transfer to JoltInterface.
  const world = new J.JoltInterface(settings);
  J.destroy(settings);
  return world;
}

/** One physics world per course. Positions in game code refer to the feet. */
class TerrainWorld {
  protected readonly world: initJolt.JoltInterface;
  constructor(count: number) {
    this.world = createWorld(count);
  }
}
export class Physics extends TerrainWorld {
  private readonly system = this.world.GetPhysicsSystem();
  private readonly bodies = this.system.GetBodyInterface();
  private readonly pos = new J.RVec3(0, 0, 0);
  private readonly vec = new J.Vec3(0, 0, 0);
  private readonly rotation = new J.Quat(0, 0, 0, 1);
  private readonly broad = new J.DefaultBroadPhaseLayerFilter(
    this.world.GetObjectVsBroadPhaseLayerFilter(),
    PLAYER,
  );
  private readonly layer = new J.DefaultObjectLayerFilter(
    this.world.GetObjectLayerPairFilter(),
    PLAYER,
  );
  private readonly bodyFilter = new J.BodyFilter();
  private readonly shapeFilter = new J.ShapeFilter();
  private readonly ray = new J.RRayCast();
  private readonly raySettings = new J.RayCastSettings();
  private readonly collector = new J.CastRayClosestHitCollisionCollector();
  private readonly character: initJolt.CharacterVirtual;
  private readonly platforms = new Map<number, Deck>();
  private readonly solids: initJolt.Body[] = [];
  private readonly moving: { body: initJolt.Body; deck: Deck }[] = [];
  private disposed = false;
  wallContact = false;
  wallDeck?: Deck;
  readonly wallNormal = new Vector3();
  ceiling = false;

  constructor(
    readonly decks: Deck[],
    walls: Box3[],
  ) {
    super(decks.length + walls.length);
    this.vec.Set(0, -25, 0);
    this.system.SetGravity(this.vec);
    for (const deck of decks) {
      const moving =
        deck.kind === "ship" ||
        deck.kind === "lift" ||
        deck.velocity.lengthSq() > 0;
      const body = this.box(deck, deck.thickness ?? thickness, moving);
      if (moving) this.moving.push({ body, deck });
    }
    for (const b of walls) {
      const p = b.getCenter(new Vector3());
      p.y = b.max.y;
      this.box(
        {
          p,
          w: (b.max.x - b.min.x) / 2,
          d: (b.max.z - b.min.z) / 2,
          velocity: new Vector3(),
          kind: "wall",
          thickness: b.max.y - b.min.y,
        },
        b.max.y - b.min.y,
        false,
      );
    }
    const settings = new J.CharacterVirtualSettings();
    settings.mShape = new J.CapsuleShape(halfHeight, radius);
    settings.mShapeOffset.Set(0, halfHeight + radius, 0);
    settings.mSupportingVolume.SetConstant(-radius);
    settings.mMaxSlopeAngle = Math.PI / 4;
    this.pos.Set(0, 0, 0);
    this.character = new J.CharacterVirtual(
      settings,
      this.pos,
      this.rotation,
      this.system,
    );
    J.destroy(settings);
  }

  private box(deck: Deck, height: number, moving: boolean) {
    this.vec.Set(deck.w, height / 2, deck.d);
    this.pos.Set(deck.p.x, deck.p.y - height / 2, deck.p.z);
    const settings = new J.BodyCreationSettings(
      new J.BoxShape(this.vec, 0.01),
      this.pos,
      this.rotation,
      moving ? J.EMotionType_Kinematic : J.EMotionType_Static,
      TERRAIN,
    );
    const body = this.bodies.CreateBody(settings);
    J.destroy(settings);
    this.bodies.AddBody(body.GetID(), J.EActivation_DontActivate);
    this.solids.push(body);
    this.platforms.set(body.GetID().GetIndexAndSequenceNumber(), deck);
    return body;
  }

  // The world colliders are axis-aligned boxes. Test the full swept
  // footprint so a thin canopy cannot pass between the shoulder rays.
  hasRoom(from: Vector3, to: Vector3, width: number, height: number) {
    const xmin = Math.min(from.x, to.x) - width,
      xmax = Math.max(from.x, to.x) + width,
      zmin = Math.min(from.z, to.z) - width,
      zmax = Math.max(from.z, to.z) + width,
      ymin = Math.min(from.y, to.y),
      ymax = Math.max(from.y, to.y) + height;
    for (const b of this.platforms.values()) {
      if (b.p.y <= ymin || b.p.y - (b.thickness ?? thickness) >= ymax) continue;
      if (
        b.p.x + b.w > xmin &&
        b.p.x - b.w < xmax &&
        b.p.z + b.d > zmin &&
        b.p.z - b.d < zmax
      )
        return false;
    }
    return true;
  }

  /** Fill a reusable local list, including walls and this tick's moving decks. */
  boxesNear(point: Vector3, reach: number, pool: Box3[]) {
    let count = 0;
    for (const b of this.platforms.values()) {
      const { x, y, z } = b.p;
      const bottom = y - (b.thickness ?? thickness);
      if (
        Math.abs(point.x - x) > reach + b.w ||
        Math.abs(point.z - z) > reach + b.d ||
        point.y - y > reach ||
        bottom - point.y > reach
      )
        continue;
      const box = (pool[count++] ??= new Box3());
      box.min.set(x - b.w, bottom, z - b.d);
      box.max.set(x + b.w, y, z + b.d);
    }
    return count;
  }

  clearance(from: Vector3, to: Vector3) {
    const distance = from.distanceTo(to);
    if (distance < 1e-6) return distance;
    this.ray.mOrigin.Set(from.x, from.y, from.z);
    this.ray.mDirection.Set(to.x - from.x, to.y - from.y, to.z - from.z);
    this.collector.Reset();
    this.system
      .GetNarrowPhaseQuery()
      .CastRay(
        this.ray,
        this.raySettings,
        this.collector,
        this.broad,
        this.layer,
        this.bodyFilter,
        this.shapeFilter,
      );
    return this.collector.HadHit()
      ? distance * this.collector.mHit.mFraction
      : distance;
  }

  /** Integrate the requested world velocity and resolve sweeps against all solid bodies. */
  move(p: Vector3, v: Vector3, dt: number, assist: boolean, previous?: Deck) {
    for (const { body, deck } of this.moving) {
      this.pos.Set(deck.p.x, deck.p.y - thickness / 2, deck.p.z);
      this.bodies.MoveKinematic(body.GetID(), this.pos, this.rotation, dt);
    }
    this.pos.Set(p.x, p.y, p.z);
    this.vec.Set(v.x, v.y, v.z);
    const c = this.character;
    c.SetPosition(this.pos);
    c.SetLinearVelocity(this.vec);
    c.Update(
      dt,
      this.system.GetGravity(),
      this.broad,
      this.layer,
      this.bodyFilter,
      this.shapeFilter,
      this.world.GetTempAllocator(),
    );
    this.world.Step(dt, 1);
    const x = p.x,
      z = p.z;
    const point = c.GetPosition();
    p.set(point.GetX(), point.GetY(), point.GetZ());
    const base = this.platforms.get(
      c.GetGroundBodyID().GetIndexAndSequenceNumber(),
    );
    let floor =
      c.GetGroundState() === J.EGroundState_OnGround &&
      base &&
      v.y <= base.velocity.y + 0.01
        ? base
        : undefined;
    this.wallContact = false;
    this.wallDeck = undefined;
    this.ceiling = false;
    this.wallNormal.setScalar(0);
    let strongest = -Infinity;
    const contacts = c.GetActiveContacts();
    for (let i = 0; i < contacts.size(); i++) {
      const hit = contacts.at(i);
      if (!hit.mHadCollision || hit.mWasDiscarded) continue;
      const n = hit.mSurfaceNormal;
      const nx = n.GetX(),
        ny = n.GetY(),
        nz = n.GetZ();
      if (ny > 0.7) continue;
      const surface = this.platforms.get(
        hit.mBodyB.GetIndexAndSequenceNumber(),
      );
      if (!surface) continue;
      if (ny < -0.7) this.ceiling = true;
      if (Math.abs(ny) < 0.3) {
        // At a corner never mix one facade's normal with another roof's height.
        const approach =
          (surface.velocity.x - v.x) * nx + (surface.velocity.z - v.z) * nz;
        if (
          (surface.kind === "wall" || surface.thickness) &&
          approach > strongest
        ) {
          strongest = approach;
          this.wallDeck = surface;
          this.wallNormal.set(nx, 0, nz).normalize();
          this.wallContact = true;
        }
        // Catch a near miss only on a deck that the capsule actually touched.
        const gap = surface.p.y - p.y;
        if (
          !floor &&
          assist &&
          gap > 0 &&
          gap <= REALISM_CONFIG.parkour.maxMantle &&
          v.y > -REALISM_CONFIG.parkour.maxCatchFall &&
          surface.kind !== "wall"
        ) {
          const landing = p.clone().setY(surface.p.y);
          landing.x -= nx * (radius + 0.04);
          landing.z -= nz * (radius + 0.04);
          const P = REALISM_CONFIG.parkour;
          if (this.hasRoom(landing, landing, P.roofClearance, P.headroom)) {
            floor = surface;
            p.x = landing.x;
            p.z = landing.z;
            continue;
          }
        }
      }
      const u = surface.velocity;
      const into = (v.x - u.x) * nx + (v.y - u.y) * ny + (v.z - u.z) * nz;
      if (into < 0) {
        v.x -= nx * into;
        v.y -= ny * into;
        v.z -= nz * into;
      }
    }
    if (floor) {
      // A downward sweep can stop at the old deck height as the ship descends.
      // On uninterrupted support, preserve tangential travel in its local frame.
      if (floor === previous && !this.wallContact && floor.velocity.y < 0) {
        p.x = x + v.x * dt;
        p.z = z + v.z * dt;
      }
      p.y = floor.p.y;
    }
    return floor;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    J.destroy(this.character);
    for (const body of this.solids) {
      this.bodies.RemoveBody(body.GetID());
      this.bodies.DestroyBody(body.GetID());
    }
    for (const item of [
      this.collector,
      this.raySettings,
      this.ray,
      this.bodyFilter,
      this.shapeFilter,
      this.layer,
      this.broad,
      this.pos,
      this.vec,
      this.rotation,
      this.world,
    ])
      J.destroy(item);
  }
}
