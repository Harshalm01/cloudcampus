import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { usePerformance } from "../lib/perfContext";
import type { DatabaseItem, ProjectItem, PublicAccessStatus } from "../types/system";

export interface InfraNodeMeta {
  id: string;
  kind: "host" | "project" | "database" | "tunnel";
  label: string;
  status: string;
  detail: string;
}

interface InfrastructureCore3DProps {
  hostname: string;
  projects: ProjectItem[];
  databases: DatabaseItem[];
  publicAccess: PublicAccessStatus | null;
}

export function InfrastructureCore3D({
  hostname,
  projects,
  databases,
  publicAccess,
}: InfrastructureCore3DProps) {
  const { performanceMode, reducedMotion } = usePerformance();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [selected, setSelected] = useState<InfraNodeMeta | null>(null);

  const nodes = useMemo<InfraNodeMeta[]>(() => {
    const list: InfraNodeMeta[] = [
      {
        id: "host-core",
        kind: "host",
        label: hostname || "Local Host",
        status: "online",
        detail: "Primary Personal Cloud Core",
      },
    ];
    for (const p of projects.slice(0, 8)) {
      list.push({
        id: `proj-${p.id}`,
        kind: "project",
        label: p.name,
        status: p.status,
        detail: `${p.detected_framework}${p.local_url ? ` • ${p.local_url}` : ""}`,
      });
    }
    for (const d of databases.slice(0, 6)) {
      list.push({
        id: `db-${d.id}`,
        kind: "database",
        label: d.name,
        status: d.status,
        detail: `${d.engine} ${d.version} • :${d.port}`,
      });
    }
    if (publicAccess?.tunnel.status === "active" && publicAccess.tunnel.public_url) {
      list.push({
        id: "tunnel-active",
        kind: "tunnel",
        label: "Cloudflare Tunnel",
        status: "active",
        detail: publicAccess.tunnel.public_url,
      });
    }
    return list;
  }, [hostname, projects, databases, publicAccess]);

  const useFallback = performanceMode || reducedMotion || webglFailed;

  useEffect(() => {
    if (useFallback) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 320;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.8, 7.2);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xf5f3ee, 0.8);
    const point = new THREE.PointLight(0x34d399, 2.2, 20);
    point.position.set(3, 4, 4);
    const goldLight = new THREE.PointLight(0xd4af37, 1.6, 20);
    goldLight.position.set(-4, -2, 3);
    scene.add(ambient, point, goldLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Central Host Core
    const coreGeo = new THREE.OctahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x16161d,
      metalness: 0.7,
      roughness: 0.25,
      wireframe: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    const wireGeo = new THREE.OctahedronGeometry(1.02, 1);
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, wireframe: true, transparent: true, opacity: 0.45 });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);

    const ringGeo = new THREE.TorusGeometry(1.6, 0.018, 12, 72);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.35 });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.3;

    coreMesh.userData = { meta: nodes[0] };
    rootGroup.add(coreMesh, wireMesh, ringMesh);

    const interactiveMeshes: THREE.Object3D[] = [coreMesh];
    const orbitingMeshes: { mesh: THREE.Mesh; radius: number; speed: number; angle: number; y: number }[] = [];

    // Orbiting real nodes
    const satellites = nodes.slice(1);
    satellites.forEach((meta, idx) => {
      const angle = (idx / Math.max(satellites.length, 1)) * Math.PI * 2;
      const radius = 2.35 + (idx % 2) * 0.55;
      const y = ((idx % 3) - 1) * 0.55;

      const color =
        meta.kind === "project"
          ? meta.status === "running"
            ? 0x34d399
            : 0x52525b
          : meta.kind === "database"
          ? meta.status === "running"
            ? 0x38bdf8
            : 0x52525b
          : 0xd4af37;

      const geo =
        meta.kind === "database"
          ? new THREE.CylinderGeometry(0.18, 0.18, 0.32, 16)
          : new THREE.SphereGeometry(0.2, 18, 18);
      const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.3 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      mesh.userData = { meta };

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        mesh.position.clone(),
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.25 });
      const line = new THREE.Line(lineGeo, lineMat);

      rootGroup.add(mesh, line);
      interactiveMeshes.push(mesh);
      orbitingMeshes.push({ mesh, radius, speed: 0.18 + (idx % 3) * 0.05, angle, y });
    });

    // Subtle starfield particles (< 90)
    const pCount = 80;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 12;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 7;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xb8b2a6, size: 0.03, transparent: true, opacity: 0.35 });
    scene.add(new THREE.Points(pGeo, pMat));

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let targetRotX = 0;
    let targetRotY = 0;

    function onPointerMove(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      targetRotY = pointer.x * 0.28;
      targetRotX = -pointer.y * 0.18;
    }

    function onClick(e: MouseEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.meta) {
        setSelected(hits[0].object.userData.meta as InfraNodeMeta);
      }
    }

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("click", onClick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(container);

    let raf = 0;
    let lastT = performance.now();
    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (!visible || document.hidden) return;
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;

      coreMesh.rotation.y += dt * 0.35;
      wireMesh.rotation.y -= dt * 0.22;
      ringMesh.rotation.z += dt * 0.18;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.06;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("click", onClick);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [nodes, useFallback]);

  if (useFallback) {
    return (
      <div className="relative h-72 w-full rounded-2xl bg-[#09090D] border border-white/[0.08] flex items-center justify-center overflow-hidden p-4">
        <svg viewBox="0 0 420 220" className="w-full h-full max-w-md">
          <circle cx="210" cy="110" r="68" fill="none" stroke="rgba(52,211,153,0.22)" strokeDasharray="4 4" />
          <circle cx="210" cy="110" r="24" fill="#16161D" stroke="#D4AF37" strokeWidth="1.5" />
          <text x="210" y="114" textAnchor="middle" fill="#F5F3EE" fontSize="9" fontFamily="monospace">
            CORE
          </text>
          {nodes.slice(1).map((n, idx) => {
            const angle = (idx / Math.max(nodes.length - 1, 1)) * Math.PI * 2;
            const x = 210 + Math.cos(angle) * 86;
            const y = 110 + Math.sin(angle) * 68;
            const color =
              n.kind === "project" ? "#34D399" : n.kind === "database" ? "#38BDF8" : "#D4AF37";
            return (
              <g key={n.id} onClick={() => setSelected(n)} className="cursor-pointer">
                <line x1="210" y1="110" x2={x} y2={y} stroke={color} strokeOpacity="0.35" />
                <circle cx={x} cy={y} r="7" fill={color} />
                <text x={x} y={y + 16} textAnchor="middle" fill="#B8B2A6" fontSize="8" fontFamily="monospace">
                  {n.label.slice(0, 12)}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="absolute bottom-3 left-4 text-[11px] font-mono text-[#71717A]">
          {selected ? `${selected.label} — ${selected.detail}` : "SVG Topology (Performance Mode / Non-WebGL)"}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-72 w-full rounded-2xl bg-[#09090D]/90 border border-white/[0.08] overflow-hidden">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-3 left-4 flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[#B8B2A6]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
        Interactive 3D Topology • Click a node
      </div>
      {selected && (
        <div className="absolute bottom-3 left-4 right-4 sm:right-auto bg-[#0D0D10]/95 border border-white/10 rounded-xl px-3.5 py-2 text-xs flex items-center justify-between gap-4">
          <div>
            <span className="font-medium text-[#F5F3EE]">{selected.label}</span>
            <span className="ml-2 font-mono text-[11px] text-[#B8B2A6]">{selected.detail}</span>
          </div>
          <span className="font-mono text-[10px] uppercase text-[#34D399]">{selected.status}</span>
        </div>
      )}
    </div>
  );
}

