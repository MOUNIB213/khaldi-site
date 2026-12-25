// المشاهد التي يقودها التمرير (GSAP ScrollTrigger). بلا حركة أو بلا المكتبة تبقى الصفحة كاملة.
{
  const root = document.documentElement;
  const NAME = window.NameModel;
  // قيم يقرؤها stage.js
  const Scene = (window.Scene = { hero: 0, end: 0, turn: 0, wake() {} });

  /* إطار الصورة: مستطيل مفتوح يبدأ من أعلى المنتصف */
  const frame = document.querySelector(".frame");
  const edge = frame.querySelector(".edge path");
  const drawEdge = () => {
    const w = frame.clientWidth, h = frame.clientHeight;
    const e = parseFloat(getComputedStyle(frame).paddingTop) / 2;
    frame.querySelector(".edge").setAttribute("viewBox", `0 0 ${w} ${h}`);
    edge.setAttribute("d", `M${w / 2} ${e}H${e}V${h - e}H${w - e}V${e}H${w / 2}`);
  };
  const edgeSizer = new ResizeObserver(drawEdge);
  edgeSizer.observe(frame);

  if (!window.gsap || !window.ScrollTrigger) {
    NAME.open = 1;
    NAME.wake();
  } else {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => { NAME.open = 1; NAME.wake(); });

    mm.add("(prefers-reduced-motion: no-preference)", (ctx) => {
      root.classList.add("motion");

      // الافتتاح: الكشيدة تمتد، ثم يلتفّ الاسم فيظهر عمقه
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .call(() => { NAME.open = 1; NAME.wake(); Scene.wake(); }, null, 0.25)
        .to(Scene, { turn: 1, duration: 1.2, ease: "power3.inOut", onUpdate: () => Scene.wake() }, 0.7);

      // تفكك الاسم في أول الصفحة، وعودته في آخرها
      gsap.to(Scene, {
        hero: 1, ease: "none", onUpdate: () => Scene.wake(),
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: 0.3, invalidateOnRefresh: true },
      });
      gsap.fromTo(".hero .intro, .hero .top", { autoAlpha: 1, y: 0 }, {
        autoAlpha: 0, y: -40, ease: "power1.in",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "25% top", scrub: true },
      });
      gsap.to(Scene, {
        end: 1, ease: "none", onUpdate: () => Scene.wake(),
        scrollTrigger: { trigger: ".end", start: "top 70%", end: "bottom bottom", scrub: 0.3 },
      });

      // نص الختام يظهر حين تكون الحروف قد ابتعدت عنه (في المسرح المجسّم فقط)
      const talk = document.querySelector(".talk");
      ScrollTrigger.create({
        trigger: ".end", start: "top 70%", end: "bottom bottom",
        onUpdate: (self) => { talk.style.opacity = NAME.staged ? gsap.utils.clamp(0, 1, (self.progress - 0.55) / 0.3) : 1; },
        onRefresh: (self) => { talk.style.opacity = NAME.staged ? gsap.utils.clamp(0, 1, (self.progress - 0.55) / 0.3) : 1; },
      });

      // مشهد فَصْل: الإطار يُرسم أولاً، ثم ثلاث خطوات
      const workBox = document.querySelector(".work");
      const pinned = () => !workBox.classList.contains("flow");
      const fit = () => {
        workBox.classList.add("flow");
        const inner = workBox.querySelector(".pin");
        const tall = matchMedia("(min-width: 900px)").matches
          ? Math.max(...[...inner.children].map((c) => c.offsetHeight)) + 48
          : inner.offsetHeight - 128 + 40;
        // هامش لاختلاف طول نصوص الخطوات
        workBox.classList.toggle("flow", tall + 24 > innerHeight);
      };
      fit();
      ScrollTrigger.addEventListener("refreshInit", fit);
      gsap.fromTo(edge, { strokeDashoffset: 1 }, {
        strokeDashoffset: 0, ease: "none",
        scrollTrigger: { trigger: ".work", start: "top 60%", end: () => (pinned() ? "top top-=20%" : "top top"), scrub: true, invalidateOnRefresh: true },
      });
      const work = ScrollTrigger.create({
        trigger: ".work", start: "top top", end: "bottom bottom",
        onUpdate: (self) => { if (pinned()) window.showStep(Math.min(2, Math.floor(self.progress * 3))); },
      });
      window.goStep = (n) => {
        if (!pinned()) return window.showStep(n);
        scrollTo({ top: work.start + (work.end - work.start) * ((n + 0.5) / 3), behavior: "smooth" });
      };

      // كلمات الخدمات
      let words = [];
      const stretch = () => {
        for (const t of words) { t.scrollTrigger?.kill(); t.kill(); }
        words = window.ServiceWords.map((row) => {
          const v = { s: 0 };
          return gsap.to(v, {
            s: 1, ease: "power2.out", onUpdate: () => row.set(v.s),
            scrollTrigger: { trigger: row.li, start: "top 95%", end: "top 40%", scrub: true, onRefresh: () => row.set(v.s) },
          });
        });
        ScrollTrigger.refresh();
      };
      const onWords = () => ctx.add(stretch);
      stretch();
      addEventListener("words", onWords);

      // الشريط يرتفع ويملأ الشاشة
      gsap.fromTo(".flood i", { scaleY: 0.04 }, {
        scaleY: 1, ease: "power1.in",
        scrollTrigger: { trigger: ".flood", start: "top 90%", end: "bottom bottom", scrub: true },
      });

      return () => {
        root.classList.remove("motion");
        talk.style.opacity = "";
        removeEventListener("words", onWords);
        ScrollTrigger.removeEventListener("refreshInit", fit);
        workBox.classList.remove("flow");
        window.goStep = null;
        window.ServiceWords.forEach((r) => r.set(1));
      };
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }
}
