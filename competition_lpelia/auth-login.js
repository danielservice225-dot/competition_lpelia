import { supabase } from "./supabase-client.js";

const form = document.querySelector("#auth-form");
const feedback = document.querySelector("#auth-feedback");
const submit = document.querySelector("#auth-submit");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.textContent = "";
  submit.disabled = true;
  submit.textContent = "Connexion...";

  const email = document.querySelector("#auth-email").value.trim();
  const password = document.querySelector("#auth-password").value;

  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) throw userError || new Error("Session introuvable.");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (profileError) throw new Error("Profil introuvable. Contacte l'administrateur.");
    if (profile.role !== "admin") {
      await supabase.auth.signOut();
      throw new Error("Ce compte n'a pas les droits administrateur.");
    }

    window.location.replace(new URL("admin.html", window.location.href).href);
  } catch (error) {
    feedback.textContent = error.message || "Connexion impossible. Vérifie tes identifiants.";
    await supabase.auth.signOut();
  } finally {
    submit.disabled = false;
    submit.textContent = "Se connecter";
  }
});

const { data: { session } } = await supabase.auth.getSession();
if (session) {
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
  if (profile?.role === "admin") window.location.replace(new URL("admin.html", window.location.href).href);
}
