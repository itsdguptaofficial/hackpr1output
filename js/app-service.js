// Application service layer for auth, profile, discovery, requests, reviews, and admin.
import { getState, saveState, setCurrentUser } from "./store.js";
import {
  validateUserInput,
  validateSkillPair,
  canRequestSwap,
  canTransitionRequest
} from "./validation.js";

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

export function searchListings({ query = "", category = "", level = "", dayOfWeek = "", location = "" } = {}) {
  const state = getState();
  const q = query.trim().toLowerCase();
  const loc = location.trim().toLowerCase();

  return state.offered
    .filter((off) => off.isActive)
    .map((off) => {
      const user = state.users.find((u) => u.id === off.userId);
      const skill = state.skills.find((s) => s.id === off.skillId);
      const avail = state.availability.filter((a) => a.userId === off.userId);
      return { off, user, skill, avail };
    })
    .filter(({ user, skill }) => user && skill && user.isPublic && !user.isBanned)
    .filter(({ off, user, skill, avail }) => {
      if (q && !skill.name.toLowerCase().includes(q) && !off.description.toLowerCase().includes(q)) {
        return false;
      }
      if (category && skill.category !== category) {
        return false;
      }
      if (level && off.level !== level) {
        return false;
      }
      if (loc && !user.location.toLowerCase().includes(loc)) {
        return false;
      }
      if (dayOfWeek && !avail.some((a) => a.dayOfWeek === dayOfWeek)) {
        return false;
      }
      return true;
    });
}

export function getMutualMatches(userId) {
  const state = getState();
  const myOffered = state.offered.filter((o) => o.userId === userId && o.isActive);
  const myWanted = state.wanted.filter((w) => w.userId === userId);
  const myAvail = state.availability.filter((a) => a.userId === userId);

  const matches = [];
  for (const other of state.users) {
    if (other.id === userId || !other.isPublic || other.isBanned || other.role === "admin") {
      continue;
    }
    const theirOffered = state.offered.filter((o) => o.userId === other.id && o.isActive);
    const theirWanted = state.wanted.filter((w) => w.userId === other.id);

    const iCanTeachThem = myOffered.find((mo) => theirWanted.some((tw) => tw.skillId === mo.skillId));
    const theyCanTeachMe = theirOffered.find((to) => myWanted.some((mw) => mw.skillId === to.skillId));
    if (!iCanTeachThem || !theyCanTeachMe) {
      continue;
    }

    const theirAvail = state.availability.filter((a) => a.userId === other.id);
    const overlappingDays = myAvail
      .filter((ma) => theirAvail.some((ta) => ta.dayOfWeek === ma.dayOfWeek))
      .map((a) => a.dayOfWeek);

    matches.push({
      user: other,
      offeredSkillId: iCanTeachThem.skillId,
      wantedSkillId: theyCanTeachMe.skillId,
      overlappingDays
    });
  }
  return matches;
}

export function createRequest({ senderId, receiverId, offeredSkillId, wantedSkillId, proposedTime, message }) {
  const state = getState();
  const check = canRequestSwap(state, senderId, receiverId, offeredSkillId, wantedSkillId);
  if (!check.ok) {
    return { ok: false, data: null, errors: { form: check.error } };
  }
  if (!proposedTime || !proposedTime.trim()) {
    return { ok: false, data: null, errors: { proposedTime: "Proposed time is required." } };
  }
  const req = {
    id: "req-" + Date.now(),
    senderId,
    receiverId,
    offeredSkillId,
    wantedSkillId,
    proposedTime: proposedTime.trim(),
    message: (message || "").trim(),
    status: "Pending",
    createdAt: new Date().toISOString(),
    respondedAt: null,
    senderConfirmedAt: null,
    receiverConfirmedAt: null,
    completedAt: null,
    cancelledBy: null
  };
  state.swapRequests.push(req);
  saveState(state);
  return { ok: true, data: req, errors: {} };
}

export function respondRequest(reqId, userId, action) {
  const state = getState();
  const req = state.swapRequests.find((r) => r.id === reqId);
  if (!req) {
    return { ok: false, data: null, errors: { form: "Request not found." } };
  }
  const check = canTransitionRequest(req, userId, action);
  if (!check.ok) {
    return { ok: false, data: null, errors: { form: check.error } };
  }
  const now = new Date().toISOString();
  req.respondedAt = now;
  if (action === "accept") req.status = "Accepted";
  if (action === "reject") req.status = "Rejected";
  if (action === "cancel") {
    req.status = "Cancelled";
    req.cancelledBy = userId;
  }
  saveState(state);
  return { ok: true, data: req, errors: {} };
}

export function confirmCompletion(reqId, userId) {
  const state = getState();
  const req = state.swapRequests.find((r) => r.id === reqId);
  if (!req || req.status !== "Accepted") {
    return { ok: false, data: null, errors: { form: "Only accepted swaps can be confirmed." } };
  }
  const now = new Date().toISOString();
  if (req.senderId === userId) req.senderConfirmedAt = now;
  if (req.receiverId === userId) req.receiverConfirmedAt = now;
  if (req.senderConfirmedAt && req.receiverConfirmedAt) {
    req.status = "Completed";
    req.completedAt = now;
  }
  saveState(state);
  return { ok: true, data: req, errors: {} };
}
