import { apiRequest } from "./api-client.js";

const form = document.querySelector("#auth-form");
const feedback = document.querySelector("#auth-feedback");
const submit = document.querySelector("#auth-submit");
const passwordInput = document.querySelector("#auth-password");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.textContent = "";
  submit.disabled = true;
  submit.textContent = "Connexion...";

  try {
    await apiRequest("admin-login", {
      method: "POST",
      body: { password: passwordInput.value }
    });
    window.location.replace(new URL("admin.html", window.location.href).href);
  } catch (error) {
    feedback.textContent = error.message || "Connexion impossible. Réessaie.";
  } finally {
    submit.disabled = false;
    submit.textContent = "Se connecter";
  }
});
