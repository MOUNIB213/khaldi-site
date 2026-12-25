// الاسم المجسّم (Three.js). إن تعذّر WebGL أو طُلب تقليل الحركة يبقى الاسم المسطح.
{
  const NAME = window.NameModel;
  const Scene = window.Scene;
  const root = document.documentElement;
  const canvas = document.getElementById("stage");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let renderer = null;
  if (window.THREE && window.gsap && !calm.matches) {
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { renderer = null; }
  }
  if (renderer) start();

  function start() {
    const { H, BASE, BAR } = NAME;
    const D = 340; // سماكة الحرف بوحدات الخط
    const FOV = 26;
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 10000);
    const name = new THREE.Group();
    scene.add(name);

    // مجموع الضوء على الوجه الأمامي = 1، فتطابق ألوانه ألوان الصفحة
    const sky = new THREE.HemisphereLight(0xffffff, 0xd6e8ff, 1.25);
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    scene.add(sky, sun, sun.target);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: 0x0a3a80, opacity: 0 }));
    wall.receiveShadow = true;
    scene.add(wall);

    const paint = (front, side) => [
      new THREE.MeshLambertMaterial({ color: front }), new THREE.MeshLambertMaterial({ color: side }),
    ];
    const inkPaint = paint(0x07142b, 0x4f97f5);
    const bluePaint = paint(0x0a5cff, 0x0743c4);
    const barPaint = [bluePaint[1], bluePaint[1], bluePaint[1], bluePaint[1], bluePaint[0], bluePaint[0]];

    const loader = new THREE.SVGLoader();
    const barBox = new THREE.BoxGeometry(1, BAR, D);
    const pieces = [];
    NAME.lines.forEach((line, row) => line.letters.forEach((letter, k) => {
      const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${letter.d}"/></svg>`);
      const shapes = paths.flatMap((p) => p.toShapes());
      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: D, curveSegments: 10, bevelEnabled: true, bevelThickness: 8, bevelSize: 4, bevelOffset: -4, bevelSegments: 1,
      });
      geo.rotateX(Math.PI); // محور y في SVG إلى الأسفل
      geo.computeBoundingBox();
      const c = geo.boundingBox.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -c.y, -c.z);
      const mesh = new THREE.Mesh(geo, inkPaint);
      let bar = null;
      if (letter.join) {
        bar = new THREE.Mesh(barBox, barPaint);
        bar.castShadow = true;
        name.add(bar);
      }
      mesh.castShadow = true;
      name.add(mesh);
      // اتجاه تطاير ثابت لكل حرف
      const a = pieces.length * 2.4 + 0.6;
      pieces.push({
        letter, row, mesh, bar, c, hop: { z: 0, ry: 0 }, main: row === 1 && k === 0,
        fly: { x: Math.cos(a), y: Math.sin(a) * 0.8, z: 0.5 + 0.5 * Math.sin(a * 1.7), rx: Math.sin(a) * 2.2, ry: Math.cos(a * 1.3) * 2.6, rz: Math.sin(a * 0.7) * 1.4 },
      });
    }));

    /* ---------- القياس: كل لوحة تعرف مكان الاسم داخل الشاشة المثبتة ---------- */
    const boards = [["name", ".hero", 0.58], ["name-end", ".end", 0.42]].map(([id, sec, share]) => {
      const section = document.querySelector(sec);
      return { svg: document.getElementById(id), section, pin: section.querySelector(".pin"), share };
    });
    let vw = 0, vh = 0, board = null;
    const size = () => {
      vw = canvas.clientWidth; vh = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh;
      const far = vh / 2 / Math.tan((FOV * Math.PI) / 360);
      camera.position.z = far;
      camera.near = far / 20; camera.far = far * 4;
      camera.updateProjectionMatrix();
      for (const b of boards) {
        const w = b.svg.clientWidth;
        b.W = NAME.widthFor(w, Math.min(w * 0.7, innerHeight * b.share));
        b.svg.setAttribute("viewBox", `0 0 ${b.W} ${H}`);
        const r = b.svg.getBoundingClientRect(), p = b.pin.getBoundingClientRect();
        b.s = r.width / b.W;
        b.cx = r.left + r.width / 2 - vw / 2;
        b.cy = vh / 2 - (r.top - p.top + r.height / 2);
      }
      const big = Math.max(vw, vh);
      sun.position.set(-0.22 * big, 0.42 * big, 1.1 * big);
      Object.assign(sun.shadow.camera, { left: -big, right: big, top: big, bottom: -big, near: 1, far: big * 4 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 1.5;
      wall.scale.set(big * 4, big * 4, 1);
      root.style.setProperty("--band", `${(BAR * boards[0].s).toFixed(1)}px`);
      board = null; // تُعاد التهيئة في الإطار التالي
      Scene.wake();
    };

    /* ---------- المؤشر: ميل خفيف، وسحب يدوّر، ونقرة تقفز بالحرف ---------- */
    const tilt = { x: 0, y: 0 };
    const spin = { y: 0 };
    const wake = () => Scene.wake();
    const tiltX = gsap.quickTo(tilt, "x", { duration: 0.6, ease: "power3.out", onUpdate: wake });
    const tiltY = gsap.quickTo(tilt, "y", { duration: 0.6, ease: "power3.out", onUpdate: wake });
    let drag = null;
    const ray = new THREE.Raycaster();
    const hopAt = (e) => {
      ray.setFromCamera(new THREE.Vector2((e.clientX / vw) * 2 - 1, 1 - (e.clientY / vh) * 2), camera);
      const hit = ray.intersectObjects(pieces.map((p) => p.mesh))[0];
      const p = hit && pieces.find((q) => q.mesh === hit.object);
      if (!p || gsap.isTweening(p.hop)) return;
      gsap.timeline({ onUpdate: wake })
        .to(p.hop, { z: 620, ry: Math.PI, duration: 0.35, ease: "power2.out" })
        .to(p.hop, { z: 0, ry: Math.PI * 2, duration: 0.5, ease: "back.out(1.4)" })
        .set(p.hop, { ry: 0 });
    };
    for (const b of boards) {
      b.svg.addEventListener("pointermove", (e) => {
        if (drag) {
          drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x0));
          spin.y += (e.clientX - drag.x) * 0.006;
          drag.x = e.clientX;
          wake();
          if (e.pointerType !== "mouse") return;
        }
        const r = b.svg.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        NAME.pointer = Math.min(1, Math.max(0, 1 - px));
        tiltY((px - 0.5) * 0.4);
        tiltX((py - 0.5) * 0.26);
      });
      b.svg.addEventListener("pointerdown", (e) => {
        gsap.killTweensOf(spin);
        drag = { x: e.clientX, x0: e.clientX, moved: 0 };
        b.svg.setPointerCapture(e.pointerId);
        b.svg.classList.add("held");
      });
      const drop = (e) => {
        if (!drag) return;
        if (e.type === "pointerup" && drag.moved < 6) hopAt(e);
        drag = null;
        b.svg.classList.remove("held");
        const home = Math.round(spin.y / (Math.PI * 2)) * Math.PI * 2;
        gsap.to(spin, { y: home, duration: 1.1, ease: "elastic.out(1,0.7)", onUpdate: wake, onComplete: () => { spin.y = 0; } });
      };
      b.svg.addEventListener("pointerup", drop);
      b.svg.addEventListener("pointercancel", drop);
      b.svg.addEventListener("pointerleave", () => { if (!drag) { NAME.pointer = null; tiltX(0); tiltY(0); wake(); } });
    }

    /* ---------- الرسم: فقط عند وجود حركة وظهور الاسم ---------- */
    const mix = (a, b, t) => a + (b - a) * t;
    const pose = (b, s) => {
      const k = b.s, e = s * s, calmDown = 1 - Math.min(1, s * 1.15);
      const reach = (1.5 * Math.max(vw, vh)) / k;
      const turned = Scene.turn * calmDown;
      name.position.set(b.cx, b.cy, 0);
      name.scale.setScalar(k * mix(1, 0.92, turned));
      name.rotation.set(0.17 * turned + tilt.x * calmDown, -0.34 * turned + tilt.y * calmDown + spin.y, 0);
      for (const p of pieces) {
        const { letter: l, mesh, c, fly, hop, bar } = p;
        const y0 = H / 2 - BASE[p.row];
        mesh.position.set(l.x - b.W / 2 + c.x + fly.x * reach * e, y0 + c.y + fly.y * reach * e, c.z + hop.z + fly.z * reach * 0.35 * e);
        mesh.rotation.set(fly.rx * e, hop.ry + fly.ry * e, fly.rz * e);
        if (!bar) continue;
        const x = l.x - l.gap / 2 - b.W / 2, y = y0 + BAR / 2;
        bar.rotation.set(0, 0, 0);
        if (p.main) {
          // هذه الكشيدة تنزل إلى أسفل الشاشة وتصير الشريط الذي يبدأ به القسم التالي
          const t = Math.min(1, s * 1.1) ** 1.5;
          bar.scale.x = Math.max(1, mix(l.gap, (1.3 * vw) / k, t));
          bar.position.set(mix(x, -b.cx / k, t), mix(y, (-vh / 2 - b.cy) / k + BAR / 2, t), -D / 2);
        } else {
          bar.scale.x = Math.max(1, l.gap * (1 - s * 0.6));
          bar.position.set(x - fly.x * reach * e, y - fly.y * reach * e, -D / 2);
          bar.rotation.set(0, fly.ry * e, fly.rz * e * 1.5);
        }
      }
      wall.position.z = -k * D - b.svg.clientWidth * 0.16;
      wall.material.opacity = 0.3 * Scene.turn * (1 - s);
    };

    let awake = 0, last = 0, ticking = false;
    Scene.wake = () => {
      awake = performance.now() + 250;
      if (ticking) return;
      ticking = true;
      last = performance.now();
      gsap.ticker.add(tick);
    };
    const tick = () => {
      const now = performance.now(), dt = now - last;
      last = now;
      if (now > awake || document.hidden) {
        ticking = false;
        gsap.ticker.remove(tick); // لا عمل حين يسكن كل شيء
        return;
      }
      const heroOn = boards[0].section.getBoundingClientRect().bottom > 0;
      const endOn = !heroOn && boards[1].section.getBoundingClientRect().top < vh;
      const next = heroOn ? boards[0] : endOn ? boards[1] : null;
      if (!next) return;
      const fresh = next !== board;
      board = next;
      NAME.W = board.W;
      if (fresh && Scene.turn === 1) {
        for (const line of NAME.lines) line.share(NAME.W, NAME.open, null).forEach((g, i) => { line.joins[i].gap = g; });
      }
      if (NAME.step(dt)) Scene.wake();
      pose(board, board === boards[0] ? Scene.hero : 1 - Scene.end);
      renderer.render(scene, camera);
    };

    // الرجوع إلى الاسم المسطح: عند فقد WebGL، أو تفعيل «تقليل الحركة» والموقع مفتوح
    const leave = () => {
      if (!NAME.staged) return;
      gsap.ticker.remove(tick);
      Scene.wake = () => {};
      root.classList.remove("stage");
      NAME.staged = false;
      removeEventListener("resize", size);
      NAME.pointer = null;
      Object.assign(NAME, flat);
      NAME.open = 1;
      NAME.layout();
      ScrollTrigger.refresh();
    };
    canvas.addEventListener("webglcontextlost", leave);
    calm.addEventListener("change", (e) => { if (e.matches) leave(); });
    const flat = { wake: NAME.wake, layout: NAME.layout };

    NAME.staged = true;
    NAME.wake = () => Scene.wake();
    NAME.layout = () => size();
    root.classList.add("stage");
    size();
    addEventListener("resize", size);
    addEventListener("scroll", wake, { passive: true });
    ScrollTrigger.refresh();
  }
}
