"use strict";

// ==========================================================================
// HISTORIA: animated journey (scroll reveals, parallax, tilt, lightbox)
// ==========================================================================
(function () {
  const journey = document.querySelector(".journey");
  if (!journey) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const chapters = [...journey.querySelectorAll(".j-chapter")];
  const photos = [...journey.querySelectorAll(".j-ph")];
  const rail = journey.querySelector(".journey-track");
  const quote = journey.querySelector(".j-quote");

  // ---------- Split titles into words for the reveal ----------
  journey.querySelectorAll(".j-title").forEach((title) => {
    const words = title.textContent.trim().split(/\s+/);
    title.setAttribute("aria-label", title.textContent.trim());
    title.innerHTML = words
      .map(
        (w, i) =>
          `<span class="j-word" aria-hidden="true" style="--w:${i}"><span>${w}</span></span>`
      )
      .join(" ");
  });

  // ---------- Split the quote into words (keeps the <em>) ----------
  const quoteWords = [];
  if (quote) {
    const splitNode = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
              return;
            }
            const span = document.createElement("span");
            span.className = "q-word";
            span.textContent = part;
            quoteWords.push(span);
            frag.appendChild(span);
          });
          child.replaceWith(frag);
        } else {
          splitNode(child);
        }
      });
    };
    splitNode(quote.querySelector("p"));
  }

  // ---------- Chapters animate in when they enter the screen ----------
  const chapterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        chapterObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.18, rootMargin: "0px 0px -8% 0px" }
  );
  chapters.forEach((c) => chapterObserver.observe(c));

  // ---------- Scroll-driven effects (one rAF per frame) ----------
  let ticking = false;

  const update = function () {
    ticking = false;
    const vh = window.innerHeight;

    // Progress rail: how far through the timeline we are
    if (rail) {
      const r = rail.getBoundingClientRect();
      const p = (vh * 0.55 - r.top) / r.height;
      journey.style.setProperty("--progress", Math.min(1, Math.max(0, p)).toFixed(4));
    }

    // Light up the chapter dot that is in the middle of the screen
    chapters.forEach((c) => {
      const r = c.getBoundingClientRect();
      c.classList.toggle("is-active", r.top < vh * 0.55 && r.bottom > vh * 0.3);
    });

    if (reduceMotion) return;

    // Parallax: each photo drifts at its own speed
    photos.forEach((ph) => {
      const r = ph.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const speed = parseFloat(ph.dataset.speed) || 0;
      const offset = (r.top + r.height / 2 - vh / 2) * speed;
      ph.style.setProperty("--py", `${offset.toFixed(1)}px`);
    });

    // Quote: words light up one by one as it scrolls through the screen
    if (quote && quoteWords.length) {
      const r = quote.getBoundingClientRect();
      const p = (vh * 0.85 - r.top) / (vh * 0.5);
      quoteWords.forEach((word, i) => {
        const local = p * quoteWords.length - i;
        const o = 0.12 + 0.88 * Math.min(1, Math.max(0, local));
        word.style.setProperty("--o", o.toFixed(3));
      });
    }
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  update();

  // ---------- Spotlight + 3D tilt (mouse only) ----------
  if (finePointer && !reduceMotion) {
    journey.addEventListener("pointermove", (e) => {
      const r = journey.getBoundingClientRect();
      journey.style.setProperty("--mx", `${e.clientX - r.left}px`);
      journey.style.setProperty("--my", `${e.clientY - r.top}px`);
    });

    photos.forEach((ph) => {
      const card = ph.querySelector(".j-card");
      ph.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--tiltY", `${((x - 0.5) * 14).toFixed(2)}deg`);
        card.style.setProperty("--tiltX", `${((0.5 - y) * 14).toFixed(2)}deg`);
        card.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
      });
      ph.addEventListener("pointerleave", () => {
        card.style.setProperty("--tiltX", "0deg");
        card.style.setProperty("--tiltY", "0deg");
      });
    });
  }

  // ---------- Dish reel: duplicate the strip for a seamless loop ----------
  journey.querySelectorAll(".j-reel-strip").forEach((strip) => {
    if (reduceMotion) return;
    [...strip.children].forEach((img) => {
      const clone = img.cloneNode(true);
      clone.alt = "";
      clone.setAttribute("aria-hidden", "true");
      clone.dataset.cloneOf = img.getAttribute("src");
      strip.appendChild(clone);
    });
  });

  // ---------- Lightbox ----------
  const items = [];
  const indexBySrc = new Map();

  photos.forEach((ph) => {
    const img = ph.querySelector("img");
    const caption = ph.querySelector("figcaption")?.textContent.trim() || img.alt;
    indexBySrc.set(img.getAttribute("src"), items.length);
    items.push({ src: img.getAttribute("src"), alt: img.alt, caption });
  });
  journey.querySelectorAll(".j-reel-strip img:not([aria-hidden])").forEach((img) => {
    indexBySrc.set(img.getAttribute("src"), items.length);
    items.push({ src: img.getAttribute("src"), alt: img.alt, caption: img.alt });
  });

  const lb = document.createElement("div");
  lb.className = "j-lightbox";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", "Galeria e rrugëtimit");
  lb.innerHTML = `
    <button class="j-lb-btn j-lb-close" aria-label="Mbyll">&times;</button>
    <button class="j-lb-btn j-lb-prev" aria-label="Foto e mëparshme">&larr;</button>
    <figure>
      <img alt="" />
      <figcaption><span class="j-lb-cap"></span><span class="j-lb-count"></span></figcaption>
    </figure>
    <button class="j-lb-btn j-lb-next" aria-label="Foto tjetër">&rarr;</button>`;
  document.body.appendChild(lb);

  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector(".j-lb-cap");
  const lbCount = lb.querySelector(".j-lb-count");
  let current = 0;
  let lastFocus = null;

  const show = (i) => {
    current = (i + items.length) % items.length;
    const item = items[current];
    lbImg.style.opacity = "0";
    lbImg.onload = () => (lbImg.style.opacity = "1");
    lbImg.src = item.src;
    lbImg.alt = item.alt;
    lbCap.textContent = item.caption;
    lbCount.textContent = `${current + 1} / ${items.length}`;
  };

  const open = (i) => {
    lastFocus = document.activeElement;
    show(i);
    lb.classList.add("is-open");
    document.body.classList.add("no-scroll");
    lb.querySelector(".j-lb-close").focus();
  };

  const close = () => {
    lb.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    lastFocus?.focus();
  };

  journey.addEventListener("click", (e) => {
    const ph = e.target.closest(".j-ph");
    const reelImg = e.target.closest(".j-reel-strip img");
    let src = null;
    if (ph) src = ph.querySelector("img").getAttribute("src");
    else if (reelImg) src = reelImg.dataset.cloneOf || reelImg.getAttribute("src");
    if (src && indexBySrc.has(src)) open(indexBySrc.get(src));
  });

  lb.querySelector(".j-lb-close").addEventListener("click", close);
  lb.querySelector(".j-lb-prev").addEventListener("click", () => show(current - 1));
  lb.querySelector(".j-lb-next").addEventListener("click", () => show(current + 1));
  lb.addEventListener("click", (e) => {
    if (e.target === lb) close();
  });

  document.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });

  // Swipe on phones
  let touchX = null;
  lb.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  // Make photos reachable with the keyboard
  photos.forEach((ph) => {
    ph.tabIndex = 0;
    ph.setAttribute("role", "button");
    ph.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      open(indexBySrc.get(ph.querySelector("img").getAttribute("src")));
    });
  });
})();
