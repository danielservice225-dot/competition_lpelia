import { supabase } from "./supabase-client.js";

const loginCard = document.getElementById("login-card");
const dashboard = document.getElementById("dashboard");

function deny(message) {
  document.body.innerHTML = "";
  const main = document.createElement("main");
  main.style.cssText = "min-height:100vh;display:grid;place-items:center;padding:24px;font:16px Arial,sans-serif;color:#172033;text-align:center";
  const panel = document.createElement("section");
  panel.style.cssText = "max-width:480px;padding:28px;border:1px solid #dde4ef;border-radius:14px;background:white;box-shadow:0 12px 36px #10233f18";
  const title = document.createElement("h1");
  title.textContent = "Accès refusé";
  const detail = document.createElement("p");
  detail.textContent = message;
  const link = document.createElement("a");
  link.href = "auth.html";
  link.textContent = "Retour à la connexion";
  panel.append(title, detail, link);
  main.append(panel);
  document.body.append(main);
}

async function protectAdminRoute() {
  if (loginCard) loginCard.hidden = true;
  if (dashboard) dashboard.hidden = true;

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) {
    window.location.replace(new URL("auth.html", window.location.href).href);
    return;
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    await supabase.auth.signOut();
    window.location.replace(new URL("auth.html", window.location.href).href);
    return;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "admin") {
    await supabase.auth.signOut();
    deny("Ton compte est connecté, mais il ne possède pas le rôle administrateur.");
    return;
  }

  // Le contrôle de rôle est validé côté Supabase avant d'afficher la page.
  if (dashboard) dashboard.hidden = false;

  // Le bouton de déconnexion utilise désormais Supabase Auth.
  const logout = document.getElementById("logout-btn");
  if (logout) {
    logout.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      await supabase.auth.signOut();
      window.location.replace(new URL("auth.html", window.location.href).href);
    }, true);
  }
}

protectAdminRoute().catch((error) => {
  console.error("Admin route guard:", error);
  deny("Impossible de vérifier les autorisations. Réessaie.");
});
