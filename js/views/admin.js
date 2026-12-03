// Admin views: moderation report queue and platform statistics.
import { getState } from "../store.js";
import { adminAction, getAdminStats } from "../app-service.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderAdminReports(container, adminUser, onUpdate) {
  const state = getState();
  container.appendChild(el("h1", "", "Admin reports"));

  if (state.reports.length === 0) {
    container.appendChild(el("p", "card", "No reports in queue."));
    return;
  }

  state.reports.forEach((rep) => {
    const target = state.users.find((u) => u.id === rep.targetUserId);
    const card = el("div", "card");
    card.appendChild(el("span", `status-label status-${rep.status === "Open" ? "Pending" : "Accepted"}`, rep.status));
    card.appendChild(el("h2", "", `Target: ${target ? target.name : rep.targetUserId}`));
    card.appendChild(el("p", "", `Reason: ${rep.reason} — ${rep.description}`));

    if (rep.status === "Open") {
      const noteIn = el("input", "");
      noteIn.placeholder = "Moderation note (optional)";
      const warnBtn = el("button", "btn btn-secondary", "Warn");
      warnBtn.addEventListener("click", () => { adminAction(adminUser.id, rep.id, "warn", noteIn.value); onUpdate(); });
      const banBtn = el("button", "btn btn-destructive", "Ban user");
      banBtn.style.marginLeft = "0.75rem";
      banBtn.addEventListener("click", () => { adminAction(adminUser.id, rep.id, "ban", noteIn.value); onUpdate(); });
      card.append(noteIn, warnBtn, banBtn);
    }
    container.appendChild(card);
  });
}

export function renderAdminStats(container) {
  const stats = getAdminStats();
  container.appendChild(el("h1", "", "Platform stats"));

  const grid = el("div", "grid-2");
  [
    ["Total users", stats.totalUsers],
    ["Active swaps", stats.activeSwaps],
    ["Completed swaps", stats.completedSwaps]
  ].forEach(([label, val]) => {
    const card = el("div", "card");
    card.appendChild(el("p", "", label));
    card.appendChild(el("strong", "", String(val)));
    grid.appendChild(card);
  });
  container.appendChild(grid);

  const popCard = el("div", "card");
  popCard.appendChild(el("h2", "", "Popular skills"));
  const ol = el("ol", "");
  stats.popularSkills.forEach((s) => {
    ol.appendChild(el("li", "", `${s.name} (${s.count})`));
  });
  popCard.appendChild(ol);
  container.appendChild(popCard);
}
