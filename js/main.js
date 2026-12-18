import {
    db,
    money,
    getCart,
    saveCart,
    updateCartCount,
    escapeHtml
} from "./supabase.js";

const grid = document.querySelector("#productGrid");
const search = document.querySelector("#searchInput");
const categories = document.querySelector("#categoryList");
const sort = document.querySelector("#sortSelect");

let products = [];
let activeCategory = "all";

// Настройки кэширования
const PRODUCTS_CACHE_KEY = "techstore_products_cache";
const PRODUCTS_CACHE_TIME = 5 * 60 * 1000;

// Корзина
updateCartCount();

// Мобильное меню
document.querySelector("#menuBtn")?.addEventListener("click", () => {
    document.querySelector("#mobileNav")?.classList.toggle("open");
});

// Получение товаров из кэша
function getCachedProducts() {
    try {
        const cached = JSON.parse(
            localStorage.getItem(PRODUCTS_CACHE_KEY)
        );

        if (!cached || !Array.isArray(cached.products)) {
            return null;
        }

        return cached;
    } catch {
        return null;
    }
}

// Сохранение товаров в кэш
function saveCachedProducts(products) {
    try {
        localStorage.setItem(
            PRODUCTS_CACHE_KEY,
            JSON.stringify({
                products,
                timestamp: Date.now()
            })
        );
    } catch (error) {
        console.warn("Не удалось сохранить каталог в кэш:", error);
    }
}

// Отображение товаров
function render() {
    if (!grid) return;

    let list = products.filter(p =>
        (activeCategory === "all" || p.category === activeCategory) &&
        (`${p.title} ${p.description || ""} ${p.category}`)
            .toLowerCase()
            .includes((search?.value || "").toLowerCase())
    );

    if (sort?.value === "cheap") {
        list.sort((a, b) => Number(a.price) - Number(b.price));
    }

    if (sort?.value === "expensive") {
        list.sort((a, b) => Number(b.price) - Number(a.price));
    }

    const productsInfo = document.querySelector("#productsInfo");

    if (productsInfo) {
        productsInfo.textContent = `Найдено: ${list.length}`;
    }

    grid.innerHTML = list.length
        ? list.map(p => `
            <article class="product-card">
                <a class="product-image" href="javascript:void(0)">
                    <img
                        src="${escapeHtml(p.image_url || "")}"
                        alt="${escapeHtml(p.title)}"
                        loading="lazy"
                        decoding="async"
                        fetchpriority="low"
                        onerror="this.style.opacity='.15'"
                    >
                    <span>${escapeHtml(p.category)}</span>
                </a>

                <div class="product-info">
                    <h3>${escapeHtml(p.title)}</h3>

                    <p>${escapeHtml(p.description || "")}</p>

                    <div class="product-bottom">
                        <strong>${money(p.price)}</strong>

                        <button
                            class="add-btn"
                            data-id="${p.id}"
                            aria-label="Добавить в корзину"
                        >+</button>
                    </div>
                </div>
            </article>
        `).join("")
        : `
            <div class="empty-state">
                Ничего не найдено. Попробуй изменить запрос.
            </div>
        `;

    // Добавление в корзину
    grid.querySelectorAll(".add-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const p = products.find(
                x => String(x.id) === btn.dataset.id
            );

            if (!p) return;

            let cart = getCart();

            let item = cart.find(x => x.id === p.id);

            if (item) {
                item.quantity++;
            } else {
                cart.push({
                    id: p.id,
                    title: p.title,
                    price: p.price,
                    image_url: p.image_url,
                    quantity: 1
                });
            }

            saveCart(cart);

            btn.textContent = "✓";

            setTimeout(() => {
                btn.textContent = "+";
            }, 900);
        });
    });
}

// Обновление категорий
function updateCategories() {
    if (!categories) return;

    const cats = [
        ...new Set(
            products.map(p => p.category).filter(Boolean)
        )
    ];

    categories.innerHTML = `
        <button class="chip selected" data-category="all">
            Все товары
        </button>
    ` + cats.map(c => `
        <button class="chip" data-category="${escapeHtml(c)}">
            ${escapeHtml(c)}
        </button>
    `).join("");

    categories.querySelectorAll("button").forEach(btn => {
        btn.addEventListener("click", () => {
            activeCategory = btn.dataset.category;

            categories.querySelectorAll("button").forEach(item => {
                item.classList.toggle("selected", item === btn);
            });

            render();
        });
    });
}

// Обновление каталога
function updateCatalog() {
    updateCategories();
    render();
}

// Ссылка на админ-панель
async function checkAdmin() {
    try {
        const { data: { session }, error } = await db.auth.getSession();

        if (error || !session?.user) return;

        const a = document.querySelector("#authLink");

        if (a) {
            a.textContent = "Аккаунт";
        }

        const { data: profile, error: profileError } = await db
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();

        if (profileError) {
            console.error("Ошибка проверки роли:", profileError);
            return;
        }

        if (profile?.role === "admin") {
            const nav = document.querySelector(".desktop-nav");

            if (nav && !document.querySelector("#adminLink")) {
                const link = document.createElement("a");

                link.id = "adminLink";
                link.href = "admin.html";
                link.textContent = "Админ-панель";

                nav.appendChild(link);
            }
        }
    } catch (error) {
        console.error("Ошибка проверки аккаунта:", error);
    }
}

// Загрузка каталога
async function init() {
    // 1. Мгновенно показываем сохранённые товары
    const cached = getCachedProducts();

    if (cached) {
        products = cached.products;
        updateCatalog();
    }

    // 2. Проверяем, устарел ли кэш
    const cacheIsFresh = cached &&
        Date.now() - cached.timestamp < PRODUCTS_CACHE_TIME;

    // 3. Если кэш свежий, не отправляем лишний запрос
    if (!cacheIsFresh) {
        const { data, error } = await db
            .from("products")
            .select("*")
            .order("id");

        if (error) {
            console.error("Ошибка загрузки каталога:", error);

            if (!cached) {
                grid.innerHTML = `
                    <div class="empty-state">
                        Не удалось загрузить каталог:
                        ${escapeHtml(error.message)}
                        <br>
                        <small>
                            Проверь подключение к Supabase.
                        </small>
                    </div>
                `;

                document.querySelector("#productsInfo").textContent =
                    "Ошибка подключения";
            }

        } else {
            products = data || [];

            saveCachedProducts(products);

            updateCatalog();
        }
    }

    // 4. Проверяем администратора независимо от каталога
    checkAdmin();
}

// Поиск и сортировка
search?.addEventListener("input", render);
sort?.addEventListener("change", render);

// Запуск
init();