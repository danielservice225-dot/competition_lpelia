(() => {
  "use strict";

  const toggle = document.getElementById("music-toggle");
  if (!toggle) return;

  const musicScript = document.querySelector('script[src*="competition-music.js"]');
  const scriptUrl = musicScript ? musicScript.src : window.location.href;
  const happyTrack = new URL("music/Pharrell%20Williams%20-%20Happy%20(Official%20Video).mp3", scriptUrl).href;

  const audio = document.createElement("audio");
  audio.id = "competition-background-audio";
  audio.preload = "metadata";
  audio.loop = true;
  audio.volume = 0.35;
  audio.src = happyTrack;
  audio.setAttribute("type", "audio/mpeg");
  document.body.appendChild(audio);

  const label = toggle.querySelector("span:last-child");
  let loading = false;

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Mettre la musique en pause" : "Écouter Pharrell Williams - Happy");
    if (label) label.textContent = playing ? "Mettre en pause" : "Écouter Happy";
    toggle.disabled = loading;
  }

  function playAudio() {
    loading = true;
    updateToggle(false);
    const playback = audio.play();
    if (playback && typeof playback.then === "function") {
      playback.then(() => {
        loading = false;
        updateToggle(true);
      }).catch((error) => {
        loading = false;
        updateToggle(false);
        if (label) label.textContent = "Réessayer Happy";
        console.error("Lecture audio impossible :", {
          error,
          url: audio.currentSrc || audio.src,
          networkState: audio.networkState,
          readyState: audio.readyState
        });
      });
    } else {
      loading = false;
      updateToggle(!audio.paused);
    }
  }

  toggle.addEventListener("click", () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    playAudio();
  });

  audio.addEventListener("play", () => {
    loading = false;
    updateToggle(true);
  });
  audio.addEventListener("pause", () => {
    loading = false;
    updateToggle(false);
  });
  audio.addEventListener("error", () => {
    loading = false;
    updateToggle(false);
    if (label) label.textContent = "Musique indisponible";
    console.error("Fichier Happy introuvable ou illisible :", audio.currentSrc || audio.src, audio.error);
  });

  updateToggle(false);
  audio.load();
})();
