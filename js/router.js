// Hash router, navigation, and global dialog/storage handlers.
import { initStore, getCurrentUser, resetDemoData } from "./store.js";
import { logOut } from "./app-service.js";
import { renderLanding, renderBrowse, renderPublicProfile, renderAuth, renderPrivacy } from "./views/visitor.js";
import { renderMatches, renderRequests, renderProfile } from "./views/student.js";
import { renderAdminReports, renderAdminStats } from "./views/admin.js";

const app = document.getElementById("app");
const nav = document.getElementById("main-nav");
const liveRegion = document.getElementById("live-region");

export function announce(msg) {
  liveRegion.textContent = msg;
}

function renderNav(user, hash) {
  nav.textContent = "";
  const links = !user
    ? [
        ["#/browse", "Browse"],
        ["#/login", "Log in"],
        ["#/signup", "Sign up"]
      ]
    : user.role === "admin"
    ? [
        ["#/admin/reports", "Reports"],
        ["#/admin/stats", "Stats"]
      ]
    : [
        ["#/matches", "Matches"],
        ["#/browse", "Browse"],
        ["#/requests", "Requests"],
        ["#/profile", "Profile"]
      ];

  links.forEach(([href, label]) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    if (hash === href) a.setAttribute("aria-current", "page");
    nav.appendChild(a);
  });

  if (user) {
    const outBtn = document.createElement("button");
    outBtn.type = "button";
    outBtn.textContent = "Log out";
    outBtn.addEventListener("click", () => {
      logOut();
      window.location.hash = "#/";
      renderRoute();
    });
    nav.appendChild(outBtn);
  }
}

export function renderRoute() {
  const hash = window.location.hash || "#/";
  const user = getCurrentUser();
  renderNav(user, hash);
  app.textContent = "";

  if (hash === "#/" || hash === "") {
    renderLanding(app);
  } else if (hash === "#/browse") {
    renderBrowse(app);
  } else if (hash.startsWith("#/user/")) {
    renderPublicProfile(app, hash.replace("#/user/", ""));
  } else if (hash === "#/signup") {
    renderAuth(app, "signup", () => {
      window.location.hash = "#/profile";
      renderRoute();
    });
  } else if (hash === "#/login") {
    renderAuth(app, "login", (u) => {
      window.location.hash = u.role === "admin" ? "#/admin/reports" : "#/matches";
      renderRoute();
    });
  } else if (hash === "#/privacy") {
    renderPrivacy(app);
  } else if (hash === "#/matches" && user) {
    renderMatches(app, user);
  } else if (hash === "#/requests" && user) {
    renderRequests(app, user, renderRoute);
  } else if (hash === "#/profile" && user) {
    renderProfile(app, user, renderRoute);
  } else if (hash === "#/admin/reports" && user && user.role === "admin") {
    renderAdminReports(app, user, renderRoute);
  } else if (hash === "#/admin/stats" && user && user.role === "admin") {
    renderAdminStats(app);
  } else {
    const h1 = document.createElement("h1");
    h1.textContent = "View coming soon";
    app.appendChild(h1);
  }

  const h1 = app.querySelector("h1");
  if (h1) {
    document.title = `${h1.textContent} — SKILL SWAP`;
    h1.setAttribute("tabindex", "-1");
    h1.focus();
  }
}

document.getElementById("reset-demo-btn").addEventListener("click", async () => {
  await resetDemoData();
  announce("Demo data reset.");
  window.location.hash = "#/";
  renderRoute();
});

window.addEventListener("hashchange", renderRoute);
window.addEventListener("storage", renderRoute);

initStore().then(renderRoute);
