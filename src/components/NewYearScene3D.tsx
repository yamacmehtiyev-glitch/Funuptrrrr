import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSoftBokehTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(240, 249, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(186, 230, 253, 0.22)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpruceNeedleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#072417';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 8;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.1;
    ctx.strokeStyle =
      i % 7 === 0
        ? '#14532d'
        : i % 5 === 0
          ? '#0b3d26'
          : i % 3 === 0
            ? '#062c1c'
            : '#0f472c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createSnowCrustTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 750; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 3.5;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(255, 255, 255, 0.85)'
        : i % 2 === 0
          ? 'rgba(226, 232, 240, 0.55)'
          : 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  return tex;
}

function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z + 1.5);
  const drift1 = Math.sin(x * 0.16 + 0.5) * Math.cos(z * 0.15) * 0.42;
  const drift2 = Math.sin(x * 0.35 - z * 0.22) * 0.12;
  const mound = Math.max(0, 0.45 - dist * 0.05);
  return drift1 + drift2 + mound;
}

function createFacetedStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

interface NewYearScene3DProps {
  paused?: boolean;
}

export function NewYearScene3D({ paused = false }: NewYearScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    const isSmallViewport = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isSmallViewport,
        powerPreference: 'default',
        alpha: false,
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(
      isSoftwareGl || isSmallViewport ? 1 : Math.min(window.devicePixelRatio || 1, 1.25),
    );
    renderer.shadowMap.enabled = false;
    renderer.setSize(window.innerWidth, window.innerHeight);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };
    const onContextRestored = () => {
      setFallbackActive(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);
    scene.fog = new THREE.FogExp2(0x040918, 0.032);

    const camera = new THREE.PerspectiveCamera(
      44,
      window.innerWidth / window.innerHeight,
      0.1,
      140,
    );
    camera.position.set(0, 4.3, 14.2);
    camera.lookAt(0, 3.6, -1.6);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    // Custom Atmospheric Midnight Aurora Sky Dome
    const skyUniforms = {
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(72, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 zenith = vec3(0.01, 0.024, 0.065);
          vec3 horizon = vec3(0.025, 0.06, 0.14);
          vec3 col = mix(horizon, zenith, smoothstep(0.45, 0.92, h));

          float wave1 = sin(dir.x * 4.5 + uTime * 0.18 + sin(dir.z * 3.0) * 1.4);
          float wave2 = cos(dir.z * 5.2 - uTime * 0.14);
          float band = smoothstep(0.08, 0.42, dir.y) * (1.0 - smoothstep(0.42, 0.82, dir.y));
          float aurora = clamp((wave1 * 0.5 + 0.5) * (wave2 * 0.4 + 0.6), 0.0, 1.0) * band;

          col += vec3(0.06, 0.36, 0.32) * aurora * 0.85;
          col += vec3(0.32, 0.22, 0.07) * aurora * (0.35 + 0.25 * sin(uTime * 0.45 + dir.x * 3.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);
    geometries.push(skyGeo);
    materials.push(skyMat);

    // Balanced Winter Festival Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.65);
    scene.add(hemiLight);

    const moonKeyLight = new THREE.DirectionalLight(0xfff4e0, 1.6);
    moonKeyLight.position.set(9, 15, 11);
    scene.add(moonKeyLight);

    const auroraRimLight = new THREE.DirectionalLight(0x2dd4bf, 0.9);
    auroraRimLight.position.set(-10, 9, -9);
    scene.add(auroraRimLight);

    const warmCoreLight = new THREE.PointLight(0xfbbf24, 4.0, 18, 1.55);
    warmCoreLight.position.set(0, 4.0, 1.2);
    scene.add(warmCoreLight);

    const starCrownLight = new THREE.PointLight(0xfef08a, 3.0, 13, 1.5);
    starCrownLight.position.set(0, 8.2, 0.2);
    scene.add(starCrownLight);

    // Procedural Textures
    const snowTex = createSnowCrustTexture();
    const needleTex = createSpruceNeedleTexture();
    const bokehTex = createSoftBokehTexture();
    textures.push(snowTex, needleTex, bokehTex);

    // Distant Crisp Night Starfield (InstancedMesh)
    const starCount = 120;
    const starDotGeo = new THREE.SphereGeometry(0.075, 5, 5);
    const starDotMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const skyStars = new THREE.InstancedMesh(starDotGeo, starDotMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const radius = 56 + Math.random() * 8;
      dummy.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi) + 4,
        radius * Math.sin(phi) * Math.sin(theta),
      );
      dummy.scale.setScalar(0.5 + Math.random() * 1.1);
      dummy.updateMatrix();
      skyStars.setMatrixAt(i, dummy.matrix);
    }
    skyStars.instanceMatrix.needsUpdate = true;
    skyStars.computeBoundingSphere();
    scene.add(skyStars);
    geometries.push(starDotGeo);
    materials.push(starDotMat);

    // Undulating Snow Drift Terrain
    const groundGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
    const posAttr = groundGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const gx = posAttr.getX(i);
      const gy = posAttr.getY(i);
      posAttr.setZ(i, groundHeightAt(gx, -gy));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: snowTex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    geometries.push(groundGeo);
    materials.push(groundMat);

    // Hero Composite Realistic Spruce Tree Group
    const treeGroup = new THREE.Group();
    const treeBaseY = groundHeightAt(0, -1.8);
    treeGroup.position.set(0, treeBaseY, -1.8);
    scene.add(treeGroup);

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 1.6, 12);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2316,
      roughness: 0.94,
      metalness: 0.03,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.78;
    treeGroup.add(trunk);
    geometries.push(trunkGeo);
    materials.push(trunkMat);

    const spruceMat = new THREE.MeshStandardMaterial({
      color: 0x0e4429,
      map: needleTex,
      roughness: 0.84,
      metalness: 0.04,
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.68,
      metalness: 0.05,
    });
    materials.push(spruceMat, frostMat);

    const tierSpecs = [
      { y: 1.75, r: 2.68, h: 1.75, lobes: 11 },
      { y: 2.52, r: 2.34, h: 1.62, lobes: 10 },
      { y: 3.25, r: 2.02, h: 1.48, lobes: 10 },
      { y: 3.94, r: 1.7, h: 1.36, lobes: 9 },
      { y: 4.58, r: 1.38, h: 1.24, lobes: 9 },
      { y: 5.18, r: 1.06, h: 1.1, lobes: 8 },
      { y: 5.74, r: 0.76, h: 0.96, lobes: 7 },
      { y: 6.26, r: 0.46, h: 0.82, lobes: 6 },
    ];

    tierSpecs.forEach((tier, idx) => {
      const coneGeo = new THREE.ConeGeometry(tier.r, tier.h, 24, 4);
      const cPos = coneGeo.attributes.position;
      for (let i = 0; i < cPos.count; i += 1) {
        const vx = cPos.getX(i);
        const vy = cPos.getY(i);
        const vz = cPos.getZ(i);
        const angle = Math.atan2(vz, vx);
        const radial = Math.hypot(vx, vz);
        if (radial > 0.08) {
          const scallop = 1 + Math.sin(angle * tier.lobes + idx * 1.1) * 0.11;
          cPos.setX(i, vx * scallop);
          cPos.setZ(i, vz * scallop);
          cPos.setY(i, vy - Math.abs(Math.sin(angle * tier.lobes)) * 0.08);
        }
      }
      coneGeo.computeVertexNormals();
      const bough = new THREE.Mesh(coneGeo, spruceMat);
      bough.position.y = tier.y;
      treeGroup.add(bough);
      geometries.push(coneGeo);

      const frostGeo = new THREE.ConeGeometry(tier.r * 0.86, tier.h * 0.34, 24, 1, true);
      const fPos = frostGeo.attributes.position;
      for (let i = 0; i < fPos.count; i += 1) {
        const vx = fPos.getX(i);
        const vz = fPos.getZ(i);
        const angle = Math.atan2(vz, vx);
        const radial = Math.hypot(vx, vz);
        if (radial > 0.05) {
          const scallop = 1 + Math.sin(angle * tier.lobes + idx * 1.1) * 0.1;
          fPos.setX(i, vx * scallop);
          fPos.setZ(i, vz * scallop);
        }
      }
      frostGeo.computeVertexNormals();
      const frost = new THREE.Mesh(frostGeo, frostMat);
      frost.position.y = tier.y + tier.h * 0.25;
      treeGroup.add(frost);
      geometries.push(frostGeo);
    });

    // Spiral Fairy Lights
    const spiralPts: THREE.Vector3[] = [];
    const bulbPositions: THREE.Vector3[] = [];
    const turns = 7.5;
    const steps = 110;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = 1.05 + t * 5.45;
      const radius = THREE.MathUtils.lerp(2.65, 0.3, t) + 0.06;
      const angle = t * Math.PI * 2 * turns;
      const sag = Math.sin(t * Math.PI * 15) * 0.05;
      const pt = new THREE.Vector3(Math.cos(angle) * radius, y - sag, Math.sin(angle) * radius);
      spiralPts.push(pt);
      if (i % 2 === 0 && i > 1 && i < steps - 1) {
        bulbPositions.push(pt.clone());
      }
    }
    const wireCurve = new THREE.CatmullRomCurve3(spiralPts);
    const wireGeo = new THREE.TubeGeometry(wireCurve, 90, 0.015, 5, false);
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      metalness: 0.78,
      roughness: 0.28,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    treeGroup.add(wireMesh);
    geometries.push(wireGeo);
    materials.push(wireMat);

    const bulbGeo = new THREE.SphereGeometry(0.054, 8, 8);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.5,
      roughness: 0.14,
      metalness: 0.08,
    });
    const bulbInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length);
    bulbPositions.forEach((p, idx) => {
      dummy.position.copy(p);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bulbInstanced.setMatrixAt(idx, dummy.matrix);
    });
    bulbInstanced.instanceMatrix.needsUpdate = true;
    bulbInstanced.computeBoundingSphere();
    treeGroup.add(bulbInstanced);
    geometries.push(bulbGeo);
    materials.push(bulbMat);

    // Metallic Ornaments (MeshStandardMaterial avoids expensive clearcoat/PMREM env lookups)
    const baubleGeo = new THREE.SphereGeometry(0.115, 12, 12);
    const baubleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.78,
      roughness: 0.2,
    });
    const baubleCount = 40;
    const baubles = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
    const baublePalette = [
      new THREE.Color(0xf6c453),
      new THREE.Color(0xc81e32),
      new THREE.Color(0x00e5be),
      new THREE.Color(0xfde68a),
    ];
    for (let i = 0; i < baubleCount; i += 1) {
      const t = 0.07 + (i / baubleCount) * 0.83;
      const y = 1.2 + t * 5.05;
      const r = THREE.MathUtils.lerp(2.48, 0.36, t);
      const a = i * 2.39996;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.scale.setScalar(0.82 + (i % 3) * 0.18);
      dummy.updateMatrix();
      baubles.setMatrixAt(i, dummy.matrix);
      baubles.setColorAt(i, baublePalette[i % baublePalette.length]);
    }
    baubles.instanceMatrix.needsUpdate = true;
    if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
    baubles.computeBoundingSphere();
    treeGroup.add(baubles);
    geometries.push(baubleGeo);
    materials.push(baubleMat);

    // Gold Star Topper
    const starShape = createFacetedStarShape(0.45, 0.18, 5);
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      metalness: 0.85,
      roughness: 0.18,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starMesh.position.set(0, 6.95, 0);
    treeGroup.add(starMesh);
    geometries.push(starGeo);
    materials.push(starMat);

    // Gift Boxes + Brass Lanterns
    const giftSpecs = [
      { x: -1.85, z: 1.25, w: 0.78, h: 0.58, d: 0.76, boxCol: 0x9f1239, ribCol: 0xfbbf24, ry: 0.32 },
      { x: 1.75, z: 1.32, w: 0.86, h: 0.64, d: 0.78, boxCol: 0x0f766e, ribCol: 0xfef08a, ry: -0.45 },
      { x: -1.05, z: 1.92, w: 0.58, h: 0.46, d: 0.58, boxCol: 0x1e3a8a, ribCol: 0x5eead4, ry: 0.7 },
      { x: 0.95, z: 1.95, w: 0.62, h: 0.48, d: 0.6, boxCol: 0x881337, ribCol: 0xfde68a, ry: -0.6 },
      { x: 2.4, z: 0.25, w: 0.68, h: 0.52, d: 0.68, boxCol: 0x065f46, ribCol: 0xfbbf24, ry: 0.22 },
    ];
    const ribbonMatCache = new Map<number, THREE.MeshStandardMaterial>();
    giftSpecs.forEach((g) => {
      const gGroup = new THREE.Group();
      const gy = groundHeightAt(g.x, g.z - 1.8) - treeBaseY;
      gGroup.position.set(g.x, gy, g.z);
      gGroup.rotation.y = g.ry;

      const boxGeo = new THREE.BoxGeometry(g.w, g.h, g.d);
      const boxMat = new THREE.MeshStandardMaterial({
        color: g.boxCol,
        roughness: 0.68,
        metalness: 0.1,
      });
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.position.y = g.h / 2;
      gGroup.add(boxMesh);
      geometries.push(boxGeo);
      materials.push(boxMat);

      let ribMat = ribbonMatCache.get(g.ribCol);
      if (!ribMat) {
        ribMat = new THREE.MeshStandardMaterial({
          color: g.ribCol,
          metalness: 0.8,
          roughness: 0.22,
        });
        ribbonMatCache.set(g.ribCol, ribMat);
        materials.push(ribMat);
      }

      const band1Geo = new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.09);
      const band2Geo = new THREE.BoxGeometry(0.09, g.h + 0.02, g.d + 0.02);
      const band1 = new THREE.Mesh(band1Geo, ribMat);
      const band2 = new THREE.Mesh(band2Geo, ribMat);
      band1.position.y = g.h / 2;
      band2.position.y = g.h / 2;
      gGroup.add(band1, band2);
      geometries.push(band1Geo, band2Geo);
      treeGroup.add(gGroup);
    });

    const lanternPositions = [
      { x: -3.2, z: 2.2 },
      { x: 3.1, z: 2.0 },
    ];
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.85,
      roughness: 0.25,
    });
    const lanternCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.0,
      roughness: 0.15,
    });
    materials.push(brassMat, lanternCoreMat);

    lanternPositions.forEach((lp) => {
      const lGroup = new THREE.Group();
      lGroup.position.set(lp.x, groundHeightAt(lp.x, lp.z), lp.z);

      const baseGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.08, 10);
      const glassGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10);
      const roofGeo = new THREE.ConeGeometry(0.22, 0.16, 10);
      const baseMesh = new THREE.Mesh(baseGeo, brassMat);
      baseMesh.position.y = 0.04;
      const glassMesh = new THREE.Mesh(glassGeo, lanternCoreMat);
      glassMesh.position.y = 0.23;
      const roofMesh = new THREE.Mesh(roofGeo, brassMat);
      roofMesh.position.y = 0.45;
      lGroup.add(baseMesh, glassMesh, roofMesh);
      scene.add(lGroup);
      geometries.push(baseGeo, glassGeo, roofGeo);
    });

    // Distant Pine Forest Perimeter
    const bgTreeGeo = new THREE.ConeGeometry(1.25, 5.0, 8);
    const bgTreeMat = new THREE.MeshStandardMaterial({
      color: 0x09241b,
      roughness: 0.9,
      metalness: 0.03,
    });
    const bgTreeCount = 30;
    const bgTrees = new THREE.InstancedMesh(bgTreeGeo, bgTreeMat, bgTreeCount);
    for (let i = 0; i < bgTreeCount; i += 1) {
      const angle = (i / bgTreeCount) * Math.PI * 2;
      const dist = 13.5 + (i % 4) * 4.2;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist - 4;
      const scale = 0.8 + (i % 5) * 0.22;
      const ty = groundHeightAt(tx, tz) + 2.3 * scale;
      dummy.position.set(tx, ty, tz);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      bgTrees.setMatrixAt(i, dummy.matrix);
    }
    bgTrees.instanceMatrix.needsUpdate = true;
    bgTrees.computeBoundingSphere();
    scene.add(bgTrees);
    geometries.push(bgTreeGeo);
    materials.push(bgTreeMat);

    // Lightweight 3D Snowfall
    const snowCount = 450;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    const snowPhases = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i += 1) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 34;
      snowPositions[i * 3 + 1] = Math.random() * 19;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 24 + 3;
      snowSpeeds[i] = 1.0 + Math.random() * 1.8;
      snowPhases[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      size: 0.3,
      map: bokehTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);
    geometries.push(snowGeo);
    materials.push(snowMat);

    // Champagne-Gold Embers
    const emberCount = 80;
    const emberPositions = new Float32Array(emberCount * 3);
    const emberSpeeds = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i += 1) {
      emberPositions[i * 3] = (Math.random() - 0.5) * 18;
      emberPositions[i * 3 + 1] = Math.random() * 11;
      emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 12 + 1;
      emberSpeeds[i] = 0.4 + Math.random() * 0.85;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.24,
      map: bokehTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    emberPoints.frustumCulled = false;
    scene.add(emberPoints);
    geometries.push(emberGeo);
    materials.push(emberMat);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const small = window.innerWidth < 768;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(
        isSoftwareGl || small ? 1 : Math.min(window.devicePixelRatio || 1, 1.25),
      );
    };
    window.addEventListener('resize', onResize);

    const _bulbMat4 = new THREE.Matrix4();
    const _bulbPos = new THREE.Vector3();
    const _bulbQuat = new THREE.Quaternion();
    const _bulbScale = new THREE.Vector3();

    let frameId = 0;
    let disposed = false;
    let lastRenderMs = 0;
    let simElapsed = 0;
    const frameIntervalMs = isSoftwareGl ? 65 : 33;

    // Initial render
    renderer.render(scene, camera);

    const loop = (nowMs: number) => {
      if (disposed) return;
      frameId = requestAnimationFrame(loop);

      if (pausedRef.current || document.hidden || prefersReducedMotion) {
        lastRenderMs = nowMs;
        return;
      }

      const elapsedSinceLast = nowMs - lastRenderMs;
      if (elapsedSinceLast < frameIntervalMs) {
        return;
      }
      const delta = Math.min(elapsedSinceLast / 1000 || 0.033, 0.08);
      lastRenderMs = nowMs;
      simElapsed += delta;

      skyUniforms.uTime.value = simElapsed;

      const targetCamX = pointerX * 0.9 + Math.sin(simElapsed * 0.28) * 0.55;
      const targetCamY = 4.25 - pointerY * 0.35 + Math.cos(simElapsed * 0.32) * 0.16;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.0, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.0, delta);
      camera.lookAt(0, 3.6, -1.6);

      treeGroup.rotation.y = Math.sin(simElapsed * 0.24) * 0.14;
      starMesh.rotation.y = simElapsed * 0.95;
      warmCoreLight.intensity = 4.0 + Math.sin(simElapsed * 2.6) * 0.85;
      starCrownLight.intensity = 3.0 + Math.sin(simElapsed * 3.5) * 0.65;

      for (let i = 0; i < bulbPositions.length; i += 1) {
        const s = 0.72 + 0.42 * Math.sin(simElapsed * 3.8 + i * 0.65);
        _bulbPos.copy(bulbPositions[i]);
        _bulbScale.set(s, s, s);
        _bulbMat4.compose(_bulbPos, _bulbQuat, _bulbScale);
        bulbInstanced.setMatrixAt(i, _bulbMat4);
      }
      bulbInstanced.instanceMatrix.needsUpdate = true;

      const sArr = snowGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < snowCount; i += 1) {
        const idx = i * 3;
        sArr[idx + 1] -= snowSpeeds[i] * delta;
        sArr[idx] += (0.14 + Math.sin(simElapsed * 0.7 + snowPhases[i]) * 0.38) * delta;
        if (sArr[idx + 1] < -0.5) {
          sArr[idx + 1] = 18.5;
          sArr[idx] = (Math.random() - 0.5) * 36;
        }
      }
      snowGeo.attributes.position.needsUpdate = true;

      const eArr = emberGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < emberCount; i += 1) {
        const idx = i * 3;
        eArr[idx + 1] += emberSpeeds[i] * delta;
        eArr[idx] += Math.cos(simElapsed + i) * 0.16 * delta;
        if (eArr[idx + 1] > 10.5) {
          eArr[idx + 1] = 0.2;
          eArr[idx] = (Math.random() - 0.5) * 16;
        }
      }
      emberGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    };

    if (!prefersReducedMotion) {
      frameId = requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {fallbackActive ? (
        <>
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse at 50% 22%, rgba(20, 83, 45, 0.42), rgba(10, 20, 42, 0.92) 55%, #030712 100%)',
            }}
          />
          <div className="ny-snow-css-layer absolute -inset-y-24 inset-x-0 pointer-events-none opacity-65" />
        </>
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(3, 7, 18, 0.08) 0%, rgba(3, 7, 18, 0.22) 60%, rgba(3, 7, 18, 0.52) 100%)',
        }}
      />
    </div>
  );
}
