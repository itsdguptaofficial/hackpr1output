// Visitor views: landing, browse, public profile, signup, login, privacy.
import { getState } from "../store.js";
import { signUp, logIn, searchListings, getTrustSummary } from "../app-service.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderLanding(container) {
  const h1 = el("h1", "", "Exchange skills on campus without paying for classes.");
  container.appendChild(h1);

  const example = el("div", "card");
  example.appendChild(el("p", "", "Example swap"));
  const swap = el("div", "swap-block is-mutual");
  const left = el("div", "swap-side");
  left.appendChild(el("strong", "", "You teach"));
  left.appendChild(el("div", "", "Python · Intermediate"));
  const arrow = el("div", "", "<->");
  arrow.setAttribute("aria-hidden", "true");
  const right = el("div", "swap-side");
  right.appendChild(el("strong", "", "Diya teaches"));
  right.appendChild(el("div", "", "Guitar · Beginner"));
  swap.append(left, arrow, right);
  example.appendChild(swap);

  const actions = el("div", "");
  const cta = el("a", "btn btn-primary", "Sign up");
  cta.href = "#/signup";
  const browse = el("a", "btn btn-secondary", "Browse skills");
  browse.href = "#/browse";
  browse.style.marginLeft = "0.75rem";
  actions.append(cta, browse);
  example.appendChild(actions);
  container.appendChild(example);

  const how = el("section", "card");
  how.appendChild(el("h2", "", "How it works"));
  const ol = el("ol", "");
  ["Create a profile with offered and wanted skills.", "View mutual matches and send a swap request.", "Meet, confirm completion, and leave a review."].forEach((step) => {
    ol.appendChild(el("li", "", step));
  });
  how.appendChild(ol);
  container.appendChild(how);
}

export function renderBrowse(container) {
  const state = getState();
  container.appendChild(el("h1", "", "Browse skills"));

  const form = el("form", "card grid-2");
  const qInput = el("input", "");
  qInput.type = "search";
  qInput.placeholder = "Search skill";
  qInput.setAttribute("aria-label", "Search skill");

  const catSelect = el("select", "");
  catSelect.setAttribute("aria-label", "Category");
  catSelect.appendChild(el("option", "", "All categories"));
  catSelect.firstChild.value = "";
  const categories = [...new Set(state.skills.map((s) => s.category))];
  categories.forEach((c) => {
    const opt = el("option", "", c);
    opt.value = c;
    catSelect.appendChild(opt);
  });

  const btn = el("button", "btn btn-primary", "Search");
  btn.type = "submit";
  form.append(qInput, catSelect, btn);
  container.appendChild(form);

  const resultsBox = el("div", "grid-2");
  container.appendChild(resultsBox);

  function showResults() {
    resultsBox.textContent = "";
    const items = searchListings({ query: qInput.value, category: catSelect.value });
    if (items.length === 0) {
      resultsBox.appendChild(el("p", "card", "No matching skills found. Try clearing filters."));
      return;
    }
    items.forEach(({ off, user, skill }) => {
      const card = el("div", "card");
      card.appendChild(el("h2", "", skill.name));
      card.appendChild(el("p", "", `${skill.category} · ${off.level} (self-declared)`));
      card.appendChild(el("p", "", `${user.name} · ${user.location || "Campus"}`));
      const link = el("a", "btn btn-secondary", "View profile");
      link.href = `#/user/${user.id}`;
      card.appendChild(link);
      resultsBox.appendChild(card);
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    showResults();
  });
  showResults();
}

export function renderPublicProfile(container, userId) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.isPublic && !u.isBanned);
  if (!user) {
    container.appendChild(el("h1", "", "Profile not available"));
    return;
  }
  const trust = getTrustSummary(user.id);
  container.appendChild(el("h1", "", user.name));
  container.appendChild(el("p", "", `${user.location || "Campus"} · ${trust.label}`));
  container.appendChild(el("p", "", user.bio));

  const offered = state.offered.filter((o) => o.userId === user.id && o.isActive);
  const offCard = el("div", "card");
  offCard.appendChild(el("h2", "", "Offered skills"));
  offered.forEach((o) => {
    const sk = state.skills.find((s) => s.id === o.skillId);
    offCard.appendChild(el("p", "", `${sk ? sk.name : o.skillId} (${o.level})`));
  });
  container.appendChild(offCard);
}

export function renderAuth(container, mode, onSuccess) {
  const isSignup = mode === "signup";
  container.appendChild(el("h1", "", isSignup ? "Sign up" : "Log in"));
  container.appendChild(el("p", "notice", "Prototype. Use made-up details and a test password."));

  const form = el("form", "form-box card");
  const errBox = el("div", "error-text");

  let nameInput;
  if (isSignup) {
    const f = el("div", "field");
    const l = el("label", "", "Full name");
    nameInput = el("input", "");
    nameInput.required = true;
    f.append(l, nameInput);
    form.appendChild(f);
  }

  const ef = el("div", "field");
  ef.appendChild(el("label", "", "Email"));
  const emailInput = el("input", "");
  emailInput.type = "email";
  emailInput.required = true;
  ef.appendChild(emailInput);

  const pf = el("div", "field");
  pf.appendChild(el("label", "", "Password"));
  const passInput = el("input", "");
  passInput.type = "password";
  passInput.required = true;
  pf.appendChild(passInput);

  form.append(ef, pf);

  let consentBox;
  if (isSignup) {
    const cf = el("div", "field");
    const cl = el("label", "");
    consentBox = el("input", "");
    consentBox.type = "checkbox";
    consentBox.style.width = "auto";
    consentBox.style.minHeight = "auto";
    cl.append(consentBox, document.createTextNode(" I confirm I am 18 or older."));
    cf.appendChild(cl);
    form.appendChild(cf);
  }

  const submit = el("button", "btn btn-primary", isSignup ? "Create account" : "Log in");
  submit.type = "submit";
  form.append(errBox, submit);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errBox.textContent = "";
    const res = isSignup
      ? await signUp({ name: nameInput.value, email: emailInput.value, password: passInput.value, consent18: consentBox.checked })
      : await logIn(emailInput.value, passInput.value);
    if (!res.ok) {
      errBox.textContent = Object.values(res.errors).join(" ");
      return;
    }
    onSuccess(res.data);
  });
  container.appendChild(form);
}

export function renderPrivacy(container) {
  container.appendChild(el("h1", "", "Privacy notice"));
  container.appendChild(el("p", "card", "This is a browser-only prototype. Data is stored in localStorage on this device. Use made-up details only."));
}
