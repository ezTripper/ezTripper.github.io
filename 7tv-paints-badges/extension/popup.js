const toggle = document.getElementById("enabled");
const status = document.getElementById("status");

chrome.storage.local.get({ enabled: true }).then(({ enabled }) => {
  toggle.checked = enabled !== false;
});

toggle.addEventListener("change", async () => {
  await chrome.storage.local.set({ enabled: toggle.checked });
  status.textContent = toggle.checked
    ? "Расширение включено. Обновите вкладку Twitch, если изменения не появились."
    : "Расширение выключено.";
});