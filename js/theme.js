const savedTheme = localStorage.getItem("techstore_theme") || "light";

document.documentElement.dataset.theme = savedTheme;

const header = document.querySelector(".header");

if (header) {
    const themeButton = document.createElement("button");

    themeButton.id = "themeToggle";
    themeButton.className = "theme-toggle";
    themeButton.type = "button";

    function updateButton() {
        const isDark = document.documentElement.dataset.theme === "dark";

        themeButton.textContent = isDark ? "☀️" : "🌙";
        themeButton.title = isDark ? "Светлая тема" : "Тёмная тема";
    }

    themeButton.addEventListener("click", () => {
        const currentTheme = document.documentElement.dataset.theme;
        const newTheme = currentTheme === "dark" ? "light" : "dark";

        document.documentElement.dataset.theme = newTheme;
        localStorage.setItem("techstore_theme", newTheme);

        updateButton();
    });

    header.appendChild(themeButton);
    updateButton();
}