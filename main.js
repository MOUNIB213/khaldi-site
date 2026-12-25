{
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  root.classList.add("js");

  /* ---------- الاسم: السطر يملأ العرض دائماً، والكشيدة تنتقل إلى حيث المؤشر ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const svg = $("name");
  const BASE = [850, 1950]; // خط الكتابة لكل سطر
  const H = 2440;
  const BAR = 148; // سماكة الوصلة في الخط نفسه
  const make = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return svg.appendChild(e);
  };
  const lines = window.NAME.map((letters, row) => ({
    row,
    natural: letters.reduce((s, l) => s + l.w, 0),
    letters: letters.map((l) => ({
      ...l,
      bar: l.join ? make("rect", { y: BASE[row] - BAR, height: BAR }) : null,
      el: make("path", { d: l.d }),
      gap: 0,
    })),
  }));

  let W = 4000;
  let open = still.matches ? 1 : 0; // 0 = الحروف متراصة، 1 = السطر ممتد
  let pointer = null; // موضع المؤشر من 0 يميناً إلى 1 يساراً
  let frame = 0;

  const targets = (line) => {
    const joins = line.letters.filter((l) => l.join);
    const free = Math.max(0, W - line.natural) * open;
    const weight = joins.map((_, i) => {
      if (pointer === null) return 1;
      const at = (i + 0.5) / joins.length;
      return 0.08 + Math.exp(-(((pointer - at) * joins.length * 0.95) ** 2));
    });
    const sum = weight.reduce((a, b) => a + b, 0);
    return joins.map((l, i) => [l, (free * weight[i]) / sum]);
  };

  const draw = () => {
    for (const line of lines) {
      let x = W;
      for (const l of line.letters) {
        x -= l.w;
        l.el.setAttribute("transform", `translate(${x.toFixed(1)} ${BASE[line.row]})`);
        if (l.bar) {
          l.bar.setAttribute("x", (x - l.gap).toFixed(1));
          l.bar.setAttribute("width", l.gap.toFixed(1));
          x -= l.gap;
        }
      }
    }
  };

  let last = 0;
  const step = (now) => {
    const ease = 1 - Math.exp(-Math.max(0, Math.min(now - last, 50)) / 130);
    last = now;
    let moving = false;
    for (const line of lines)
      for (const [l, to] of targets(line)) {
        const d = to - l.gap;
        if (Math.abs(d) > 0.5) moving = true;
        l.gap += still.matches || Math.abs(d) <= 0.5 ? d : d * ease;
      }
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
  };
  const wake = () => {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  };

  const measure = () => {
    const w = svg.clientWidth;
    if (!w) return;
    const h = Math.min(w * 0.7, innerHeight * 0.58);
    W = Math.max(3500, (H * w) / h);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (open) for (const line of lines) for (const [l, to] of targets(line)) l.gap = to;
    draw();
  };
  const sizer = new ResizeObserver(measure);
  sizer.observe(svg);
  measure();
  setTimeout(() => { open = 1; wake(); }, 350);

  const follow = (e) => {
    if (still.matches) return;
    const r = svg.getBoundingClientRect();
    pointer = Math.min(1, Math.max(0, (r.right - e.clientX) / r.width));
    wake();
  };
  const release = () => { pointer = null; wake(); };
  svg.addEventListener("pointermove", follow);
  svg.addEventListener("pointerdown", follow);
  svg.addEventListener("pointerleave", release);
  svg.addEventListener("pointercancel", release);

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
  };
  $("lang").onclick = () => {
    const next = root.lang === "en" ? "ar" : "en";
    try { localStorage.setItem("lang", next); } catch {}
    apply(next);
  };
  apply(root.lang === "en" ? "en" : "ar");
}
