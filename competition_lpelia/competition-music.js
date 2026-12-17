(() => {
  const toggle = document.getElementById("music-toggle");
  if (!toggle) return;

  // Fichier audio local servi avec le site (aucune dépendance YouTube).
  const audio = new Audio("./music/competition-background.mp3");
  audio.loop = true;
  audio.preload = "none";
  audio.volume = 0.35;

  const label = toggle.querySelector("span:last-child");

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Mettre la musique en pause" : "Écouter la musique");
    if (label) label.textContent = playing ? "Mettre en pause" : "Écouter la musique";
  }

  toggle.addEventListener("click", async () => {
    if (!audio.paused) {
      audio.pause();
      updateToggle(false);
      return;
    }

    try {
      await audio.play();
      updateToggle(true);
    } catch (error) {
      updateToggle(false);
      console.error("La musique n'a pas pu être lancée :", error);
    }
  });

  audio.addEventListener("play", () => updateToggle(true));
  audio.addEventListener("pause", () => updateToggle(false));
  audio.addEventListener("ended", () => updateToggle(false));
  audio.addEventListener("error", () => {
    updateToggle(false);
    console.error("Fichier audio introuvable : ./music/competition-background.mp3");
  });

  updateToggle(false);
})();