"use strict";

const grid = document.getElementById("grid");
let catalogue = null;

function status(tool) {
  return tool.installed
    ? `<span class="status ready">Installed</span>`
    : `<span class="status missing">Not installed</span>`;
}

function card(tool) {
  const label = tool.installed ? "Open" : "Install";
  return `<article class="card">
    <h2>${tool.name}</h2>
    <div class="version">v${tool.version}</div>
    <p>${tool.description}</p>
    <div class="actions">
      <button data-open="${tool.id}" ${tool.installed ? "" : "disabled"}>Open</button>
      <button class="secondary" data-install="${tool.id}">${label}</button>
      ${status(tool)}
    </div>
  </article>`;
}

async function render() {
  catalogue = await window.yoraito.tools();
  grid.innerHTML = catalogue.tools.map(card).join("");
  document.getElementById("fine").textContent =
    `Yoraito Desktop ${catalogue.version}. Modules keep their own data under ~/.yoraito. Nothing is uploaded by this window.`;
}

grid.addEventListener("click", async (event) => {
  const open = event.target.closest("[data-open]");
  const install = event.target.closest("[data-install]");
  if (open) {
    const result = await window.yoraito.open(open.dataset.open);
    if (!result.ok) await window.yoraito.install(open.dataset.open);
  }
  if (install) {
    await window.yoraito.install(install.dataset.install);
    setTimeout(render, 1200);
  }
});

document.getElementById("claude").addEventListener("click", (event) => {
  event.preventDefault();
  if (catalogue && catalogue.claudeUrl) window.yoraito.openExternal(catalogue.claudeUrl);
});
document.getElementById("excel").addEventListener("click", (event) => {
  event.preventDefault();
  if (catalogue && catalogue.excelUrl) window.yoraito.openExternal(catalogue.excelUrl);
});
document.getElementById("labs").addEventListener("click", (event) => {
  event.preventDefault();
  window.yoraito.openExternal("https://yoraito.ai/labs");
});

render();
