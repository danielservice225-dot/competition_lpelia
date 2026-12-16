export async function apiRequest(action, { method = "GET", body } = {}) {
  const response = await fetch(`api/index.php?action=${encodeURIComponent(action)}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Réponse invalide du serveur.");
  }

  if (!response.ok || result.success !== true) {
    const error = new Error(result.message || "La requête a échoué.");
    error.status = response.status;
    throw error;
  }

  return result;
}
