// Shared validation and business-rule checks for Skill Swap Platform.

export function validateUserInput({ name, email, password, consent18 }) {
  const errors = {};
  if (!name || !name.trim()) {
    errors.name = "Name is required.";
  }
  if (!email || !email.trim() || !email.includes("@")) {
    errors.email = "Valid email is required.";
  }
  if (password !== undefined && (!password || password.length < 6)) {
    errors.password = "Password must be at least 6 characters.";
  }
  if (consent18 !== undefined && !consent18) {
    errors.consent18 = "You must confirm you are 18 or older.";
  }
  return errors;
}

export function validateSkillPair(offered, wanted) {
  for (const off of offered) {
    const conflict = wanted.find(
      (w) => w.skillId === off.skillId && w.desiredLevel === off.level
    );
    if (conflict) {
      return {
        ok: false,
        error: "You cannot offer and want the same skill at the same level."
      };
    }
  }
  return { ok: true, error: null };
}

export function canRequestSwap(state, senderId, receiverId, offeredSkillId, wantedSkillId) {
  if (senderId === receiverId) {
    return { ok: false, error: "You cannot send a swap request to yourself." };
  }
  const duplicate = state.swapRequests.find(
    (r) =>
      r.status === "Pending" &&
      ((r.senderId === senderId && r.receiverId === receiverId) ||
        (r.senderId === receiverId && r.receiverId === senderId)) &&
      r.offeredSkillId === offeredSkillId &&
      r.wantedSkillId === wantedSkillId
  );
  if (duplicate) {
    return { ok: false, error: "A pending request already exists for this skill pair." };
  }
  return { ok: true, error: null };
}

export function canTransitionRequest(req, userId, action) {
  if (req.status === "Completed") {
    return { ok: false, error: "Completed swaps cannot be changed." };
  }
  if (req.status !== "Pending") {
    return { ok: false, error: "Only pending requests can be updated." };
  }
  if ((action === "accept" || action === "reject") && req.receiverId !== userId) {
    return { ok: false, error: "Only the receiver can accept or reject this request." };
  }
  if (action === "cancel" && req.senderId !== userId) {
    return { ok: false, error: "Only the sender can cancel this request." };
  }
  return { ok: true, error: null };
}
