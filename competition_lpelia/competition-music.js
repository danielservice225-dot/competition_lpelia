(() => {
  const toggle = document.getElementById("music-toggle");
  if (!toggle) return;
  if (!window.AudioContext && !window.webkitAudioContext) {
    toggle.disabled = true;
    toggle.lastElementChild.textContent = "Audio non pris en charge";
    return;
  }

  const tempo = 120;
  const stepDuration = 60 / tempo / 2;
  const chords = [
    { root: 60, notes: [72, 67, 69, 67, 72, 67, 64, 67] },
    { root: 55, notes: [67, 62, 64, 62, 67, 62, 59, 62] },
    { root: 57, notes: [69, 64, 65, 64, 69, 64, 60, 64] },
    { root: 53, notes: [65, 60, 62, 60, 65, 60, 57, 60] }
  ];

  let audioContext;
  let masterGain;
  let stepTimer;
  let step = 0;
  let active = false;
  let starting = false;
  let stopTapCount = 0;

  const frequencyForMidi = (note) => 440 * 2 ** ((note - 69) / 12);

  function updateToggle(playing) {
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Arrêter la musique" : "Lancer la musique");
    toggle.lastElementChild.textContent = playing ? "Arrêter la musique" : "Lancer la musique";
  }

  function playTone(frequency, start, duration, volume, type = "sine") {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function playKick(start) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(130, start);
    oscillator.frequency.exponentialRampToValueAtTime(42, start + 0.14);
    gain.gain.setValueAtTime(0.3, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  }

  function playStep() {
    const barStep = step % 8;
    const chord = chords[Math.floor(step / 8) % chords.length];
    const start = audioContext.currentTime + 0.02;

    playTone(frequencyForMidi(chord.notes[barStep]), start, 0.2, 0.24, "triangle");

    if (barStep % 2 === 0) {
      playTone(frequencyForMidi(chord.root - 12), start, 0.28, 0.2, "sine");
    }
    if (barStep === 0 || barStep === 4) {
      playKick(start);
    }

    step = (step + 1) % (chords.length * 8);
  }

  async function startMusic() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || starting) return;

    starting = true;
    try {
      audioContext = new Context();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(audioContext.destination);
      await audioContext.resume();

      step = 0;
      active = true;
      stopTapCount = 0;
      updateToggle(true);
      playStep();
      stepTimer = window.setInterval(playStep, stepDuration * 1000);
    } catch (error) {
      active = false;
      updateToggle(false);
      console.error("Impossible de lancer la musique de compétition.", error);
      if (audioContext) {
        await audioContext.close();
        audioContext = undefined;
        masterGain = undefined;
      }
    } finally {
      starting = false;
    }
  }

  function stopMusic() {
    active = false;
    stopTapCount = 0;
    window.clearInterval(stepTimer);
    updateToggle(false);

    if (audioContext) {
      const contextToClose = audioContext;
      masterGain.gain.setTargetAtTime(0, contextToClose.currentTime, 0.04);
      window.setTimeout(() => contextToClose.close(), 180);
      audioContext = undefined;
      masterGain = undefined;
    }
  }

  function handleInteraction(event) {
    if (toggle.contains(event.target)) return;

    if (!active) {
      void startMusic();
      return;
    }

    stopTapCount += 1;
    if (stopTapCount >= 3) stopMusic();
  }

  toggle.addEventListener("click", () => {
    if (starting) return;
    if (active) {
      stopMusic();
    } else {
      void startMusic();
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
