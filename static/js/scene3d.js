// 3D hero background (Three.js): soft floating amber shards and rings. Pointer parallax, paused when hidden.
export function startScene() {
  const canvas = document.getElementById("stage");
  if (!window.THREE || !canvas) return;
  const T = THREE, host = canvas.parentElement;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 9);
  scene.add(new T.AmbientLight(0xffffff, 0.8));
  const key = new T.PointLight(0xff8a2a, 1.8, 40); key.position.set(5, 6, 6); scene.add(key);
  const fill = new T.PointLight(0xffd7a8, 1.1, 40); fill.position.set(-6, -2, 5); scene.add(fill);

  const colors = [0xff7a18, 0xffa13d, 0xffc47a, 0xf05a00, 0xffe0b8];
  const shards = [];
  for (let i = 0; i < 26; i++) {
    const geo = i % 4 === 0 ? new T.TorusGeometry(0.2 + Math.random() * 0.2, 0.04, 8, 28) : new T.OctahedronGeometry(0.07 + Math.random() * 0.15);
    const s = new T.Mesh(geo, new T.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.35, metalness: 0.25, transparent: true, opacity: 0.85 }));
    s.position.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 8, -Math.random() * 6);
    s.userData = { spin: Math.random() * 0.02 + 0.004, bob: Math.random() * Math.PI * 2 };
    shards.push(s); scene.add(s);
  }

  let mx = 0, my = 0;
  host.addEventListener("pointermove", (e) => { const r = host.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; });
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t = 0;
  (function loop() {
    requestAnimationFrame(loop);
    if (!canvas.offsetParent) return; // home view hidden: skip rendering
    t += 0.01;
    if (!reduce) {
      shards.forEach((s) => { s.rotation.x += s.userData.spin; s.rotation.y += s.userData.spin * 1.3; s.position.y += Math.sin(t + s.userData.bob) * 0.003; });
      camera.position.x += (mx * 1.2 - camera.position.x) * 0.04;
      camera.position.y += (-my * 0.8 - camera.position.y) * 0.04;
    }
    renderer.render(scene, camera);
  })();
}
