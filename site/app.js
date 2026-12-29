const root = document.documentElement;

// Tema
const themeButton = document.getElementById("theme");
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.style.colorScheme ? root.style.colorScheme === "dark" : prefersDark.matches);
const labelTheme = () => (themeButton.textContent = isDark() ? "Açık tema" : "Koyu tema");
themeButton.hidden = false;
labelTheme();
prefersDark.addEventListener("change", labelTheme);
themeButton.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.style.colorScheme = next;
    try {
        localStorage.setItem("color-scheme", next);
    } catch {}
    labelTheme();
});

// Kopyalama
for (const button of document.querySelectorAll("[data-copy]")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
        const source = document.getElementById(button.dataset.copy);
        try {
            await navigator.clipboard.writeText(source.textContent);
            button.textContent = "Kopyalandı";
        } catch {
            getSelection().selectAllChildren(source);
            button.textContent = "Seçildi";
        }
        setTimeout(() => (button.textContent = "Kopyala"), 1500);
    });
}
