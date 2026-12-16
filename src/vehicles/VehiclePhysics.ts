import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { createRoadCurve } from '../environment/Road';

export type VehicleInput = {
  throttle: boolean;
  brake: boolean;
  reverse: boolean;
  steer: number;
  handbrake: boolean;
};

export class VehiclePhysics {
  private world!: RAPIER.World;
  private chassis!: RAPIER.RigidBody;
  private wheels: { offset: THREE.Vector3; compression: number; previousCompression: number; suspensionInitialized: boolean }[] = [];
  private initialized = false;
  private readonly wheelRadius = 0.43;
  private readonly suspensionRest = 0.34;
  private readonly suspensionTravel = 0.22;
  private readonly springRate = 22000;
  private readonly damperRate = 2500;
  private readonly wheelbase = 2.82;
  private readonly maxSteer = THREE.MathUtils.degToRad(30);
  private speedKmh = 0;
  private currentSteerAngle = 0;
  private gear = 'N';
  private accumulator = 0;

  async init(roadCurve: THREE.Curve<THREE.Vector3> = createRoadCurve(), spawnT = 0.5) {
    if (this.initialized) return;
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = 1 / 120;
    this.world.integrationParameters.numSolverIterations = 8;
    this.world.integrationParameters.numInternalPgsIterations = 2;

    const road = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const roadSegments = 220;
    for (let i = 0; i < roadSegments; i++) {
      const t0 = i / roadSegments, t1 = (i + 1) / roadSegments;
      const a = roadCurve.getPointAt(t0), b = roadCurve.getPointAt(t1);
      const center = a.clone().lerp(b, .5);
      const tangent = b.clone().sub(a).normalize();
      const length = a.distanceTo(b);
      const yaw = Math.atan2(tangent.x, tangent.z);
      const rotation = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(7.35, .12, length * .54)
          .setTranslation(center.x, -.155, center.z)
          .setRotation(rotation)
          .setFriction(1.05),
        road
      );
      const normal = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
      for (const side of [-1, 1]) {
        const rail = center.clone().addScaledVector(normal, side * 9.7);
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(.12, .52, length * .54)
            .setTranslation(rail.x, .53, rail.z)
            .setRotation(rotation)
            .setFriction(.58)
            .setRestitution(.12),
          road
        );
      }
    }
    const shoulder = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(900, 0.12, 900).setTranslation(0, -0.28, 0).setFriction(0.95),
      shoulder
    );

    const spawn = roadCurve.getPointAt(spawnT);
    const spawnTangent = roadCurve.getTangentAt(spawnT).normalize();
    const spawnYaw = Math.atan2(spawnTangent.x, spawnTangent.z);
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawn.x, 0.34, spawn.z)
      .setRotation({ x: 0, y: Math.sin(spawnYaw / 2), z: 0, w: Math.cos(spawnYaw / 2) })
      .setCanSleep(false)
      // This prototype road is flat. Keep the chassis upright and at a fixed ride
      // height; only yaw rotation is allowed until proper wheel constraints exist.
      .enabledRotations(false, true, false)
      .setGravityScale(0)
      .setLinearDamping(0.035)
      .setAngularDamping(1.45)
      .setCcdEnabled(true);
    this.chassis = this.world.createRigidBody(bodyDesc);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.98, 0.30, 2.12)
        .setMass(1120)
        .setFriction(0.72)
        .setRestitution(0.02),
      this.chassis
    );

    for (const x of [-0.84, 0.84]) {
      for (const z of [-1.38, 1.38]) {
        this.wheels.push({
          offset: new THREE.Vector3(x, -0.13, z),
          compression: 0,
          previousCompression: 0,
          suspensionInitialized: false
        });
      }
    }
    this.initialized = true;
  }

  async changeRoute(roadCurve: THREE.Curve<THREE.Vector3>, spawnT = 0.02) {
    if (this.initialized) this.world.free();
    this.initialized = false;
    this.wheels = [];
    this.accumulator = 0;
    this.speedKmh = 0;
    this.gear = 'N';
    await this.init(roadCurve, spawnT);
  }

  step(dt: number, input: VehicleInput) {
    if (!this.initialized) return;
    this.accumulator += Math.min(dt, .08);
    const fixedStep = 1 / 120;
    let substeps = 0;
    while (this.accumulator >= fixedStep && substeps < 8) {
      this.simulateStep(fixedStep, input);
      this.accumulator -= fixedStep;
      substeps++;
    }
    if (substeps === 8) this.accumulator = 0;
  }

  private simulateStep(dt: number, input: VehicleInput) {
    const translation = this.chassis.translation();
    const rotation = this.chassis.rotation();
    const q = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const velocity = this.chassis.linvel();
    const velocity3 = new THREE.Vector3(velocity.x, velocity.y, velocity.z);
    const longitudinal = velocity3.dot(forward);
    const lateral = velocity3.dot(right);
    const speed = velocity3.length();
    this.speedKmh = longitudinal * 3.6;

    const mass = 1120;
    let longitudinalForce = 0;
    const brakeDeceleration = 24; // m/s²; strong, predictable service braking.
    if (input.brake) {
      // Prevent the brake impulse from crossing zero and accidentally rolling the car backwards.
      if (Math.abs(longitudinal) <= brakeDeceleration * dt) {
        const corrected = velocity3.clone().addScaledVector(forward, -longitudinal);
        this.chassis.setLinvel({ x: corrected.x, y: corrected.y, z: corrected.z }, true);
      } else {
        longitudinalForce = -Math.sign(longitudinal) * mass * brakeDeceleration;
      }
    } else if (input.reverse && Math.abs(longitudinal) < 1.2) {
      longitudinalForce = -4600;
    } else if (input.throttle) {
      // Forward throttle first brings a reversing car to a stop.
      longitudinalForce = longitudinal < -0.8
        ? 11200
        : 7900 * (1 - THREE.MathUtils.clamp(Math.max(longitudinal, 0) / 62, 0, .78));
    }

    // Aerodynamic drag and rolling resistance always oppose motion, even after releasing W.
    const dragMagnitude = 165 + 0.42 * longitudinal * longitudinal;
    if (Math.abs(longitudinal) > 0.08 && !input.brake) {
      longitudinalForce -= Math.sign(longitudinal) * dragMagnitude;
    }
    const drive = forward.clone().multiplyScalar(longitudinalForce);
    this.chassis.addForce({ x: drive.x, y: drive.y, z: drive.z }, true);

    // Tire lateral force is applied at the chassis centre and reduced during a handbrake slide.
    const lateralGrip = input.handbrake ? 0.24 : 1;
    const lateralForce = right.clone().multiplyScalar(-lateral * mass * 3.8 * lateralGrip);
    this.chassis.addForce({ x: lateralForce.x, y: lateralForce.y, z: lateralForce.z }, true);

    // Speed-sensitive front axle steering and yaw moment; no position snapping.
    const steerAngle = input.steer * this.maxSteer * (1 - THREE.MathUtils.clamp(Math.abs(longitudinal) / 52, 0, 0.72));
    this.currentSteerAngle = steerAngle;
    const desiredYawRate = Math.abs(longitudinal) < 0.25 ? 0 : longitudinal / this.wheelbase * Math.tan(steerAngle);
    const yawRate = this.chassis.angvel().y;
    const yawTorque = THREE.MathUtils.clamp((desiredYawRate - yawRate) * 5200, -8500, 8500);
    this.chassis.addTorque({ x: 0, y: yawTorque, z: 0 }, true);

    // Stable baseline: the chassis collider itself rests on the road collider.
    // The previous custom raycast springs applied forces without wheel constraints and
    // repeatedly launched the chassis. Keep wheel travel telemetry neutral until a
    // proper constrained suspension is implemented.
    for (const wheel of this.wheels) {
      wheel.previousCompression = wheel.compression;
      wheel.compression = 0;
      wheel.suspensionInitialized = false;
    }

    // Handbrake locks rear axle response and increases yaw freedom.
    if (input.handbrake && Math.abs(longitudinal) > 0.5) {
      // Rear-wheel lock is deliberately weaker than the service brake, but strong enough
      // to scrub speed quickly and initiate a controlled slide.
      const rearLock = forward.clone().multiplyScalar(-Math.sign(longitudinal) * 9000);
      this.chassis.addForce({ x: rearLock.x, y: rearLock.y, z: rearLock.z }, true);
    }

    this.world.timestep = 1 / 120;
    this.world.step();
    // Hard safety constraint for the current flat-road prototype: vertical motion and
    // chassis pitch/roll cannot accumulate into the vehicle-launch behaviour.
    const groundedPosition = this.chassis.translation();
    const groundedVelocity = this.chassis.linvel();
    this.chassis.setTranslation({ x: groundedPosition.x, y: 0.34, z: groundedPosition.z }, true);
    this.chassis.setLinvel({ x: groundedVelocity.x, y: 0, z: groundedVelocity.z }, true);
    const uprightRotation = this.chassis.rotation();
    const yaw = 2 * Math.atan2(uprightRotation.y, uprightRotation.w);
    this.chassis.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    const after = this.chassis.linvel();
    const afterQ = this.chassis.rotation();
    const afterForward = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(afterQ.x, afterQ.y, afterQ.z, afterQ.w));
    this.speedKmh = (after.x * afterForward.x + after.y * afterForward.y + after.z * afterForward.z) * 3.6;
    if (Math.abs(this.speedKmh) < 0.7) {
      this.speedKmh = 0;
      this.gear = 'N';
      if (input.brake) {
        const stoppedVelocity = this.chassis.linvel();
        const stoppedForward = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(afterQ.x, afterQ.y, afterQ.z, afterQ.w));
        const velocityAlongForward = stoppedVelocity.x * stoppedForward.x + stoppedVelocity.y * stoppedForward.y + stoppedVelocity.z * stoppedForward.z;
        if (Math.abs(velocityAlongForward) < 0.2) {
          this.chassis.setLinvel({
            x: stoppedVelocity.x - stoppedForward.x * velocityAlongForward,
            y: stoppedVelocity.y - stoppedForward.y * velocityAlongForward,
            z: stoppedVelocity.z - stoppedForward.z * velocityAlongForward
          }, true);
        }
      }
    }
    else if (this.speedKmh > 1.5) this.gear = 'D';
    else if (this.speedKmh < -1.5) this.gear = 'R';
  }

  get position() {
    const p = this.chassis.translation();
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  get quaternion() {
    const q = this.chassis.rotation();
    return new THREE.Quaternion(q.x, q.y, q.z, q.w);
  }

  get speed() { return this.speedKmh; }
  get steerAngle() { return this.currentSteerAngle; }
  get currentGear() { return this.gear; }
  get wheelTravel() { return this.wheels.map(w => w.compression); }
  get ready() { return this.initialized; }

  reset(position = new THREE.Vector3(0, 0.94, 5.2)) {
    if (!this.initialized) return;
    this.chassis.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
    this.chassis.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.chassis.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassis.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
}
