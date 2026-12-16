import { supabase } from "./supabase-client.js";

const form = document.querySelector("#auth-form");
const feedback = document.querySelector("#auth-feedback");
const submit = document.querySelector("#auth-submit");
const loginPanel = document.querySelector("#login-panel");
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
        throw new Error("Cette adresse e-mail doit être confirmée. Contacte l'administrateur du projet.");
      }
      if (error.message?.toLowerCase().includes("invalid login credentials")) {
        throw new Error("E-mail ou mot de passe incorrect. Vérifie les identifiants du compte administrateur.");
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
