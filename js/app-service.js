// Application service layer for auth, profile, discovery, requests, reviews, and admin.
import { getState, saveState, setCurrentUser } from "./store.js";
import { validateUserInput, validateSkillPair } from "./validation.js";

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations: 100000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signUp({ name, email, password, location = "", bio = "", consent18 }) {
  const errors = validateUserInput({ name, email, password, consent18 });
  if (Object.keys(errors).length > 0) {
    return { ok: false, data: null, errors };
  }
  const state = getState();
  const normalizedEmail = email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, data: null, errors: { email: "Email is already registered." } };
  }
  const salt = "s-" + Date.now();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();
  const newUser = {
    id: "u-" + Date.now(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    salt,
    photo: "",
    bio: bio.trim(),
    location: location.trim(),
    role: "student",
    isPublic: true,
    isBanned: false,
    consent18At: now,
    createdAt: now
  };
  state.users.push(newUser);
  saveState(state);
  setCurrentUser(newUser.id);
  return { ok: true, data: newUser, errors: {} };
}

export async function logIn(email, password) {
  const errors = validateUserInput({ name: "ok", email, password });
  if (Object.keys(errors).length > 0) {
    return { ok: false, data: null, errors };
  }
  const state = getState();
  const normalizedEmail = email.trim().toLowerCase();
  const user = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    return { ok: false, data: null, errors: { form: "Invalid email or password." } };
  }
  if (user.isBanned) {
    return { ok: false, data: null, errors: { form: "This account is banned." } };
  }
  const computedHash = await hashPassword(password, user.salt);
  const isDemoPlainMatch = user.passwordHash.startsWith("demo-") && password === user.passwordHash;
  if (computedHash !== user.passwordHash && !isDemoPlainMatch) {
    return { ok: false, data: null, errors: { form: "Invalid email or password." } };
  }
  setCurrentUser(user.id);
  return { ok: true, data: user, errors: {} };
}

export function logOut() {
  setCurrentUser(null);
  return { ok: true, data: null, errors: {} };
}

export function deleteAccount(userId) {
  const state = getState();
  state.users = state.users.filter((u) => u.id !== userId);
  state.offered = state.offered.filter((o) => o.userId !== userId);
  state.wanted = state.wanted.filter((w) => w.userId !== userId);
  state.availability = state.availability.filter((a) => a.userId !== userId);
  saveState(state);
  setCurrentUser(null);
  return { ok: true, data: null, errors: {} };
}

export function updateProfile(userId, { name, bio, location, isPublic, offered, wanted, availability }) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) {
    return { ok: false, data: null, errors: { form: "User not found." } };
  }
  if (offered && wanted) {
    const pairCheck = validateSkillPair(offered, wanted);
    if (!pairCheck.ok) {
      return { ok: false, data: null, errors: { skills: pairCheck.error } };
    }
  }
  if (name !== undefined) user.name = name.trim();
  if (bio !== undefined) user.bio = bio.trim();
  if (location !== undefined) user.location = location.trim();
  if (isPublic !== undefined) user.isPublic = Boolean(isPublic);

  if (offered) {
    state.offered = state.offered.filter((o) => o.userId !== userId).concat(offered);
  }
  if (wanted) {
    state.wanted = state.wanted.filter((w) => w.userId !== userId).concat(wanted);
  }
  if (availability) {
    state.availability = state.availability.filter((a) => a.userId !== userId).concat(availability);
  }
  saveState(state);
  return { ok: true, data: user, errors: {} };
}
