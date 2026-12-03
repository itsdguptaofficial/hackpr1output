// Persistence layer using data/seed.json, localStorage, and sessionStorage.
const STORAGE_KEY = "skillswap_state_v1";
const SESSION_USER_KEY = "skillswap_current_user_id";

async function loadSeedData() {
  const response = await fetch("data/seed.json");
  if (!response.ok) {
    throw new Error("Failed to load seed data.");
  }
  return response.json();
}

export async function initStore() {
  const existing = localStorage.getItem(STORAGE_KEY);
  if (!existing) {
    const seed = await loadSeedData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  }
}

export function getState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  return JSON.parse(raw);
}

export function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

export async function resetDemoData() {
  const seed = await loadSeedData();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  sessionStorage.removeItem(SESSION_USER_KEY);
  return seed;
}

export function getCurrentUser() {
  const userId = sessionStorage.getItem(SESSION_USER_KEY);
  if (!userId) {
    return null;
  }
  const state = getState();
  if (!state) {
    return null;
  }
  return state.users.find((u) => u.id === userId) || null;
}

export function setCurrentUser(userId) {
  if (!userId) {
    sessionStorage.removeItem(SESSION_USER_KEY);
    return;
  }
  sessionStorage.setItem(SESSION_USER_KEY, userId);
}
