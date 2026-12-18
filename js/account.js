import { db, money, escapeHtml } from "./supabase.js";

const root = document.querySelector("#accountContent");
const authForm = document.querySelector("#authForm");
const signInBtn = document.querySelector("#signInBtn");
const signUpBtn = document.querySelector("#signUpBtn");
const authMessage = document.querySelector("#authMessage");
const nameWrap = document.querySelector("#nameWrap");

let isRegistering = false;
let isLoading = false;

nameWrap.style.display = "none";

// Переключение входа и регистрации
signUpBtn.addEventListener("click", () => {
    isRegistering = !isRegistering;

    nameWrap.style.display = isRegistering ? "block" : "none";

    signInBtn.textContent = isRegistering
        ? "Зарегистрироваться"
        : "Войти";

    signUpBtn.textContent = isRegistering
        ? "Уже есть аккаунт? Войти"
        : "Создать аккаунт";

    authMessage.textContent = "";
});

// Авторизация и регистрация
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isLoading) return;

    isLoading = true;
    signInBtn.disabled = true;

    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;
    const fullName = document.querySelector("#fullName").value.trim();

    authMessage.textContent = "Подождите...";

    try {
        if (isRegistering) {
            if (!fullName) {
                authMessage.textContent = "Введи своё имя.";
                return;
            }

            const { data, error } = await db.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName
                    }
                }
            });

            if (error) throw error;

            if (data.session && data.user) {
                await loadAccount(data.user);
            } else {
                authMessage.textContent =
                    "Аккаунт создан. Теперь войди в него.";

                isRegistering = false;
                nameWrap.style.display = "none";
                signInBtn.textContent = "Войти";
                signUpBtn.textContent = "Создать аккаунт";
            }

            return;
        }

        const { data, error } = await db.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        await loadAccount(data.user);

    } catch (error) {
        console.error("Ошибка авторизации:", error);
        authMessage.textContent = error.message || "Ошибка входа.";
    } finally {
        isLoading = false;
        signInBtn.disabled = false;
    }
});

// Проверка существующей сессии
async function checkUser() {
    try {
        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        if (data.session?.user) {
            await loadAccount(data.session.user);
        }
    } catch (error) {
        console.error("Ошибка проверки сессии:", error);
    }
}

// Загрузка личного кабинета
async function loadAccount(user) {
    if (!user) return;

    authMessage.textContent = "";

    const fullName = user.user_metadata?.full_name || "Пользователь";

    root.innerHTML = `
        <div class="auth-card">
            <h2>Привет, ${escapeHtml(fullName)}!</h2>

            <p class="muted">${escapeHtml(user.email)}</p>

            <div class="account-info">
                <p><b>Имя:</b> ${escapeHtml(fullName)}</p>
                <p><b>Email:</b> ${escapeHtml(user.email)}</p>
            </div>

            <button type="button" class="secondary-btn full" id="logoutBtn">
                Выйти из аккаунта
            </button>
        </div>

        <section class="orders-section">
            <h2 id="ordersHeading">Загрузка...</h2>

            <div id="ordersList">
                <p class="muted">Загружаем заказы...</p>
            </div>
        </section>
    `;

    document.querySelector("#logoutBtn")
        .addEventListener("click", logout);

    const { data: profile, error } = await db
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Ошибка загрузки профиля:", error);
    }

    const isAdmin = profile?.role === "admin";
    console.log("Профиль пользователя:", profile);
    console.log("Роль пользователя:", profile?.role);
    console.log("Администратор:", isAdmin);
    const name = profile?.full_name || fullName;

    const accountInfo = root.querySelector(".account-info");

    accountInfo.innerHTML = `
        <p><b>Имя:</b> ${escapeHtml(name)}</p>
        <p><b>Email:</b> ${escapeHtml(user.email)}</p>

        ${isAdmin
            ? `<p><b>Роль:</b> Администратор</p>`
            : ""}
    `;

    root.querySelector(".auth-card h2").textContent =
        `Привет, ${name}!`;

    document.querySelector("#ordersHeading").textContent =
        isAdmin ? "Заказы" : "История заказов";

    // Администратор получает все заказы, пользователь - только свои
    await loadOrders(user.id, isAdmin);
}

// История заказов
async function loadOrders(userId, isAdmin = false) {
    const ordersList = document.querySelector("#ordersList");

    if (!ordersList) return;

    try {
        let query = db
            .from("orders")
            .select(`
                id,
                user_id,
                full_name,
                phone,
                address,
                items,
                total_price,
                status,
                cancel_reason,
                created_at
            `);

        if (!isAdmin) {
            query = query.eq("user_id", userId);
        }

        const { data: orders, error } = await query
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!document.querySelector("#ordersList")) return;

        if (!orders || orders.length === 0) {
            ordersList.innerHTML = `
                <div class="empty-state">
                    <h3>Заказов пока нет</h3>
                    <p>Здесь будут отображаться оформленные заказы.</p>
                </div>
            `;
            return;
        }

        const statuses = {
            new: "Новый",
            processing: "В обработке",
            shipped: "Отправлен",
            delivered: "Доставлен",
            cancelled: "Отменён"
        };

        ordersList.innerHTML = orders.map(order => {
            const items = Array.isArray(order.items)
                ? order.items
                : [];

            const isFinished = ["delivered", "cancelled"]
                .includes(order.status);

            return `
                <article class="order-card">

                    <div class="order-header">
                        <div>
                            <span class="muted">
                                Заказ №${escapeHtml(order.id)}
                            </span>

                            <h3>${money(order.total_price)}</h3>
                        </div>

                        <span class="order-status">
                            ${escapeHtml(
                                statuses[order.status] ||
                                order.status ||
                                "Новый"
                            )}
                        </span>
                    </div>

                    ${isAdmin ? `
                        <div class="account-info">
                            <p><b>Покупатель:</b>
                                ${escapeHtml(order.full_name || "Не указан")}
                            </p>

                            <p><b>Телефон:</b>
                                ${escapeHtml(order.phone || "Не указан")}
                            </p>

                            <p><b>Адрес:</b>
                                ${escapeHtml(order.address || "Не указан")}
                            </p>
                        </div>
                    ` : ""}

                    <div class="order-items">
                        ${items.map(item => `
                            <div class="order-item">
                                <span>${escapeHtml(item.title || "Товар")}</span>
                                <span>${Number(item.quantity) || 0} шт.</span>
                            </div>
                        `).join("")}
                    </div>

                    ${order.status === "cancelled" ? `
                        <div class="form-message">
                            <b>Причина отмены:</b>
                            ${escapeHtml(order.cancel_reason || "Не указана")}
                        </div>
                    ` : ""}

                    <p class="muted small">
                        ${order.created_at
                            ? new Date(order.created_at).toLocaleString("ru-RU")
                            : ""}
                    </p>

                    ${!isFinished ? `
                        <div class="order-actions">

                            <button
                                class="secondary-btn cancel-order-btn"
                                data-id="${escapeHtml(order.id)}"
                            >
                                Отменить заказ
                            </button>

                            ${isAdmin ? `
                                <button
                                    class="primary-btn deliver-order-btn"
                                    data-id="${escapeHtml(order.id)}"
                                >
                                    Доставлен
                                </button>
                            ` : ""}

                        </div>
                    ` : ""}

                </article>
            `;
        }).join("");

        // Отмена заказа
        ordersList.querySelectorAll(".cancel-order-btn")
            .forEach(button => {
                button.addEventListener("click", async () => {
                    const reason = prompt(
                        "Укажи причину отмены заказа:"
                    );

                    if (reason === null) return;

                    if (reason.trim().length < 3) {
                        alert("Причина должна содержать минимум 3 символа.");
                        return;
                    }

                    button.disabled = true;
                    button.textContent = "Отменяем...";

                    try {
                        const { error } = await db.rpc("cancel_order", {
                            p_order_id: button.dataset.id,
                            p_reason: reason.trim()
                        });

                        if (error) throw error;

                        alert("Заказ успешно отменён.");

                        await loadOrders(userId, isAdmin);

                    } catch (error) {
                        console.error(error);
                        alert(error.message || "Не удалось отменить заказ.");

                        button.disabled = false;
                        button.textContent = "Отменить заказ";
                    }
                });
            });

        // Подтверждение доставки (только администратор)
        ordersList.querySelectorAll(".deliver-order-btn")
            .forEach(button => {
                button.addEventListener("click", async () => {
                    const confirmed = confirm(
                        "Подтвердить доставку этого заказа?"
                    );

                    if (!confirmed) return;

                    button.disabled = true;
                    button.textContent = "Обновляем...";

                    try {
                        const { error } = await db.rpc(
                            "mark_order_delivered",
                            {
                                p_order_id: button.dataset.id
                            }
                        );

                        if (error) throw error;

                        alert("Заказ отмечен как доставленный.");

                        await loadOrders(userId, isAdmin);

                    } catch (error) {
                        console.error(error);
                        alert(error.message || "Не удалось изменить статус.");

                        button.disabled = false;
                        button.textContent = "Доставлен";
                    }
                });
            });

    } catch (error) {
        console.error("Ошибка загрузки заказов:", error);

        ordersList.innerHTML = `
            <p class="form-message">
                Не удалось загрузить заказы:
                ${escapeHtml(error.message)}
            </p>
        `;
    }
}

// Выход
async function logout() {
    const button = document.querySelector("#logoutBtn");

    if (button) {
        button.disabled = true;
        button.textContent = "Выходим...";
    }

    const { error } = await db.auth.signOut({
        scope: "local"
    });

    if (error) {
        console.error(error);
        alert(error.message);

        if (button) {
            button.disabled = false;
            button.textContent = "Выйти из аккаунта";
        }

        return;
    }

    location.reload();
}

checkUser();