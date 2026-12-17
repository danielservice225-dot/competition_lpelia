(() => {
  const toggle = document.getElementById("music-toggle");
  const playerContainer = document.getElementById("music-player");
  if (!toggle || !playerContainer) return;

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Arrêter la musique" : "Lancer la musique");
    toggle.lastElementChild.textContent = playing ? "Arrêter la musique" : "Écouter la musique";
  }

  let active = false;
  let stopTapCount = 0;

  function startMusic() {
    const iframe = document.createElement("iframe");
    iframe.title = "Musique de compétition sur YouTube";
    iframe.src = "https://www.youtube-nocookie.com/embed/vCqAubadBk8?autoplay=1&playsinline=1&rel=0";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; web-share";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;

    playerContainer.replaceChildren(iframe);
    playerContainer.hidden = false;
    active = true;
    stopTapCount = 0;
    updateToggle(true);
  }

  function stopMusic() {
    playerContainer.replaceChildren();
    playerContainer.hidden = true;
    active = false;
    stopTapCount = 0;
    updateToggle(false);
  }

  function handleInteraction(event) {
    if (!active || toggle.contains(event.target) || playerContainer.contains(event.target)) return;

    stopTapCount += 1;
    if (stopTapCount >= 3) stopMusic();
  }

  toggle.addEventListener("click", () => {
    if (active) {
      stopMusic();
    } else {
      startMusic();
    }
  });
  updateToggle(false);

  if ("PointerEvent" in window) {
    document.addEventListener("pointerdown", (event) => {
      if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
      handleInteraction(event);
    }, { capture: true });
  } else {
    document.addEventListener("click", handleInteraction, { capture: true });
  }
})();
