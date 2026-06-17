const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export async function fetchUsers() {
  const res = await fetch(`${API_BASE}/users`);
  if (!res.ok) {
    throw new Error(`Failed to fetch users: ${res.status}`);
  }
  return res.json();
}
