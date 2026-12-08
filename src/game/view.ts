// Draws a World. It reads simulation state and never changes it, so anything
// here can be restyled or replaced without touching the rules of the game.

import * as THREE from 'three/webgpu';
import { ARENA, BEACON, DRONES, PLAYER } from './config.ts';
import type { SimEvent, World } from './sim.ts';

const COLORS = {
  sky: 0x101826,
  ground: 0x1c2a3d,
  wall: 0x2f4563,
  player: 0xffc857,
  beacon: 0x4de3c1,
  drone: 0xff5d73,
} as const;

function gridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#1c2a3d';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.09)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 126, 126);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(ARENA.width / 2, ARENA.depth / 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

type Ring = { mesh: THREE.Mesh; age: number };

export function createView(world: World) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.sky, 30, 70);

  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 120);

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a2230, 1.1));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(-9, 18, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  // Fit the shadow camera to the arena. A tight box is the difference between crisp and blurry shadows.
  const s = sun.shadow.camera;
  s.left = -ARENA.width / 2 - 2;
  s.right = ARENA.width / 2 + 2;
  s.top = ARENA.depth / 2 + 2;
  s.bottom = -ARENA.depth / 2 - 2;
  s.near = 1;
  s.far = 50;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA.width, ARENA.depth),
    new THREE.MeshStandardMaterial({ map: gridTexture(), roughness: 0.92 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const wallMaterial = new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.7 });
  const addWall = (w: number, d: number, x: number, z: number): void => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), wallMaterial);
    wall.position.set(x, 0.5, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
  };
  const outerW = ARENA.width + ARENA.wall * 2;
  addWall(outerW, ARENA.wall, 0, -ARENA.depth / 2 - ARENA.wall / 2);
  addWall(outerW, ARENA.wall, 0, ARENA.depth / 2 + ARENA.wall / 2);
  addWall(ARENA.wall, ARENA.depth, -ARENA.width / 2 - ARENA.wall / 2, 0);
  addWall(ARENA.wall, ARENA.depth, ARENA.width / 2 + ARENA.wall / 2, 0);

  // Player: a small rover. The bright nose shows which way it is heading.
  const player = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: COLORS.player, roughness: 0.45, emissive: 0x000000 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(PLAYER.radius * 1.5, 0.45, PLAYER.radius * 1.9), bodyMaterial);
  body.position.y = 0.42;
  body.castShadow = true;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER.radius * 1.05, 0.3, PLAYER.radius * 0.9),
    new THREE.MeshStandardMaterial({ color: 0x8fd3ff, roughness: 0.25, metalness: 0.1 }),
  );
  cabin.position.set(0, 0.78, -0.1);
  cabin.castShadow = true;
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER.radius * 1.1, 0.16, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c4, emissiveIntensity: 1.6 }),
  );
  nose.position.set(0, 0.45, PLAYER.radius * 0.98);
  player.add(body, cabin, nose);
  scene.add(player);

  // Beacons: one geometry and one material shared by all of them.
  const beaconGeometry = new THREE.OctahedronGeometry(BEACON.radius * 0.8);
  const beaconMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.beacon, emissive: COLORS.beacon, emissiveIntensity: 1.3, roughness: 0.3,
  });
  const padGeometry = new THREE.CylinderGeometry(BEACON.radius, BEACON.radius * 1.15, 0.12, 20);
  const padMaterial = new THREE.MeshStandardMaterial({ color: 0x27506a, roughness: 0.6 });
  const beacons = world.beacons.map((beacon) => {
    const group = new THREE.Group();
    const gem = new THREE.Mesh(beaconGeometry, beaconMaterial);
    gem.position.y = 1;
    gem.castShadow = true;
    const pad = new THREE.Mesh(padGeometry, padMaterial);
    pad.position.y = 0.06;
    pad.receiveShadow = true;
    group.add(gem, pad);
    group.position.set(beacon.x, 0, beacon.z);
    scene.add(group);
    return { group, gem };
  });

  // Drones, each with a faint line on the floor that shows its patrol lane.
  // A hazard the player can read in advance is fair; one they cannot is not.
  const droneGeometry = new THREE.SphereGeometry(DRONES.radius * 0.8, 20, 14);
  const droneMaterial = new THREE.MeshStandardMaterial({ color: 0x2a1b24, roughness: 0.35, metalness: 0.5 });
  const haloGeometry = new THREE.TorusGeometry(DRONES.radius, 0.07, 8, 28);
  const haloMaterial = new THREE.MeshStandardMaterial({ color: COLORS.drone, emissive: COLORS.drone, emissiveIntensity: 1.8 });
  const laneMaterial = new THREE.MeshBasicMaterial({ color: COLORS.drone, transparent: true, opacity: 0.16 });
  const drones = world.drones.map((drone) => {
    const group = new THREE.Group();
    const ball = new THREE.Mesh(droneGeometry, droneMaterial);
    ball.castShadow = true;
    const halo = new THREE.Mesh(haloGeometry, haloMaterial);
    halo.rotation.x = Math.PI / 2;
    group.add(ball, halo);
    scene.add(group);

    const lane = new THREE.Mesh(new THREE.PlaneGeometry(drone.length, DRONES.radius * 2), laneMaterial);
    lane.rotation.x = -Math.PI / 2;
    lane.rotation.z = -Math.atan2(drone.toZ - drone.fromZ, drone.toX - drone.fromX);
    lane.position.set((drone.fromX + drone.toX) / 2, 0.02, (drone.fromZ + drone.toZ) / 2);
    scene.add(lane);
    return { group, halo };
  });

  // Pickup rings: a tiny pool, reused, so a pickup never allocates during play.
  const ringGeometry = new THREE.RingGeometry(0.82, 1, 32);
  const rings: Ring[] = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({ color: COLORS.beacon, transparent: true, opacity: 0, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, age: 1 };
  });

  let shake = 0;
  let clock = 0;

  const resize = (aspect: number): void => {
    camera.aspect = aspect;
    // Keep the whole arena in view: pull the camera back on narrow screens.
    const pull = Math.max(1, 2.15 / aspect);
    camera.position.set(0, 18.5 * pull, 11.5 * pull);
    camera.lookAt(0, 0, 0.6);
    camera.updateProjectionMatrix();
  };
  resize(16 / 9);

  return {
    scene,
    camera,
    resize,
    /** Free GPU memory. Call before dropping a view, or every restart leaks its geometry and textures. */
    dispose(): void {
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          (material as THREE.MeshStandardMaterial).map?.dispose();
          material.dispose();
        }
      });
    },
    onEvent(event: SimEvent): void {
      if (event.type === 'beacon') {
        const ring = rings.reduce((oldest, r) => (r.age > oldest.age ? r : oldest));
        ring.age = 0;
        ring.mesh.visible = true;
        ring.mesh.position.set(event.x, 0.05, event.z);
      } else if (event.type === 'hit') {
        shake = 0.35;
      }
    },
    /** `alpha` is how far this frame sits between the last two simulation ticks. */
    update(alpha: number, dt: number): void {
      clock += dt;
      const px = world.previous.x + (world.player.x - world.previous.x) * alpha;
      const pz = world.previous.z + (world.player.z - world.previous.z) * alpha;
      player.position.set(px, 0, pz);
      player.rotation.y = world.player.heading;
      // Blink while the hit grace period runs, so the player knows they are safe for a moment.
      player.visible = world.grace <= 0 || Math.floor(clock * 14) % 2 === 0;
      bodyMaterial.emissive.setHex(world.grace > 0 ? 0x802020 : 0x000000);

      world.beacons.forEach((beacon, i) => {
        const { group, gem } = beacons[i];
        group.visible = !beacon.taken;
        gem.rotation.y = clock * 1.8 + i;
        gem.position.y = 1 + Math.sin(clock * 2.4 + i) * 0.14;
      });

      world.drones.forEach((drone, i) => {
        const { group, halo } = drones[i];
        group.position.set(drone.x, 0.95 + Math.sin(clock * 3 + i * 2) * 0.1, drone.z);
        halo.rotation.z = clock * 2.5;
      });

      for (const ring of rings) {
        if (!ring.mesh.visible) continue;
        ring.age += dt * 2.2;
        const scale = 0.6 + ring.age * 2.6;
        ring.mesh.scale.setScalar(scale);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - ring.age));
        if (ring.age >= 1) ring.mesh.visible = false;
      }

      shake = Math.max(0, shake - dt);
      const amount = shake * shake * 2.4;
      camera.position.x = Math.sin(clock * 71) * amount;
      camera.lookAt(Math.sin(clock * 53) * amount * 0.4, 0, 0.6);
    },
  };
}

export type View = ReturnType<typeof createView>;
