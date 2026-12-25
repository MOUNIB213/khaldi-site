{
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  root.classList.add("js");

  /* ---------- الحروف: كل سطر يملأ عرضه، والكشيدة تأخذ ما بقي من المساحة ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const BAR = 148; // سماكة الوصلة في الخط نفسه
  const SPACE = 300;
  const make = (parent, tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return parent.appendChild(e);
  };

  // سطر من الحروف: مواضعها فقط، يرسمها SVG هنا أو Three.js في stage.js
  class Line {
    constructor(words) {
      this.letters = words.flatMap((word, i) => word.map((l, k) => ({ ...l, gap: 0, before: i && !k ? SPACE : 0 })));
      this.joins = this.letters.filter((l) => l.join);
      this.natural = this.letters.reduce((s, l) => s + l.w + l.before, 0);
    }
    // توزيع المساحة الحرة على الوصلات؛ الأقرب إلى المؤشر يأخذ أكثر
    share(width, open, pointer) {
      const free = Math.max(0, width - this.natural) * open;
      const n = this.joins.length;
      const weight = this.joins.map((_, i) =>
        pointer === null ? 1 : 0.08 + Math.exp(-(((pointer - (i + 0.5) / n) * n * 0.95) ** 2)));
      const sum = weight.reduce((a, b) => a + b, 0);
      return weight.map((w) => (free * w) / sum);
    }
    place(width) {
      let x = width;
      for (const l of this.letters) {
        x -= l.w + l.before;
        l.x = x;
        x -= l.gap;
      }
    }
  }

  // رسم سطر في SVG
  class Ink {
    constructor(svg, line, base) {
      this.line = line;
      this.base = base;
      this.g = make(svg, "g", {});
      this.bars = line.letters.map((l) => (l.join ? make(this.g, "rect", { y: base - BAR, height: BAR }) : null));
      this.paths = line.letters.map((l) => make(this.g, "path", { d: l.d }));
    }
    draw(width) {
      this.line.place(width);
      this.line.letters.forEach((l, i) => {
        this.paths[i].setAttribute("transform", `translate(${l.x.toFixed(1)} ${this.base})`);
        this.bars[i]?.setAttribute("x", (l.x - l.gap).toFixed(1));
        this.bars[i]?.setAttribute("width", l.gap.toFixed(1));
      });
    }
  }

  /* الاسم: نموذج واحد يظهر في أول الصفحة وآخرها */
  const NAME = {
    H: 2440, BASE: [850, 1950], BAR, W: 4000,
    lines: window.LETTERS.name.map((words) => new Line(words)),
    open: 0, pointer: null,
    // يقرّب الوصلات من أهدافها، ويعيد true ما دامت تتحرك
    step(dt) {
      const ease = still.matches ? 1 : 1 - Math.exp(-Math.max(0, Math.min(dt, 50)) / 130);
      let moving = false;
      for (const line of this.lines) {
        line.share(this.W, this.open, this.pointer).forEach((to, i) => {
          const d = to - line.joins[i].gap;
          if (Math.abs(d) > 0.5) moving = true;
          line.joins[i].gap += Math.abs(d) <= 0.5 ? d : d * ease;
        });
        line.place(this.W);
      }
      return moving;
    },
    widthFor: (w, h) => Math.max(3500, (2440 * w) / h),
  };
  window.NameModel = NAME;

  const signs = [$("name"), $("name-end")].map((svg) => ({
    svg, inks: NAME.lines.map((l, i) => new Ink(svg, l, NAME.BASE[i])),
  }));
  let frame = 0;
  let last = 0;
  let live = signs[0];
  const measure = (sign) => {
    const w = sign.svg.clientWidth;
    if (!w) return;
    const share = sign === signs[0] ? 0.58 : 0.42;
    NAME.W = NAME.widthFor(w, Math.min(w * 0.7, innerHeight * share));
    sign.svg.setAttribute("viewBox", `0 0 ${NAME.W} ${NAME.H}`);
  };
  const settle = (sign) => {
    measure(sign);
    for (const l of NAME.lines) l.share(NAME.W, sign === live ? NAME.open : 1, null).forEach((g, i) => { l.joins[i].gap = g; });
    for (const ink of sign.inks) ink.draw(NAME.W);
  };
  const step = (now) => {
    const moving = NAME.step(now - last);
    last = now;
    for (const ink of live.inks) ink.draw(NAME.W);
    frame = moving ? requestAnimationFrame(step) : 0;
  };
  NAME.wake = () => {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  };
  NAME.layout = () => { settle(signs[1]); settle(signs[0]); };
  const follow = (e) => {
    if (still.matches || NAME.staged) return;
    live = signs.find((s) => s.svg === e.currentTarget);
    measure(live);
    const r = live.svg.getBoundingClientRect();
    NAME.pointer = Math.min(1, Math.max(0, (r.right - e.clientX) / r.width));
    NAME.wake();
  };
  const release = () => { if (!NAME.staged) { NAME.pointer = null; NAME.wake(); } };
  for (const { svg } of signs) {
    svg.addEventListener("pointermove", follow);
    svg.addEventListener("pointerdown", follow);
    svg.addEventListener("pointerleave", release);
    svg.addEventListener("pointercancel", release);
  }
  const sizer = new ResizeObserver(() => NAME.layout());
  sizer.observe(signs[0].svg);
  NAME.open = still.matches ? 1 : 0;
  NAME.layout();

  /* كلمات الخدمات: تمتد مع التمرير (scenes.js)، وممتدة كاملة بدونه */
  const narrow = matchMedia("(max-width: 700px)");
  window.ServiceWords = [];
  const buildWords = () => {
    window.ServiceWords = [];
    for (const li of document.querySelectorAll("[data-word]")) {
      li.querySelector(".word, .latin")?.remove();
      const title = li.querySelector("h3");
      const row = { li, s: 1 };
      if (root.lang === "en") {
        const div = document.createElement("div");
        div.className = "latin";
        div.setAttribute("aria-hidden", "true");
        div.textContent = title.querySelector("[lang=en]").textContent;
        title.after(div);
        title.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
        row.set = (s) => { row.s = s; div.style.setProperty("--s", s); };
      } else {
        title.style.cssText = "";
        const words = window.LETTERS[li.dataset.word][0];
        const W = narrow.matches ? 5700 : 9000;
        const svg = document.createElementNS(NS, "svg");
        svg.classList.add("word");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        title.after(svg);
        const rows = narrow.matches ? words.map((w) => [w]) : [words];
        const inks = rows.map((r, i) => new Ink(svg, new Line(r), i * 1350));
        row.set = (s) => {
          row.s = s;
          for (const ink of inks) {
            ink.line.share(W, s, null).forEach((g, i) => { ink.line.joins[i].gap = g; });
            ink.draw(W);
          }
        };
        row.set(1);
        const box = svg.getBBox();
        svg.setAttribute("viewBox", `0 ${Math.floor(box.y)} ${W} ${Math.ceil(box.height)}`);
      }
      row.set(1);
      window.ServiceWords.push(row);
    }
    dispatchEvent(new Event("words"));
  };
  narrow.addEventListener("change", buildWords);

  /* مشهد فَصْل: زر كل خطوة يختار ما تعرضه الصورة */
  const steps = [...document.querySelectorAll(".steps li")];
  const frameBox = document.querySelector(".frame");
  window.showStep = (n) => {
    if (+frameBox.dataset.step === n && steps[n].classList.contains("on")) return;
    frameBox.dataset.step = n;
    steps.forEach((li, i) => {
      li.classList.toggle("on", i === n);
      li.firstElementChild.setAttribute("aria-expanded", i === n);
    });
  };
  steps.forEach((li, i) => {
    li.firstElementChild.setAttribute("aria-expanded", i === 0);
    li.firstElementChild.onclick = () => (window.goStep ? window.goStep(i) : window.showStep(i));
  });

  /* ---------- روابط التواصل من links.js ---------- */
  const LABELS = {
    email: ["البريد الإلكتروني", "Email"], telegram: ["تليجرام", "Telegram"], github: ["GitHub", "GitHub"],
    instagram: ["إنستغرام", "Instagram"], linkedin: ["LinkedIn", "LinkedIn"],
  };
  const links = Object.entries(window.LINKS ?? {}).filter(([k, v]) => LABELS[k] && v.trim());
  const paintLinks = () => {
    const en = root.lang === "en" ? 1 : 0;
    $("links").replaceChildren(...links.map(([k, v]) => {
      const a = document.createElement("a");
      a.className = "btn";
      a.href = k === "email" ? `mailto:${v.trim()}` : v.trim();
      a.textContent = k === "email" ? v.trim() : LABELS[k][en];
      const li = document.createElement("li");
      li.append(a);
      return li;
    }));
    $("nolinks").hidden = links.length > 0;
  };

  /* ---------- البوت الصغير ---------- */
  const BOT = {
    ar: {
      hello: "أهلاً! أنا بوت منيب. اختر سؤالاً.",
      qa: [
        ["من هو منيب؟", "طالب في الثانوية يحب بناء المواقع والتطبيقات والبوتات، ويستعين بالذكاء الاصطناعي لحل مشاكل الناس."],
        ["ماذا بنى؟", "منصة فَصْل: بناها تطوّعاً لقسمه، وتجمع الواجبات والدروس والعلامات والمساعد الذكي."],
        ["كيف أبدأ معه؟", "اكتب له المشكلة التي تريد حلها ومن سيستعمل الحل. ستجد قسم التواصل في آخر الصفحة."],
      ],
    },
    en: {
      hello: "Hi! I’m Mounib’s bot. Pick a question.",
      qa: [
        ["Who is Mounib?", "A high school student who loves building websites, apps and bots, and uses AI to solve people’s problems."],
        ["What has he built?", "FASL, a platform he built as a volunteer for his class. It brings homework, lessons, grades and an AI assistant together."],
        ["How do I start?", "Tell him the problem you want solved and who will use the solution. The contact section is at the end of this page."],
      ],
    },
  };
  const chat = $("chat");
  const asks = $("asks");
  let timer = 0;
  const say = (cls, text) => {
    const p = document.createElement("p");
    p.className = cls;
    if (text) p.textContent = text;
    chat.append(p);
    chat.scrollTop = chat.scrollHeight;
    return p;
  };
  const paintBot = () => {
    clearTimeout(timer);
    const t = BOT[root.lang];
    chat.replaceChildren();
    say("them", t.hello);
    asks.replaceChildren(...t.qa.map(([q, a]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.onclick = () => {
        if (chat.querySelector(".wait")) return;
        say("me", q);
        const wait = say("them wait");
        wait.innerHTML = "<b></b><b></b><b></b>";
        chat.scrollTop = chat.scrollHeight;
        timer = setTimeout(() => { wait.remove(); say("them", a); }, still.matches ? 0 : 750);
      };
      return b;
    }));
  };

  /* ---------- اللغة ---------- */
  const apply = (lang) => {
    root.lang = lang;
    root.dir = lang === "en" ? "ltr" : "rtl";
    document.title = lang === "en" ? "Mounib Khaldi" : "منيب خالدي";
    paintLinks();
    paintBot();
    buildWords();
  };
  $("lang").onclick = () => {
    const next = root.lang === "en" ? "ar" : "en";
    try { localStorage.setItem("lang", next); } catch {}
    apply(next);
  };
  apply(root.lang === "en" ? "en" : "ar");
}
