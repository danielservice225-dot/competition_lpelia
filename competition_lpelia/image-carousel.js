(() => {
  const carousels = document.querySelectorAll("[data-carousel]");

  carousels.forEach((carousel) => {
    const slides = Array.from(carousel.querySelectorAll(".carousel-slide"));
    const indicators = Array.from(carousel.querySelectorAll(".carousel-indicator"));
    const caption = carousel.querySelector("[data-carousel-caption]");
    const previousButton = carousel.querySelector("[data-carousel-previous]");
    const nextButton = carousel.querySelector("[data-carousel-next]");
    const toggleButton = carousel.querySelector("[data-carousel-toggle]");
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (slides.length < 2 || indicators.length !== slides.length || !caption ||
      !previousButton || !nextButton || !toggleButton) {
      return;
    }

    let activeIndex = slides.findIndex((slide) => slide.classList.contains("is-active"));
    let userPaused = motionPreference.matches;
    let pointerInside = false;
    let focusInside = false;
    let timer;

    if (activeIndex < 0) activeIndex = 0;

    slides.forEach((slide) => {
      const image = slide.querySelector("img");
      if (image) slide.style.setProperty("--slide-image", `url("${image.src}")`);
    });

    const stopTimer = () => {
      window.clearInterval(timer);
      timer = undefined;
    };

    const updateToggle = () => {
      const label = userPaused ? "Lancer le diaporama" : "Mettre le diaporama en pause";
      toggleButton.textContent = userPaused ? "Lire" : "Pause";
      toggleButton.setAttribute("aria-label", label);
    };

    const startTimer = () => {
      stopTimer();
      if (userPaused || pointerInside || focusInside || document.hidden) return;
      timer = window.setInterval(() => showSlide(activeIndex + 1), 6000);
    };

    function showSlide(index) {
      activeIndex = (index + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => {
        const isActive = slideIndex === activeIndex;
        slide.classList.toggle("is-active", isActive);
        slide.setAttribute("aria-hidden", String(!isActive));
        indicators[slideIndex].setAttribute("aria-current", String(isActive));
      });
      caption.textContent = slides[activeIndex].dataset.caption || "";
    }

    previousButton.addEventListener("click", () => {
      showSlide(activeIndex - 1);
      startTimer();
    });
    nextButton.addEventListener("click", () => {
      showSlide(activeIndex + 1);
      startTimer();
    });

    indicators.forEach((indicator, index) => {
      indicator.addEventListener("click", () => {
        showSlide(index);
        startTimer();
      });
    });

    toggleButton.addEventListener("click", () => {
      userPaused = !userPaused;
      updateToggle();
      startTimer();
    });

    carousel.addEventListener("mouseenter", () => {
      pointerInside = true;
      stopTimer();
    });
    carousel.addEventListener("mouseleave", () => {
      pointerInside = false;
      startTimer();
    });
    carousel.addEventListener("focusin", () => {
      focusInside = true;
      stopTimer();
    });
    carousel.addEventListener("focusout", (event) => {
      if (carousel.contains(event.relatedTarget)) return;
      focusInside = false;
      startTimer();
    });
    document.addEventListener("visibilitychange", startTimer);
    motionPreference.addEventListener("change", (event) => {
      if (event.matches) userPaused = true;
      updateToggle();
      startTimer();
    });

    showSlide(activeIndex);
    updateToggle();
    startTimer();
  });
})();
