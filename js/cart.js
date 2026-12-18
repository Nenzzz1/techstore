import {
    db,
    money,
    getCart,
    saveCart,
    escapeHtml,
    updateCartCount
} from "./supabase.js";

const root = document.querySelector("#cartContent");

function render() {
    const cart = getCart();
    updateCartCount();

    if (!cart.length) {
        root.innerHTML = `
            <div class="empty-state">
                <h2>Корзина пока пуста</h2>
                <p>Добавь товары из каталога — они появятся здесь.</p>
                <a class="primary-btn" href="index.html#catalog">
                    В каталог →
                </a>
            </div>
        `;
        return;
    }

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    root.innerHTML = `
        <div class="cart-layout">
            <div class="cart-items">
                ${cart.map(item => `
                    <article class="cart-row">
                        <img
                            src="${escapeHtml(item.image_url || "")}"
                            alt="${escapeHtml(item.title)}"
                        >

                        <div class="cart-row-info">
                            <b>${escapeHtml(item.title)}</b>
                            <span>${money(item.price)}</span>

                            <div class="quantity">
                                <button data-action="minus" data-id="${item.id}">−</button>
                                <b>${item.quantity}</b>
                                <button data-action="plus" data-id="${item.id}">+</button>

                                <button
                                    class="remove"
                                    data-action="remove"
                                    data-id="${item.id}"
                                >
                                    Удалить
                                </button>
                            </div>
                        </div>

                        <strong>
                            ${money(item.price * item.quantity)}
                        </strong>
                    </article>
                `).join("")}
            </div>

            <aside class="summary">
                <h2>Итого</h2>

                <div class="summary-line">
                    <span>Товары (${cart.reduce((s, x) => s + x.quantity, 0)})</span>
                    <b>${money(total)}</b>
                </div>

                <div class="summary-line total">
                    <span>К оплате</span>
                    <b>${money(total)}</b>
                </div>

                <button class="primary-btn full" id="checkoutBtn">
                    Оформить заказ
                </button>

                <p class="muted small">
                    Для оформления необходимо войти в аккаунт.
                </p>

                <p id="checkoutMessage" class="form-message"></p>
            </aside>
        </div>
    `;

    root.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => {
            let items = getCart();

            const item = items.find(
                x => String(x.id) === button.dataset.id
            );

            if (!item) return;

            if (button.dataset.action === "remove") {
                items = items.filter(x => x !== item);
            } else {
                item.quantity += button.dataset.action === "plus" ? 1 : -1;

                if (item.quantity < 1) {
                    items = items.filter(x => x !== item);
                }
            }

            saveCart(items);
            render();
        });
    });

    document.querySelector("#checkoutBtn")
        .addEventListener("click", showCheckoutForm);
}

// Форматирование российского номера
function setupPhoneMask() {
    const phoneInput = document.querySelector("#phoneInput");

    if (!phoneInput) return;

    phoneInput.addEventListener("input", () => {
        let digits = phoneInput.value.replace(/\D/g, "");

        // Убираем 7 или 8 в начале, если пользователь их ввёл
        if (digits.startsWith("7") || digits.startsWith("8")) {
            digits = digits.slice(1);
        }

        // Максимум 10 цифр
        digits = digits.slice(0, 10);

        let formatted = "+7";

        if (digits.length > 0) {
            formatted += " (" + digits.slice(0, 3);
        }

        if (digits.length >= 3) {
            formatted += ") " + digits.slice(3, 6);
        }

        if (digits.length >= 6) {
            formatted += " " + digits.slice(6, 8);
        }

        if (digits.length >= 8) {
            formatted += " " + digits.slice(8, 10);
        }

        phoneInput.value = formatted;
    });

    phoneInput.addEventListener("focus", () => {
        if (!phoneInput.value) {
            phoneInput.value = "+7 ";
        }
    });
}

async function showCheckoutForm() {
    // Проверяем сохранённую сессию локально
    const { data: { session }, error } = await db.auth.getSession();

    if (error || !session?.user) {
        alert("Сначала войди в аккаунт.");
        return;
    }

    const user = session.user;

    // Имя берём из сохранённых данных пользователя
    const name = user.user_metadata?.full_name || "";

    const summary = root.querySelector(".summary");

    // Сразу отображаем форму
    summary.innerHTML = `
        <h2>Оформление заказа</h2>

        <form id="checkoutForm" class="checkout-form">
            <label>
                Имя и фамилия
                <input
                    type="text"
                    name="full_name"
                    id="checkoutName"
                    value="${escapeHtml(name)}"
                    placeholder="Иван Иванов"
                    required
                    minlength="2"
                >
            </label>

            <label>
                Номер телефона
                <input
                    type="tel"
                    name="phone"
                    id="phoneInput"
                    value="+7 "
                    placeholder="+7 (900) 000 00 00"
                    maxlength="18"
                    autocomplete="tel"
                    required
                >
            </label>

            <label>
                Адрес доставки
                <textarea
                    name="address"
                    placeholder="Город, улица, дом, квартира"
                    required
                    minlength="5"
                ></textarea>
            </label>

            <button type="submit" class="primary-btn full" id="submitOrder">
                Подтвердить заказ
            </button>

            <button type="button" class="back-btn" id="backToCart">
                ← Вернуться в корзину
            </button>

            <p id="checkoutMessage" class="form-message"></p>
        </form>
    `;

    document.querySelector("#backToCart")
        .addEventListener("click", render);

    setupPhoneMask();

    document.querySelector("#checkoutForm")
        .addEventListener("submit", submitOrder);

    // Загружаем имя из профиля в фоне
    db.from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data, error }) => {
            if (error) {
                console.error("Ошибка загрузки имени:", error);
                return;
            }

            const nameInput = document.querySelector("#checkoutName");

            // Не перезаписываем имя, если пользователь уже начал вводить
            if (nameInput && !nameInput.value.trim()) {
                nameInput.value = data?.full_name || "";
            }
        });
}

async function submitOrder(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = document.querySelector("#submitOrder");
    const message = document.querySelector("#checkoutMessage");

    if (!form.reportValidity()) return;

    // Проверяем номер телефона
    const phone = form.elements.phone.value.trim();
    const phoneDigits = phone.replace(/\D/g, "");

    if (phoneDigits.length !== 11 || !phoneDigits.startsWith("7")) {
        message.textContent = "Введи полный номер: +7 (900) 000 00 00";
        return;
    }

    button.disabled = true;
    button.textContent = "Оформляем заказ...";
    message.textContent = "";

    try {
        const { data: { user }, error: authError } =
            await db.auth.getUser();

        if (authError || !user) {
            throw new Error("Необходимо войти в аккаунт.");
        }

        const cart = getCart();

        if (!cart.length) {
            throw new Error("Корзина пуста.");
        }

        const ids = [...new Set(cart.map(item => item.id))];

        const { data: products, error: productsError } = await db
            .from("products")
            .select("id, title, price")
            .in("id", ids);

        if (productsError) throw productsError;

        if (!products || products.length !== ids.length) {
            throw new Error(
                "Некоторые товары больше недоступны. Обнови корзину."
            );
        }

        const updatedItems = cart.map(item => {
            const product = products.find(
                p => String(p.id) === String(item.id)
            );

            if (!product) {
                throw new Error(`Товар ${item.title} больше недоступен.`);
            }

            const quantity = Number(item.quantity);
            const price = Number(product.price);

            if (
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                !Number.isFinite(price) ||
                price <= 0
            ) {
                throw new Error("Обнаружены некорректные данные товара.");
            }

            return {
                id: product.id,
                title: product.title,
                price,
                quantity
            };
        });

        const total = updatedItems.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        const formData = new FormData(form);

        const fullName = formData.get("full_name").trim();
        const address = formData.get("address").trim();

        if (!fullName || !address) {
            throw new Error("Заполни все поля.");
        }

        const { error: orderError } = await db
            .from("orders")
            .insert({
                user_id: user.id,
                items: updatedItems,
                total_price: total,
                status: "new",
                full_name: fullName,
                phone,
                address
            });

        if (orderError) throw orderError;

        saveCart([]);

        root.innerHTML = `
            <div class="empty-state">
                <h2>Заказ успешно оформлен!</h2>
                <p>Спасибо за покупку в TechStore.</p>
                <a class="primary-btn" href="account.html">
                    Перейти в личный кабинет →
                </a>
            </div>
        `;

    } catch (error) {
        message.textContent = "Ошибка: " + error.message;

        button.disabled = false;
        button.textContent = "Подтвердить заказ";
    }
}

render();