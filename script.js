/* =========================================================
   山东法官培训学院 · 2026年度工作纪实
   Interaction layer
   ========================================================= */

(function () {
  "use strict";

  const doc = document;
  const body = doc.body;
  const root = doc.documentElement;
  const $ = (selector, context = doc) => context.querySelector(selector);
  const $$ = (selector, context = doc) => Array.from(context.querySelectorAll(selector));
  const pad = (value) => String(value).padStart(2, "0");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* -------------------------------------------------------
     Text splitting
     ------------------------------------------------------- */

  const splitElements = $$("[data-split-lines]");

  splitElements.forEach((element) => {
    const source = element.getAttribute("data-split-lines");
    if (!source) return;

    const fragment = doc.createDocumentFragment();
    let charIndex = 0;

    source.split("|").forEach((lineText) => {
      const line = doc.createElement("span");
      line.className = "line";
      line.setAttribute("aria-hidden", "true");

      Array.from(lineText).forEach((character) => {
        const char = doc.createElement("span");
        char.className = "char";
        char.style.setProperty("--char-i", charIndex);
        char.textContent = character === " " ? "\u00a0" : character;
        charIndex += 1;
        line.appendChild(char);
      });

      fragment.appendChild(line);
    });

    element.replaceChildren(fragment);
  });

  if (!reducedMotion && "IntersectionObserver" in window) {
    const splitObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          splitObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.25, rootMargin: "0px 0px -6% 0px" }
    );

    splitElements.forEach((element) => {
      if (element.classList.contains("hero__title")) return;
      splitObserver.observe(element);
    });
  } else {
    splitElements.forEach((element) => element.classList.add("is-visible"));
  }

  /* -------------------------------------------------------
     Reveal
     ------------------------------------------------------- */

  const revealElements = $$(".reveal");

  if (!reducedMotion && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -7% 0px" }
    );

    revealElements.forEach((element) => revealObserver.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add("is-visible"));
  }

  /* -------------------------------------------------------
     Preloader
     ------------------------------------------------------- */

  const preloaderCount = $("#preloader-count");
  let loadingFinished = false;
  let loadingStarted = performance.now();

  function animateLoaderCount(now) {
    if (!preloaderCount || loadingFinished) return;
    const progress = Math.min((now - loadingStarted) / 1000, 1);
    preloaderCount.textContent = pad(Math.round(progress * 100));
    if (progress < 1) requestAnimationFrame(animateLoaderCount);
  }

  requestAnimationFrame(animateLoaderCount);

  function finishLoading() {
    if (loadingFinished) return;
    loadingFinished = true;
    if (preloaderCount) preloaderCount.textContent = "100";
    body.classList.add("is-loaded");

    const heroTitle = $(".hero__title");
    if (heroTitle) heroTitle.classList.add("is-visible");

    startHeroSlideshow();
    startDust();
  }

  const loaderDelay = reducedMotion ? 250 : 950;

  if (doc.readyState === "complete") {
    window.setTimeout(finishLoading, loaderDelay);
  } else {
    window.addEventListener("load", () => window.setTimeout(finishLoading, loaderDelay), { once: true });
  }

  window.setTimeout(finishLoading, 2800);

  /* -------------------------------------------------------
     Mobile menu
     ------------------------------------------------------- */

  const menu = $("#mobile-menu");
  const menuToggle = $("#menu-toggle");
  const menuClose = $("#mobile-menu-close");
  const menuLinks = $$("a", menu);
  const pageRegions = [$("#site-header"), $("#main"), $(".side-nav"), $(".site-footer")].filter(Boolean);

  function setRegionsInert(value) {
    pageRegions.forEach((region) => {
      if (value) region.setAttribute("inert", "");
      else region.removeAttribute("inert");
    });
  }

  function setMenu(open) {
    if (!menu || !menuToggle) return;
    menu.classList.toggle("is-open", open);
    menu.setAttribute("aria-hidden", String(!open));
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
    body.classList.toggle("menu-open", open);
    setRegionsInert(open);

    if (open) {
      menuClose.focus();
    } else {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle) {
    menuToggle.addEventListener("click", () => {
      setMenu(!menu.classList.contains("is-open"));
    });
  }

  if (menuClose) {
    menuClose.addEventListener("click", () => setMenu(false));
  }

  menuLinks.forEach((link) => {
    link.addEventListener("click", () => setMenu(false));
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu && menu.classList.contains("is-open")) {
      setMenu(false);
    }

    if (event.key !== "Tab" || !menu || !menu.classList.contains("is-open")) return;

    const focusable = $$("a, button", menu).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && doc.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && doc.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* -------------------------------------------------------
     Chapter navigation / header state
     ------------------------------------------------------- */

  const header = $("#site-header");
  const progressBar = $("#scroll-progress-bar");
  const sideNav = $(".side-nav");
  const navLinks = $$("[data-nav]");
  const sideLinks = $$("[data-side]");
  const sections = $$("[data-section]");
  const closingSection = $("#closing");
  let activeSection = "";

  function updatePageState() {
    const scrollTop = window.scrollY || root.scrollTop;
    const viewportHeight = window.innerHeight;
    const documentHeight = Math.max(
      body.scrollHeight,
      root.scrollHeight,
      body.offsetHeight,
      root.offsetHeight,
      root.clientHeight
    );

    if (header) header.classList.toggle("is-scrolled", scrollTop > 64);

    if (progressBar) {
      const maxScroll = Math.max(documentHeight - viewportHeight, 1);
      progressBar.style.width = `${Math.min((scrollTop / maxScroll) * 100, 100)}%`;
    }

    if (sideNav) {
      const nearEnd = closingSection && closingSection.getBoundingClientRect().top < viewportHeight * 0.72;
      sideNav.classList.toggle("is-visible", scrollTop > viewportHeight * 0.78 && !nearEnd);
    }

    const marker = viewportHeight * 0.42;
    let currentSection = "";

    sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= marker) {
        currentSection = section.dataset.section || "";
      }
    });

    if (currentSection === activeSection) return;
    activeSection = currentSection;

    navLinks.forEach((link) => {
      const isActive = Boolean(activeSection) && link.dataset.nav === activeSection;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });

    sideLinks.forEach((link) => {
      const isActive = Boolean(activeSection) && link.dataset.side === activeSection;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  let scrollTicking = false;

  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      updatePageState();
      scrollTicking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  updatePageState();

  /* -------------------------------------------------------
     Counters
     ------------------------------------------------------- */

  const counterElements = $$("[data-count]").filter(
    (element) => !element.closest(".stats-band--six")
  );

  function animateCounter(element, durationOverride) {
    const target = parseFloat(element.dataset.count || "0");
    const decimals = parseInt(element.dataset.decimals || "0", 10);
    const duration = reducedMotion ? 0 : durationOverride || 1700;
    const startedAt = performance.now();

    function tick(now) {
      const progress = duration === 0 ? 1 : Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = target * eased;
      element.textContent = value.toFixed(decimals);

      if (progress < 1) requestAnimationFrame(tick);
      else element.textContent = target.toFixed(decimals);
    }

    requestAnimationFrame(tick);
  }

  if (!reducedMotion && "IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target.dataset.counted === "true") return;
          entry.target.dataset.counted = "true";
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.55 }
    );

    counterElements.forEach((element) => counterObserver.observe(element));
  } else {
    counterElements.forEach((element) => {
      const decimals = parseInt(element.dataset.decimals || "0", 10);
      element.textContent = parseFloat(element.dataset.count || "0").toFixed(decimals);
    });
  }

  /* -------------------------------------------------------
     Overview six statistics: roll up as a group
     ------------------------------------------------------- */

  const statsRollBand = $(".stats-band--six");
  const statsRollNumbers = statsRollBand
    ? $$(".stat__num[data-count]", statsRollBand)
    : [];

  if (statsRollNumbers.length) {
    if (!reducedMotion && "IntersectionObserver" in window) {
      const decimalsFor = (element) => parseInt(element.dataset.decimals || "0", 10);
      const targetFor = (element) => parseFloat(element.dataset.count || "0");

      // Keep the six numbers at zero until the statistics band is in view.
      statsRollNumbers.forEach((element) => {
        element.setAttribute("aria-label", targetFor(element).toFixed(decimalsFor(element)));
        element.textContent = (0).toFixed(decimalsFor(element));
      });

      let statsRollPlayed = false;
      const statsRollObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting || statsRollPlayed) return;
            if (entry.intersectionRatio < 0.5) return;

            statsRollPlayed = true;
            statsRollObserver.unobserve(statsRollBand);
            window.setTimeout(() => {
              statsRollNumbers.forEach((element) => {
                element.classList.remove("is-rolling");
                element.classList.add("is-rolling");
                animateCounter(element, 2400);
              });
              window.setTimeout(() => {
                statsRollNumbers.forEach((element) => element.classList.remove("is-rolling"));
              }, 2800);
            }, 240);
          });
        },
        { threshold: [0, 0.5], rootMargin: "0px 0px -7% 0px" }
      );

      statsRollObserver.observe(statsRollBand);
    } else {
      statsRollNumbers.forEach((element) => {
        const decimals = parseInt(element.dataset.decimals || "0", 10);
        element.textContent = parseFloat(element.dataset.count || "0").toFixed(decimals);
      });
    }
  }

  /* -------------------------------------------------------
     Hero slideshow
     ------------------------------------------------------- */

  const heroSlides = $$(".hero__slide");
  const heroIndex = $("#hero-index");
  const heroProgress = $("#hero-progress");
  const heroInterval = 6800;
  let heroCurrent = 0;
  let heroTimer = null;

  function setHeroProgress(instant) {
    if (!heroProgress) return;
    heroProgress.style.transition = "none";
    heroProgress.style.width = "0%";
    void heroProgress.offsetWidth;

    if (instant || reducedMotion) {
      heroProgress.style.width = "100%";
      return;
    }

    heroProgress.style.transition = `width ${heroInterval}ms linear`;
    heroProgress.style.width = "100%";
  }

  function showHeroSlide(index) {
    if (!heroSlides.length) return;
    heroSlides[heroCurrent].classList.remove("is-active");
    heroCurrent = (index + heroSlides.length) % heroSlides.length;
    heroSlides[heroCurrent].classList.add("is-active");

    if (heroIndex) heroIndex.textContent = pad(heroCurrent + 1);
    setHeroProgress(false);
  }

  function startHeroSlideshow() {
    if (!heroSlides.length) return;
    heroCurrent = 0;
    if (heroIndex) heroIndex.textContent = "01";
    setHeroProgress(reducedMotion);

    if (reducedMotion) return;

    window.clearInterval(heroTimer);
    heroTimer = window.setInterval(() => {
      if (doc.hidden) return;
      showHeroSlide(heroCurrent + 1);
    }, heroInterval);
  }

  /* -------------------------------------------------------
     Hero dust
     ------------------------------------------------------- */

  const dustCanvas = $("#hero-dust");
  let dustContext = null;
  let dustParticles = [];
  let dustWidth = 0;
  let dustHeight = 0;
  let dustActive = false;
  let dustFrame = null;

  function sizeDustCanvas() {
    if (!dustCanvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = dustCanvas.getBoundingClientRect();
    dustWidth = Math.max(rect.width, 1);
    dustHeight = Math.max(rect.height, 1);
    dustCanvas.width = Math.round(dustWidth * ratio);
    dustCanvas.height = Math.round(dustHeight * ratio);
    dustContext = dustCanvas.getContext("2d");
    if (dustContext) dustContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function createDust() {
    dustParticles = [];
    const count = Math.min(Math.max(Math.round(dustWidth / 26), 26), 70);

    for (let index = 0; index < count; index += 1) {
      dustParticles.push({
        x: Math.random() * dustWidth,
        y: Math.random() * dustHeight,
        radius: 0.6 + Math.random() * 1.7,
        speed: 0.06 + Math.random() * 0.16,
        drift: (Math.random() - 0.5) * 0.08,
        opacity: 0.12 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        wave: 0.4 + Math.random() * 1.2,
      });
    }
  }

  function drawDust() {
    if (!dustContext || !dustActive) return;
    dustContext.clearRect(0, 0, dustWidth, dustHeight);

    dustParticles.forEach((particle) => {
      particle.y -= particle.speed;
      particle.x += particle.drift;

      if (particle.y < -6) {
        particle.y = dustHeight + 6;
        particle.x = Math.random() * dustWidth;
      }
      if (particle.x < -5) particle.x = dustWidth + 5;
      if (particle.x > dustWidth + 5) particle.x = -5;

      const opacity = particle.opacity * (0.68 + Math.sin(particle.phase + particle.y * 0.01) * 0.32);
      dustContext.beginPath();
      dustContext.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      dustContext.fillStyle = `rgba(236, 204, 153, ${Math.max(opacity, 0)})`;
      dustContext.fill();
    });

    dustFrame = requestAnimationFrame(drawDust);
  }

  function startDust() {
    if (reducedMotion || !dustCanvas) return;
    sizeDustCanvas();
    createDust();

    if (!("IntersectionObserver" in window)) {
      dustActive = true;
      drawDust();
      return;
    }

    const dustObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          dustActive = entry.isIntersecting && !doc.hidden;
          if (dustActive) {
            if (!dustFrame) dustFrame = requestAnimationFrame(drawDust);
          } else {
            cancelAnimationFrame(dustFrame);
            dustFrame = null;
          }
        });
      },
      { threshold: 0.01 }
    );

    dustObserver.observe(dustCanvas);
  }

  doc.addEventListener("visibilitychange", () => {
    if (!dustCanvas) return;
    if (doc.hidden) {
      dustActive = false;
      cancelAnimationFrame(dustFrame);
      dustFrame = null;
    } else {
      dustActive = true;
      if (!dustFrame) dustFrame = requestAnimationFrame(drawDust);
    }
  });

  /* -------------------------------------------------------
     Tour path
     ------------------------------------------------------- */

  const tourFlow = $("#tour-flow");
  const tourPath = $("#tour-path");
  let tourResizeTimer = null;

  function drawTourPath() {
    if (!tourFlow || !tourPath) return;

    if (window.innerWidth <= 900) {
      tourPath.setAttribute("d", "");
      return;
    }

    const flowRect = tourFlow.getBoundingClientRect();
    const height = tourFlow.offsetHeight;
    const nodes = $$(".tour-node", tourFlow);
    const centers = nodes
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return rect.top - flowRect.top + rect.height / 2;
      })
      .filter((value) => Number.isFinite(value));

    if (!height || !centers.length) return;

    let pathData = "M 40 0";
    let previousY = 0;

    centers.forEach((centerY, index) => {
      const controlX = index % 2 === 0 ? 2 : 78;
      const midY = previousY + (centerY - previousY) / 2;
      pathData += ` Q ${controlX} ${midY.toFixed(2)} 40 ${centerY.toFixed(2)}`;
      previousY = centerY;
    });

    pathData += ` Q 40 ${previousY.toFixed(2)} 40 ${height.toFixed(2)}`;
    tourPath.setAttribute("d", pathData);
    tourFlow.querySelector(".tour-wave").setAttribute("viewBox", `0 0 80 ${height}`);

    const length = tourPath.getTotalLength();
    tourPath.style.strokeDasharray = `${length}`;
    tourPath.style.strokeDashoffset = tourFlow.classList.contains("is-drawn") ? "0" : `${length}`;
    tourPath.style.transition = reducedMotion ? "none" : "stroke-dashoffset 2.8s cubic-bezier(0.22, 0.61, 0.36, 1)";
  }

  if (tourFlow && !reducedMotion && "IntersectionObserver" in window) {
    const tourObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          tourFlow.classList.add("is-drawn");
          if (tourPath) tourPath.style.strokeDashoffset = "0";
          tourObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12 }
    );
    tourObserver.observe(tourFlow);
  } else if (tourFlow) {
    tourFlow.classList.add("is-drawn");
  }

  function scheduleTourPath() {
    window.clearTimeout(tourResizeTimer);
    tourResizeTimer = window.setTimeout(drawTourPath, 140);
  }

  window.addEventListener("resize", scheduleTourPath);
  if ("ResizeObserver" in window && tourFlow) {
    const tourResizeObserver = new ResizeObserver(scheduleTourPath);
    tourResizeObserver.observe(tourFlow);
  }
  if (doc.fonts && doc.fonts.ready) {
    doc.fonts.ready.then(drawTourPath);
  }
  drawTourPath();

  /* -------------------------------------------------------
     Subtle 3D tilt on report covers
     ------------------------------------------------------- */

  if (finePointer && !reducedMotion) {
    $$("[data-tilt]").forEach((element) => {
      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        element.style.setProperty("--tilt-x", `${(0.5 - y) * 5.5}deg`);
        element.style.setProperty("--tilt-y", `${(x - 0.5) * 6.5}deg`);
      });

      element.addEventListener("pointerleave", () => {
        element.style.setProperty("--tilt-x", "0deg");
        element.style.setProperty("--tilt-y", "0deg");
      });
    });
  }

  /* -------------------------------------------------------
     Lightbox
     ------------------------------------------------------- */

  const lightbox = $("#lightbox");
  const lightboxImage = $("#lightbox-img");
  const lightboxCaption = $("#lightbox-caption");
  const lightboxCount = $("#lightbox-count");
  const lightboxClose = $("#lightbox-close");
  const lightboxPrev = $("#lightbox-prev");
  const lightboxNext = $("#lightbox-next");
  const lightboxLinks = $$("a[data-lightbox]");
  let lightboxIndex = 0;
  let lightboxReturnFocus = null;
  let lightboxCloseTimer = null;

  function updateLightbox() {
    const link = lightboxLinks[lightboxIndex];
    if (!link) return;

    const caption = link.dataset.caption || "";
    const image = $("img", link);

    lightboxImage.src = link.getAttribute("href") || "";
    lightboxImage.alt = caption || (image && image.alt) || "";
    lightboxCaption.textContent = caption;
    lightboxCount.textContent = `${pad(lightboxIndex + 1)} / ${pad(lightboxLinks.length)}`;
  }

  function openLightbox(index) {
    if (!lightbox || !lightboxLinks.length) return;
    window.clearTimeout(lightboxCloseTimer);
    lightboxReturnFocus = doc.activeElement;
    lightboxIndex = (index + lightboxLinks.length) % lightboxLinks.length;
    updateLightbox();

    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    body.classList.add("lightbox-open");
    setRegionsInert(true);

    window.requestAnimationFrame(() => {
      lightbox.classList.add("is-open");
      lightboxClose.focus();
    });
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    body.classList.remove("lightbox-open");

    lightboxCloseTimer = window.setTimeout(() => {
      lightbox.hidden = true;
      setRegionsInert(false);
      if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === "function") {
        lightboxReturnFocus.focus({ preventScroll: true });
      }
    }, 350);
  }

  function stepLightbox(direction) {
    lightboxIndex = (lightboxIndex + direction + lightboxLinks.length) % lightboxLinks.length;
    updateLightbox();
  }

  lightboxLinks.forEach((link, index) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openLightbox(index);
    });
  });

  if (lightbox) {
    lightboxClose.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", () => stepLightbox(-1));
    lightboxNext.addEventListener("click", () => stepLightbox(1));

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) closeLightbox();
    });

    window.addEventListener("keydown", (event) => {
      if (lightbox.hidden) return;

      if (event.key === "Escape") {
        closeLightbox();
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
        return;
      }

      if (event.key === "Tab") {
        const focusable = [lightboxClose, lightboxPrev, lightboxNext];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && doc.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && doc.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* -------------------------------------------------------
     Keep the page tidy at breakpoint changes
     ------------------------------------------------------- */

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1100 && menu && menu.classList.contains("is-open")) {
      setMenu(false);
    }
    if (dustCanvas) {
      sizeDustCanvas();
      if (dustParticles.length && dustWidth && dustHeight) createDust();
    }
  });

  /* -------------------------------------------------------
     v2: rails, certificate bands, horizontal S tour ribbon
     ------------------------------------------------------- */

  const railUpdaters = [];

  $$("[data-rail]").forEach((rail) => {
    const viewport = $("[data-rail-viewport]", rail);
    if (!viewport) return;

    const prev = $("[data-rail-prev]", rail);
    const next = $("[data-rail-next]", rail);
    let railTicking = false;

    const updateRail = () => {
      const max = Math.max(viewport.scrollWidth - viewport.clientWidth, 0);
      if (prev) prev.disabled = viewport.scrollLeft <= 8;
      if (next) next.disabled = viewport.scrollLeft >= max - 8;
    };

    const moveRail = (direction) => {
      viewport.scrollBy({
        left: direction * Math.max(viewport.clientWidth * 0.78, 260),
        behavior: reducedMotion ? "auto" : "smooth",
      });
      window.setTimeout(updateRail, reducedMotion ? 0 : 520);
    };

    if (prev) prev.addEventListener("click", () => moveRail(-1));
    if (next) next.addEventListener("click", () => moveRail(1));

    viewport.addEventListener(
      "scroll",
      () => {
        if (railTicking) return;
        railTicking = true;
        window.requestAnimationFrame(() => {
          updateRail();
          railTicking = false;
        });
      },
      { passive: true }
    );

    if (rail.hasAttribute("data-auto-rail") && !reducedMotion) {
      const autoMode = rail.dataset.autoRail || "normal";
      const autoInterval = autoMode === "slow" ? 6500 : 4200;
      const autoStepRatio = autoMode === "slow" ? 0.52 : 0.78;
      const autoPause = new Set();
      let autoBusy = false;
      let autoHoldTimer = null;

      if ("IntersectionObserver" in window) {
        autoPause.add("offscreen");
        const autoViewObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) autoPause.delete("offscreen");
              else autoPause.add("offscreen");
            });
          },
          { threshold: 0.18 }
        );
        autoViewObserver.observe(rail);
      }

      rail.addEventListener("mouseenter", () => autoPause.add("hover"));
      rail.addEventListener("mouseleave", () => autoPause.delete("hover"));
      rail.addEventListener("focusin", () => autoPause.add("focus"));
      rail.addEventListener("focusout", (event) => {
        if (!rail.contains(event.relatedTarget)) autoPause.delete("focus");
      });

      const holdAuto = () => {
        autoPause.add("manual");
        window.clearTimeout(autoHoldTimer);
        autoHoldTimer = window.setTimeout(() => autoPause.delete("manual"), 3200);
      };

      viewport.addEventListener("pointerdown", holdAuto, { passive: true });
      viewport.addEventListener("wheel", holdAuto, { passive: true });
      viewport.addEventListener("touchmove", holdAuto, { passive: true });

      const advanceAutoRail = () => {
        if (doc.hidden || autoBusy || autoPause.size) return;
        if (doc.body.classList.contains("lightbox-open")) return;

        const max = Math.max(viewport.scrollWidth - viewport.clientWidth, 0);
        if (max <= 8) return;

        autoBusy = true;
        if (viewport.scrollLeft >= max - 8) {
          viewport.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          viewport.scrollBy({
            left: Math.max(viewport.clientWidth * autoStepRatio, 260),
            behavior: "smooth",
          });
        }

        window.setTimeout(() => {
          autoBusy = false;
          updateRail();
        }, 900);
      };

      if (autoMode === "flow") {
        const flowSpeed = 42;
        let flowLast = performance.now();

        const advanceFlowRail = (now) => {
          const delta = Math.min(now - flowLast, 64);
          flowLast = now;

          if (!autoPause.size && !doc.hidden && !doc.body.classList.contains("lightbox-open")) {
            const max = Math.max(viewport.scrollWidth - viewport.clientWidth, 0);
            if (max > 8) {
              if (viewport.scrollLeft >= max - 0.5) {
                viewport.scrollLeft = 0;
              } else {
                viewport.scrollLeft += (flowSpeed * delta) / 1000;
              }
            }
          }

          window.requestAnimationFrame(advanceFlowRail);
        };

        window.requestAnimationFrame(advanceFlowRail);
      } else {
        window.setInterval(advanceAutoRail, autoInterval);
      }
    }

    railUpdaters.push(updateRail);
    window.requestAnimationFrame(updateRail);
  });

  const certBands = $$("[data-cert-band]");

  if (!reducedMotion && "IntersectionObserver" in window) {
    const certObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          certObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.16 }
    );

    certBands.forEach((band) => certObserver.observe(band));
  } else {
    certBands.forEach((band) => band.classList.add("is-visible"));
  }

  /* Horizontal S tour ribbon */
  const tourRibbon = $("[data-tour-ribbon]");
  const tourTrack = $("#tour-ribbon-track");
  const tourSvg = $(".tour-ribbon__route", tourRibbon || doc);
  const tourSvgPath = $("#tour-ribbon-path");
  const tourViewport = $("[data-tour-viewport]", tourRibbon || doc);
  const tourPrev = $("[data-tour-prev]", tourRibbon || doc);
  const tourNext = $("[data-tour-next]", tourRibbon || doc);
  let tourRibbonResizeTimer = null;

  function updateTourButtons() {
    if (!tourViewport) return;
    const max = Math.max(tourViewport.scrollWidth - tourViewport.clientWidth, 0);
    if (tourPrev) tourPrev.disabled = tourViewport.scrollLeft <= 8;
    if (tourNext) tourNext.disabled = tourViewport.scrollLeft >= max - 8;
  }

  function drawTourRibbonPath() {
    if (!tourRibbon || !tourTrack || !tourSvg || !tourSvgPath) return;

    const rows = $$(".tour-row", tourTrack);
    if (!rows.length) return;

    const trackRect = tourTrack.getBoundingClientRect();
    const width = tourTrack.offsetWidth;
    const height = tourTrack.offsetHeight;
    const rowRects = rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return {
        top: rect.top - trackRect.top,
        bottom: rect.bottom - trackRect.top,
      };
    });

    const yLines = [Math.max(6, rowRects[0].top - 14)];

    for (let index = 0; index < rowRects.length - 1; index += 1) {
      yLines.push((rowRects[index].bottom + rowRects[index + 1].top) / 2);
    }

    yLines.push(Math.min(height - 6, rowRects[rowRects.length - 1].bottom + 14));

    const r = 16;
    const right = width;
    const left = 0;
    let pathData = `M ${left} ${yLines[0].toFixed(2)}`;
    pathData += ` L ${(right - r).toFixed(2)} ${yLines[0].toFixed(2)}`;

    for (let index = 1; index < yLines.length; index += 1) {
      const previousY = yLines[index - 1];
      const currentY = yLines[index];
      const turnRight = index % 2 === 1;

      if (turnRight) {
        pathData += ` C ${right} ${previousY.toFixed(2)} ${right} ${currentY.toFixed(2)} ${(right - r).toFixed(2)} ${currentY.toFixed(2)}`;
        pathData += ` L ${(left + r).toFixed(2)} ${currentY.toFixed(2)}`;
      } else {
        pathData += ` C ${left} ${previousY.toFixed(2)} ${left} ${currentY.toFixed(2)} ${(left + r).toFixed(2)} ${currentY.toFixed(2)}`;
        pathData += ` L ${(right - r).toFixed(2)} ${currentY.toFixed(2)}`;
      }
    }

    tourSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    tourSvgPath.setAttribute("d", pathData);

    const length = tourSvgPath.getTotalLength();
    tourSvgPath.style.strokeDasharray = `${length}`;
    tourSvgPath.style.strokeDashoffset = tourRibbon.classList.contains("is-drawn") ? "0" : `${length}`;
    tourSvgPath.style.transition = reducedMotion
      ? "none"
      : "stroke-dashoffset 2.6s cubic-bezier(0.22, 0.61, 0.36, 1)";
  }

  if (tourRibbon && !reducedMotion && "IntersectionObserver" in window) {
    const tourRibbonObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          tourRibbon.classList.add("is-drawn");
          if (tourSvgPath) tourSvgPath.style.strokeDashoffset = "0";
          tourRibbonObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.1 }
    );

    tourRibbonObserver.observe(tourRibbon);
  } else if (tourRibbon) {
    tourRibbon.classList.add("is-drawn");
  }

  function scheduleTourRibbonPath() {
    window.clearTimeout(tourRibbonResizeTimer);
    tourRibbonResizeTimer = window.setTimeout(() => {
      drawTourRibbonPath();
      updateTourButtons();
    }, 140);
  }

  if (tourViewport) {
    const moveTour = (direction) => {
      tourViewport.scrollBy({
        left: direction * Math.max(tourViewport.clientWidth * 0.78, 260),
        behavior: reducedMotion ? "auto" : "smooth",
      });
      window.setTimeout(updateTourButtons, reducedMotion ? 0 : 520);
    };

    if (tourPrev) tourPrev.addEventListener("click", () => moveTour(-1));
    if (tourNext) tourNext.addEventListener("click", () => moveTour(1));

    tourViewport.addEventListener(
      "scroll",
      () => window.requestAnimationFrame(updateTourButtons),
      { passive: true }
    );
  }

  drawTourRibbonPath();
  updateTourButtons();

  window.addEventListener("resize", () => {
    railUpdaters.forEach((update) => update());
    scheduleTourRibbonPath();
  });

  if ("ResizeObserver" in window && tourTrack) {
    const tourRibbonResizeObserver = new ResizeObserver(scheduleTourRibbonPath);
    tourRibbonResizeObserver.observe(tourTrack);
  }

  if (doc.fonts && doc.fonts.ready) {
    doc.fonts.ready.then(drawTourRibbonPath);
  }

  window.requestAnimationFrame(() => {
    drawTourRibbonPath();
    updateTourButtons();
  });

})();
