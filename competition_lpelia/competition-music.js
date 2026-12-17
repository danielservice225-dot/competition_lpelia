(() => {
  "use strict";

  const toggle = document.getElementById("music-toggle");
  if (!toggle) return;

  // Résoudre le MP3 depuis l'emplacement du script, pas depuis l'URL
  // courante de la page (qui peut être une route comme /code).
  const musicScript = document.querySelector('script[src*="competition-music.js"]');
  const scriptUrl = musicScript ? musicScript.src : window.location.href;
  const audioUrl = new URL("music/competition-background.mp3", scriptUrl);

  const audio = document.createElement("audio");
  audio.id = "competition-background-audio";
  audio.preload = "metadata";
  audio.loop = true;
  audio.volume = 0.35;
  audio.src = audioUrl.href;
  audio.setAttribute("type", "audio/mpeg");
  document.body.appendChild(audio);

  const label = toggle.querySelector("span:last-child");
  let loading = false;

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Mettre la musique en pause" : "Écouter la musique");
    if (label) label.textContent = playing ? "Mettre en pause" : "Écouter la musique";
    toggle.disabled = loading;
  }

  toggle.addEventListener("click", () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }

    // play() est appelé directement dans le clic/toucher pour respecter
    // les règles d'activation audio des navigateurs mobiles et desktop.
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
        if (label) label.textContent = "Réessayer la musique";
        console.error("Lecture audio impossible :", {
          error,
          url: audio.currentSrc || audioUrl.href,
          networkState: audio.networkState,
          readyState: audio.readyState
        });
      });
    } else {
      loading = false;
      updateToggle(!audio.paused);
    }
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
    console.error("Fichier MP3 introuvable ou illisible :", audioUrl.href, audio.error);
  });

  updateToggle(false);
  audio.load();
})();