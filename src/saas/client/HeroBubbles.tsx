/**
 * Soft floating 3D bubbles behind the landing hero (three.js).
 * Loaded lazily, paused when off-screen or in a background tab, and skipped when the visitor prefers reduced motion.
 */
import React, { useEffect, useRef } from 'react';

export default function HeroBubbles({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let disposed = false;
    let cleanup = () => {};

    import('three').then((THREE) => {
      if (disposed || !host) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      } catch {
        return; // WebGL unavailable: the CSS gradient background remains
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x000000, 0);
      host.appendChild(renderer.domElement);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.z = 14;

      scene.add(new THREE.AmbientLight(0xffffff, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(4, 6, 8);
      scene.add(key);
      const rim = new THREE.PointLight(0x7dd3fc, 40, 40);
      rim.position.set(-8, -4, 6);
      scene.add(rim);

      const palette = [0x4ea8ff, 0x7cc4ff, 0xb9e0ff, 0x2f8bff, 0xffffff, 0x9ad0ff];
      const geometry = new THREE.SphereGeometry(1, 40, 40);
      const small = window.innerWidth < 640;
      const count = small ? 10 : 18;
      const bubbles: Array<{ mesh: InstanceType<typeof THREE.Mesh>; speed: number; phase: number; drift: number; baseX: number; baseY: number }> = [];

      for (let i = 0; i < count; i++) {
        const material = new THREE.MeshPhysicalMaterial({
          color: palette[i % palette.length],
          roughness: 0.15,
          metalness: 0,
          transmission: 0.55,
          thickness: 1.2,
          transparent: true,
          opacity: 0.38 + Math.random() * 0.25,
          clearcoat: 1,
          clearcoatRoughness: 0.2,
        });
        const mesh = new THREE.Mesh(geometry, material);
        const scale = 0.35 + Math.random() * (i % 5 === 0 ? 1.9 : 0.9);
        mesh.scale.setScalar(scale);
        const baseX = (Math.random() - 0.5) * 30;
        const baseY = (Math.random() - 0.5) * 14;
        mesh.position.set(baseX, baseY, -6 + Math.random() * 9);
        scene.add(mesh);
        bubbles.push({ mesh, speed: 0.15 + Math.random() * 0.35, phase: Math.random() * Math.PI * 2, drift: 0.4 + Math.random() * 0.9, baseX, baseY });
      }

      const resize = () => {
        const w = host.clientWidth || 1;
        const h = host.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      const pointer = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener('pointermove', onMove, { passive: true });

      let visible = true;
      const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0 });
      io.observe(host);

      let raf = 0;
      const start = performance.now();
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible || document.hidden) return;
        const t = (performance.now() - start) / 1000;
        for (const b of bubbles) {
          b.mesh.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * b.drift;
          b.mesh.position.x = b.baseX + Math.cos(t * b.speed * 0.6 + b.phase) * b.drift * 0.6;
        }
        camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.03;
        camera.position.y += (-pointer.y * 0.6 - camera.position.y) * 0.03;
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
      };
      tick();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener('pointermove', onMove);
        geometry.dispose();
        bubbles.forEach((b) => (b.mesh.material as InstanceType<typeof THREE.Material>).dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch(() => {});

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
