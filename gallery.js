/* =========================================================
   BBIU Graduation Gallery
   Filtering, scroll-reveal animation and lightbox viewer.
   ========================================================= */
(function () {
  "use strict";

  var grid = document.getElementById("galleryGrid");
  if (!grid) return;

  var cards = Array.prototype.slice.call(
    grid.querySelectorAll(".gallery-card"),
  );
  var filters = Array.prototype.slice.call(
    document.querySelectorAll(".gallery-filter"),
  );
  var shownEl = document.getElementById("galleryShown");
  var emptyEl = document.getElementById("galleryEmpty");

  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------
     1. Scroll reveal
     --------------------------------------------------------- */
  var observer = null;

  if (!reduceMotion && "IntersectionObserver" in window) {
    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -60px 0px", threshold: 0.05 },
    );

    cards.forEach(function (card) {
      observer.observe(card);
    });
  } else {
    // No observer support, or the visitor prefers reduced motion: show at once.
    cards.forEach(function (card) {
      card.classList.add("is-visible");
    });
  }

  /* ---------------------------------------------------------
     2. Category filtering
     --------------------------------------------------------- */
  var activeFilter = "all";

  function visibleCards() {
    return cards.filter(function (card) {
      return !card.classList.contains("is-hidden");
    });
  }

  function applyFilter(name) {
    activeFilter = name;
    var shown = 0;

    cards.forEach(function (card) {
      var match = name === "all" || card.dataset.category === name;

      if (match) {
        shown++;
        card.classList.remove("is-hidden");
        card.removeAttribute("aria-hidden");
        if (observer && !card.classList.contains("is-visible")) {
          observer.observe(card);
        } else if (!observer) {
          card.classList.add("is-visible");
        }
      } else {
        card.classList.add("is-hidden");
        card.setAttribute("aria-hidden", "true");
      }
    });

    if (shownEl) shownEl.textContent = String(shown);
    if (emptyEl) emptyEl.hidden = shown !== 0;

    // Re-stagger the cards that remain, so the entrance stays even.
    visibleCards().forEach(function (card, i) {
      card.style.setProperty("--d", String(i % 12));
    });
  }

  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (btn.dataset.filter === activeFilter) return;
      filters.forEach(function (b) {
        b.classList.remove("is-active");
        b.removeAttribute("aria-current");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-current", "true");
      applyFilter(btn.dataset.filter);
    });
  });

  /* ---------------------------------------------------------
     3. Lightbox
     --------------------------------------------------------- */
  var lightbox = document.getElementById("lightbox");
  var lbImg = document.getElementById("lightboxImg");
  var lbCaption = document.getElementById("lightboxCaption");
  var lbTag = document.getElementById("lightboxTag");
  var lbCounter = document.getElementById("lightboxCounter");
  var lbSpinner = document.getElementById("lightboxSpinner");
  var prevBtn = lightbox ? lightbox.querySelector(".lightbox-prev") : null;
  var nextBtn = lightbox ? lightbox.querySelector(".lightbox-next") : null;

  var group = []; // the cards currently reachable in the viewer
  var index = 0;
  var lastFocused = null;

  function show(i) {
    if (!group.length) return;

    // wrap around
    index = (i + group.length) % group.length;

    var card = group[index];
    var link = card.querySelector(".gallery-link");
    var img = card.querySelector("img");
    if (!link) return;

    lightbox.classList.add("is-loading");
    if (lbSpinner) lbSpinner.hidden = false;

    var loader = new Image();
    loader.onload = function () {
      lbImg.src = loader.src;
      lbImg.alt = img ? img.alt : card.dataset.caption || "";
      lightbox.classList.remove("is-loading");
      if (lbSpinner) lbSpinner.hidden = true;

      // replay the entrance animation
      lbImg.classList.remove("is-in");
      void lbImg.offsetWidth;
      lbImg.classList.add("is-in");
    };
    loader.onerror = function () {
      lightbox.classList.remove("is-loading");
      if (lbSpinner) lbSpinner.hidden = true;
    };
    loader.src = link.getAttribute("href");

    if (lbCaption) lbCaption.textContent = card.dataset.caption || "";
    if (lbTag) lbTag.textContent = card.dataset.tag || "";
    if (lbCounter)
      lbCounter.textContent = index + 1 + " / " + group.length;

    // keep neighbours warm so arrow presses feel instant
    [index - 1, index + 1].forEach(function (n) {
      var neighbour = group[(n + group.length) % group.length];
      if (!neighbour || neighbour === card) return;
      var nl = neighbour.querySelector(".gallery-link");
      if (nl) new Image().src = nl.getAttribute("href");
    });
  }

  function openLightbox(card) {
    group = visibleCards();
    var start = group.indexOf(card);
    if (start === -1) {
      group = [card];
      start = 0;
    }

    lastFocused = document.activeElement;
    lightbox.hidden = false;
    document.body.classList.add("has-lightbox");

    // let the browser paint the hidden->shown change before animating
    requestAnimationFrame(function () {
      lightbox.classList.add("is-open");
    });

    show(start);

    var closeBtn = lightbox.querySelector(".lightbox-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    document.body.classList.remove("has-lightbox");

    var done = function () {
      lightbox.hidden = true;
      lbImg.src = "";
      lightbox.removeEventListener("transitionend", done);
    };

    if (reduceMotion) {
      done();
    } else {
      lightbox.addEventListener("transitionend", done);
      // fallback in case the transition never fires
      window.setTimeout(function () {
        if (!lightbox.hidden && !lightbox.classList.contains("is-open")) done();
      }, 400);
    }

    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  }

  // Open from any card, and keep the plain link working without JS.
  cards.forEach(function (card) {
    var link = card.querySelector(".gallery-link");
    if (!link) return;
    link.addEventListener("click", function (e) {
      // let modified clicks (new tab / save) behave normally
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      openLightbox(card);
    });
  });

  if (lightbox) {
    Array.prototype.forEach.call(
      lightbox.querySelectorAll("[data-lightbox-close]"),
      function (el) {
        el.addEventListener("click", closeLightbox);
      },
    );

    if (prevBtn)
      prevBtn.addEventListener("click", function () {
        show(index - 1);
      });
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        show(index + 1);
      });

    document.addEventListener("keydown", function (e) {
      if (lightbox.hidden) return;
      if (e.key === "Escape") {
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        show(index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        show(index + 1);
      }
    });

    // Swipe on touch devices
    var touchX = null;
    var touchY = null;
    var stage = lightbox.querySelector(".lightbox-stage");

    if (stage) {
      stage.addEventListener(
        "touchstart",
        function (e) {
          if (e.touches.length !== 1) return;
          touchX = e.touches[0].clientX;
          touchY = e.touches[0].clientY;
        },
        { passive: true },
      );

      stage.addEventListener(
        "touchend",
        function (e) {
          if (touchX === null) return;
          var t = e.changedTouches[0];
          var dx = t.clientX - touchX;
          var dy = t.clientY - touchY;
          touchX = null;
          touchY = null;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
            show(dx < 0 ? index + 1 : index - 1);
          }
        },
        { passive: true },
      );
    }
  }

  // Initial stagger
  cards.forEach(function (card, i) {
    card.style.setProperty("--d", String(i % 12));
  });
})();
