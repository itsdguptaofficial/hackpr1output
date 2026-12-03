// Student views: profile, mutual matches, and swap requests.
import { getState } from "../store.js";
import {
  updateProfile,
  deleteAccount,
  getMutualMatches,
  createRequest,
  respondRequest,
  confirmCompletion,
  submitReview,
  createReport,
  getTrustSummary,
  getBadges
} from "../app-service.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderMatches(container, user) {
  const state = getState();
  container.appendChild(el("h1", "", "Mutual matches"));
  const matches = getMutualMatches(user.id);
  if (matches.length === 0) {
    container.appendChild(el("p", "card", "No mutual matches yet. Add another wanted skill in your profile."));
    return;
  }

  matches.forEach((m) => {
    const card = el("div", "card");
    const trust = getTrustSummary(m.user.id);
    const badges = getBadges(m.user.id);
    const badgeText = badges.length > 0 ? ` · ${badges.join(", ")}` : "";
    card.appendChild(el("h2", "", `${m.user.name} · ${trust.label}${badgeText}`));
    const offSkill = state.skills.find((s) => s.id === m.offeredSkillId);
    const wantSkill = state.skills.find((s) => s.id === m.wantedSkillId);

    const swap = el("div", "swap-block is-mutual");
    const left = el("div", "swap-side");
    left.appendChild(el("strong", "", "You teach"));
    left.appendChild(el("div", "", offSkill ? offSkill.name : m.offeredSkillId));
    const arrow = el("div", "", "<->");
    arrow.setAttribute("aria-hidden", "true");
    const right = el("div", "swap-side");
    right.appendChild(el("strong", "", `${m.user.name} teaches`));
    right.appendChild(el("div", "", wantSkill ? wantSkill.name : m.wantedSkillId));
    swap.append(left, arrow, right);
    card.appendChild(swap);

    if (m.overlappingDays.length > 0) {
      card.appendChild(el("p", "", `Overlapping availability: ${m.overlappingDays.join(", ")}`));
    }

    const reqForm = el("form", "form-box");
    const timeIn = el("input", "");
    timeIn.placeholder = "Proposed time (e.g. Mon 17:30 Online)";
    timeIn.required = true;
    const msgIn = el("input", "");
    msgIn.placeholder = "Short message (optional)";
    const err = el("div", "error-text");
    const btn = el("button", "btn btn-primary", "Send request");
    btn.type = "submit";
    reqForm.append(timeIn, msgIn, err, btn);

    reqForm.addEventListener("submit", (e) => {
      e.preventDefault();
      err.textContent = "";
      const res = createRequest({
        senderId: user.id,
        receiverId: m.user.id,
        offeredSkillId: m.offeredSkillId,
        wantedSkillId: m.wantedSkillId,
        proposedTime: timeIn.value,
        message: msgIn.value
      });
      if (!res.ok) {
        err.textContent = Object.values(res.errors).join(" ");
        return;
      }
      window.location.hash = "#/requests";
    });
    card.appendChild(reqForm);
    container.appendChild(card);
  });
}

export function renderRequests(container, user, onUpdate) {
  const state = getState();
  container.appendChild(el("h1", "", "Swap requests"));
  const myReqs = state.swapRequests.filter((r) => r.senderId === user.id || r.receiverId === user.id);
  if (myReqs.length === 0) {
    container.appendChild(el("p", "card", "No swap requests yet."));
    return;
  }

  myReqs.forEach((req) => {
    const isSender = req.senderId === user.id;
    const otherId = isSender ? req.receiverId : req.senderId;
    const other = state.users.find((u) => u.id === otherId);
    const offSkill = state.skills.find((s) => s.id === req.offeredSkillId);
    const wantSkill = state.skills.find((s) => s.id === req.wantedSkillId);

    const card = el("div", "card");
    const status = el("span", `status-label status-${req.status}`, req.status);
    card.appendChild(status);
    card.appendChild(el("h2", "", `${isSender ? "To" : "From"} ${other ? other.name : otherId}`));
    card.appendChild(el("p", "", `${offSkill ? offSkill.name : req.offeredSkillId} <-> ${wantSkill ? wantSkill.name : req.wantedSkillId}`));
    card.appendChild(el("p", "", `Proposed: ${req.proposedTime}`));

    if (req.status === "Accepted" && other) {
      card.appendChild(el("p", "notice", `Contact email: ${other.email}. Meet in a public place or online.`));
    }

    const actions = el("div", "");
    if (req.status === "Pending" && !isSender) {
      const acc = el("button", "btn btn-primary", "Accept");
      acc.addEventListener("click", () => { respondRequest(req.id, user.id, "accept"); onUpdate(); });
      const rej = el("button", "btn btn-secondary", "Reject");
      rej.style.marginLeft = "0.75rem";
      rej.addEventListener("click", () => { respondRequest(req.id, user.id, "reject"); onUpdate(); });
      actions.append(acc, rej);
    }
    if (req.status === "Pending" && isSender) {
      const can = el("button", "btn btn-secondary", "Cancel");
      can.addEventListener("click", () => { respondRequest(req.id, user.id, "cancel"); onUpdate(); });
      actions.append(can);
    }
    if (req.status === "Accepted") {
      const conf = el("button", "btn btn-primary", "Confirm completion");
      conf.addEventListener("click", () => { confirmCompletion(req.id, user.id); onUpdate(); });
      const rep = el("button", "btn btn-secondary", "Report");
      rep.style.marginLeft = "0.75rem";
      rep.addEventListener("click", () => {
        createReport({ reporterId: user.id, targetUserId: otherId, reason: "Issue", description: "Reported from swap." });
        onUpdate();
      });
      actions.append(conf, rep);
    }
    if (req.status === "Completed") {
      const already = state.reviews.some((rv) => rv.swapId === req.id && rv.reviewerId === user.id);
      if (!already) {
        const revBtn = el("button", "btn btn-primary", "Leave 5-star review");
        revBtn.addEventListener("click", () => {
          submitReview(req.id, user.id, 5, "Great swap.");
          onUpdate();
        });
        actions.append(revBtn);
      }
    }
    card.appendChild(actions);
    container.appendChild(card);
  });
}

export function renderProfile(container, user, onUpdate) {
  container.appendChild(el("h1", "", "Your profile"));
  const form = el("form", "form-box card");

  const nf = el("div", "field");
  nf.appendChild(el("label", "", "Name"));
  const nameIn = el("input", "");
  nameIn.value = user.name;
  nf.appendChild(nameIn);

  const lf = el("div", "field");
  lf.appendChild(el("label", "", "Location (optional)"));
  const locIn = el("input", "");
  locIn.value = user.location || "";
  lf.appendChild(locIn);

  const bf = el("div", "field");
  bf.appendChild(el("label", "", "Bio"));
  const bioIn = el("textarea", "");
  bioIn.value = user.bio || "";
  bf.appendChild(bioIn);

  const pf = el("div", "field");
  const pl = el("label", "");
  const pubBox = el("input", "");
  pubBox.type = "checkbox";
  pubBox.checked = user.isPublic;
  pubBox.style.width = "auto";
  pubBox.style.minHeight = "auto";
  pl.append(pubBox, document.createTextNode(" Public profile"));
  pf.appendChild(pl);

  const saveBtn = el("button", "btn btn-primary", "Save");
  saveBtn.type = "submit";
  form.append(nf, lf, bf, pf, saveBtn);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    updateProfile(user.id, { name: nameIn.value, location: locIn.value, bio: bioIn.value, isPublic: pubBox.checked });
    onUpdate();
  });
  container.appendChild(form);

  const delBtn = el("button", "btn btn-destructive", "Delete account");
  delBtn.addEventListener("click", () => {
    deleteAccount(user.id);
    window.location.hash = "#/";
    onUpdate();
  });
  container.appendChild(delBtn);
}
