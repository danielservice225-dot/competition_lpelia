(() => {
  "use strict";

  const toggle = document.getElementById("music-toggle");
  if (!toggle) return;

  const musicScript = document.querySelector('script[src*="competition-music.js"]');
  const scriptUrl = musicScript ? musicScript.src : window.location.href;

  const tracks = [
    {
      name: "COMPETITION MUSIC",
      label: "Écouter la musique compétition",
      url: new URL("music/COMPETITION%20MUSIC%20_%20BACKGROUND%20MUSIC%2C%20(No%20Copyright%20Music).mp3", scriptUrl).href
    },
    {
      name: "Happy",
      label: "Écouter Happy",
      url: new URL("music/Pharrell%20Williams%20-%20Happy%20(Official%20Video).mp3", scriptUrl).href
    },
    {
      name: "APT.",
      label: "Écouter APT.",
      url: new URL("music/ROSE%CC%81%20%26%20Bruno%20Mars%20-%20APT.%20(Official%20Music%20Video).mp3", scriptUrl).href
    }
  ];

  // Alterne la piste à chaque chargement de la page.
  const storageKey = "lpelia-competition-music-next-track";
  let selectedIndex = 0;
  try {
    const savedIndex = Number(localStorage.getItem(storageKey));
    selectedIndex = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < tracks.length ? savedIndex : 0;
    localStorage.setItem(storageKey, String((selectedIndex + 1) % tracks.length));
  } catch (error) {
    console.warn("La mémorisation de l'alternance audio est indisponible.", error);
  }

  const selectedTrack = tracks[selectedIndex];
  const audio = document.createElement("audio");
  audio.id = "competition-background-audio";
  audio.preload = "metadata";
  audio.loop = true;
  audio.volume = 0.35;
  audio.src = selectedTrack.url;
  audio.setAttribute("type", "audio/mpeg");
  document.body.appendChild(audio);

  const label = toggle.querySelector("span:last-child");
  let loading = false;

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Mettre la musique en pause" : selectedTrack.label);
    if (label) {
      label.textContent = playing
        ? "Mettre en pause"
        : (loading ? "Chargement..." : selectedTrack.label);
    }
    toggle.disabled = loading;
  }

  function pauseWhenPageIsHidden() {
    // Les navigateurs mobiles masquent généralement la page lorsque le téléphone
    // est verrouillé ou que l'utilisateur quitte le navigateur.
    if (document.visibilityState === "hidden" && !audio.paused) {
      audio.pause();
    }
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
        if (label) label.textContent = "Réessayer la musique";
        console.error("Lecture audio impossible :", {
          track: selectedTrack.name,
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
    // Ne pas démarrer la musique si la page est déjà en arrière-plan.
    if (document.visibilityState === "hidden") return;
    playAudio();
  });

  document.addEventListener("visibilitychange", pauseWhenPageIsHidden);
  window.addEventListener("pagehide", () => audio.pause());
  window.addEventListener("freeze", () => audio.pause());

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
    console.error("Fichier audio introuvable ou illisible :", selectedTrack.name, audio.currentSrc || audio.src, audio.error);
  });

  updateToggle(false);
  audio.load();
})();