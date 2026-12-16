import { supabase } from "./supabase-client.js";

const form = document.querySelector("#auth-form");
const feedback = document.querySelector("#auth-feedback");
const submit = document.querySelector("#auth-submit");
const forgotButton = document.querySelector("#forgot-password");
const loginPanel = document.querySelector("#login-panel");
const recoveryPanel = document.querySelector("#recovery-panel");
const recoveryForm = document.querySelector("#recovery-form");
const recoveryFeedback = document.querySelector("#recovery-feedback");
const recoverySubmit = document.querySelector("#recovery-submit");

function showRecovery() {
  loginPanel.hidden = true;
  recoveryPanel.hidden = false;
}

supabase.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") showRecovery();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.textContent = "";
  submit.disabled = true;
  submit.textContent = "Connexion...";

  const email = document.querySelector("#auth-email").value.trim().toLowerCase();
  const password = document.querySelector("#auth-password").value;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message?.toLowerCase().includes("email not confirmed")) {
        throw new Error("Cette adresse e-mail doit être confirmée. Utilise le lien de réinitialisation ou contacte l'administrateur du projet.");
      }
      if (error.message?.toLowerCase().includes("invalid login credentials")) {
        throw new Error("E-mail ou mot de passe incorrect. Vérifie l'adresse du compte administrateur ou utilise « Mot de passe oublié ».");
      }
      throw error;
    }

    const user = data?.user;
    if (!user) throw new Error("Compte Supabase introuvable.");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw new Error("Impossible de vérifier le rôle administrateur : " + profileError.message);
    if (profile?.role !== "admin") {
      await supabase.auth.signOut();
      throw new Error("Ce compte est connecté, mais il ne possède pas le rôle administrateur.");
    }

    window.location.replace(new URL("admin.html", window.location.href).href);
  } catch (error) {
    feedback.textContent = error.message || "Connexion impossible. Réessaie.";
    await supabase.auth.signOut();
  } finally {
    submit.disabled = false;
    submit.textContent = "Se connecter";
  }
});

forgotButton.addEventListener("click", async () => {
  feedback.textContent = "";
  const email = document.querySelector("#auth-email").value.trim().toLowerCase();
  if (!email) {
    feedback.textContent = "Saisis d'abord l'adresse e-mail du compte administrateur.";
    document.querySelector("#auth-email").focus();
    return;
  }

  forgotButton.disabled = true;
  forgotButton.textContent = "Envoi en cours...";
  try {
    const redirectTo = new URL("auth.html?mode=recovery", window.location.href).href;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    feedback.style.color = "#16845b";
    feedback.textContent = "Si ce compte existe, un lien de réinitialisation vient d'être envoyé à cette adresse.";
  } catch (error) {
    feedback.style.color = "#c43d43";
    feedback.textContent = error.message || "Impossible d'envoyer le lien de réinitialisation.";
  } finally {
    forgotButton.disabled = false;
    forgotButton.textContent = "Mot de passe oublié ? Recevoir un lien de réinitialisation";
  }
});

recoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  recoveryFeedback.textContent = "";
  const password = document.querySelector("#new-password").value;
  const confirmation = document.querySelector("#confirm-password").value;
  if (password.length < 8) {
    recoveryFeedback.textContent = "Le mot de passe doit contenir au moins 8 caractères.";
    return;
  }
  if (password !== confirmation) {
    recoveryFeedback.textContent = "Les deux mots de passe ne correspondent pas.";
    return;
  }

  recoverySubmit.disabled = true;
  recoverySubmit.textContent = "Enregistrement...";
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    await supabase.auth.signOut();
    recoveryPanel.hidden = true;
    loginPanel.hidden = false;
    recoveryFeedback.style.color = "#16845b";
    feedback.style.color = "#16845b";
    feedback.textContent = "Mot de passe modifié. Tu peux maintenant te connecter.";
    document.querySelector("#auth-password").value = "";
    history.replaceState({}, document.title, new URL("auth.html", window.location.href).pathname);
  } catch (error) {
    recoveryFeedback.style.color = "#c43d43";
    recoveryFeedback.textContent = error.message || "La modification du mot de passe a échoué.";
  } finally {
    recoverySubmit.disabled = false;
    recoverySubmit.textContent = "Enregistrer le mot de passe";
  }
});

const { data: { session } } = await supabase.auth.getSession();
if (session && !new URLSearchParams(window.location.search).has("mode")) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  if (profile?.role === "admin") {
    window.location.replace(new URL("admin.html", window.location.href).href);
  }
}
