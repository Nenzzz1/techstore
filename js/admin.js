import { db, money, escapeHtml } from "./supabase.js";

const root = document.querySelector("#adminContent");

const statuses = {
    new: "Новый",
    processing: "В обработке",
    shipped: "Отправлен",
    delivered: "Доставлен",
    cancelled: "Отменён"
};

let products = [];
let orders = [];

function getStoragePath(url) {
    if (!url) return null;

    const marker = "/storage/v1/object/public/products/";
    const index = url.indexOf(marker);

    if (index === -1) return null;

    return decodeURIComponent(
        url.substring(index + marker.length)
    );
}

// Проверка администратора
async function init() {
    try {
        const { data: { user }, error } = await db.auth.getUser();

        if (error) throw error;

        if (!user) {
            root.innerHTML = `
                <div class="empty-state">
                    Для доступа войди в аккаунт.
                    <a href="account.html">Войти →</a>
                </div>
            `;
            return;
        }

        const { data: profile, error: profileError } = await db
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .single();

        if (profileError) throw profileError;

        if (profile.role !== "admin") {
            root.innerHTML = `
                <div class="empty-state">
                    Доступ запрещён.
                </div>
            `;
            return;
        }

        await render();

    } catch (error) {
        root.innerHTML = `
            <div class="empty-state">
                Ошибка: ${escapeHtml(error.message)}
            </div>
        `;
    }
}

// Отображение панели
async function render() {
    root.innerHTML = `
        <div class="auth-card">
            Загружаем админ-панель...
        </div>
    `;

    const [productResult, orderResult] = await Promise.all([
        db.from("products")
            .select("*")
            .order("id", { ascending: false }),

        db.from("orders")
            .select("*, profiles(email)")
            .order("created_at", { ascending: false })
    ]);

    if (productResult.error || orderResult.error) {
        root.innerHTML = `
            <div class="empty-state">
                Ошибка загрузки:
                ${escapeHtml(
                    productResult.error?.message ||
                    orderResult.error?.message
                )}
            </div>
        `;
        return;
    }

    products = productResult.data || [];
    orders = orderResult.data || [];

    root.innerHTML = `
        <div class="admin-columns">

            <!-- ТОВАРЫ -->

            <section class="admin-panel">

                <h2>Добавить товар</h2>

                <form id="productForm" class="stack-form">

                    <input
                        name="title"
                        placeholder="Название товара"
                        required
                    >

                    <textarea
                        name="description"
                        placeholder="Описание товара"
                    ></textarea>

                    <input
                        name="price"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Цена, ₽"
                        required
                    >

                    <input
                        name="category"
                        placeholder="Категория"
                        required
                    >

                    <label>Фотография товара</label>

                    <input
                        name="image"
                        type="file"
                        accept="image/*"
                        required
                    >

                    <div id="imagePreview" class="admin-image-preview">
                        <span>Предпросмотр фотографии</span>
                    </div>

                    <button class="primary-btn" type="submit">
                        Добавить товар
                    </button>

                    <p id="uploadMessage"></p>

                </form>

                <h2 class="subheading">
                    Каталог (${products.length})
                </h2>

                <div class="admin-products">

                    ${products.map(p => `
                        <div class="admin-item">

                            <img
                                class="admin-product-image"
                                src="${escapeHtml(p.image_url || "")}"
                                alt=""
                            >

                            <div class="admin-product-info">
                                <b>${escapeHtml(p.title)}</b>

                                <span>
                                    ${money(p.price)} ·
                                    ${escapeHtml(p.category)}
                                </span>
                            </div>

                            <div class="admin-product-actions">

                                <button
                                    class="admin-edit"
                                    data-edit="${p.id}"
                                    type="button"
                                >
                                    Изменить
                                </button>

                                <button
                                    class="remove"
                                    data-delete="${p.id}"
                                    type="button"
                                >
                                    Удалить
                                </button>

                            </div>

                        </div>
                    `).join("")}

                    ${products.length ? "" : "<p>Товаров пока нет.</p>"}

                </div>

            </section>

            <!-- ЗАКАЗЫ -->

            <section class="admin-panel">

                <h2>Заказы (${orders.length})</h2>

                <div class="admin-orders">

                    ${orders.map(o => `
                        <article class="admin-order">

                            <b>Заказ #${o.id}</b>

                            <span>
                                Покупатель:
                                ${escapeHtml(
                                    o.full_name ||
                                    o.profiles?.email ||
                                    "Не указан"
                                )}
                            </span>

                            <span>
                                Email:
                                ${escapeHtml(o.profiles?.email || "Не указан")}
                            </span>

                            <span>
                                Телефон:
                                ${escapeHtml(o.phone || "Не указан")}
                            </span>

                            <span>
                                Адрес:
                                ${escapeHtml(o.address || "Не указан")}
                            </span>

                            <strong>${money(o.total_price)}</strong>

                            <button
                                type="button"
                                class="admin-order-details"
                                data-order="${o.id}"
                            >
                                Состав заказа
                            </button>

                            <label>Статус заказа</label>

                            <select data-status="${o.id}">
                                ${Object.entries(statuses).map(([key, value]) => `
                                    <option
                                        value="${key}"
                                        ${key === o.status ? "selected" : ""}
                                    >
                                        ${value}
                                    </option>
                                `).join("")}
                            </select>

                            <small>
                                ${new Date(o.created_at).toLocaleString("ru-RU")}
                            </small>

                        </article>
                    `).join("")}

                    ${orders.length ? "" : "<p>Заказов пока нет.</p>"}

                </div>

            </section>

        </div>

        <!-- ОКНО РЕДАКТИРОВАНИЯ -->

        <div id="adminModal" class="admin-modal" hidden>

            <div class="admin-modal-content">

                <button
                    class="admin-modal-close"
                    id="closeModal"
                    type="button"
                >
                    ×
                </button>

                <h2>Редактирование товара</h2>

                <form id="editForm" class="stack-form">

                    <input name="title" placeholder="Название" required>

                    <textarea
                        name="description"
                        placeholder="Описание"
                    ></textarea>

                    <input
                        name="price"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Цена"
                        required
                    >

                    <input
                        name="category"
                        placeholder="Категория"
                        required
                    >

                    <label>Новая фотография (необязательно)</label>

                    <input
                        name="image"
                        type="file"
                        accept="image/*"
                    >

                    <div
                        id="editImagePreview"
                        class="admin-image-preview"
                    ></div>

                    <button class="primary-btn" type="submit">
                        Сохранить изменения
                    </button>

                    <p id="editMessage"></p>

                </form>

            </div>

        </div>

        <!-- СОСТАВ ЗАКАЗА -->

        <div id="orderModal" class="admin-modal" hidden>

            <div class="admin-modal-content">

                <button
                    class="admin-modal-close"
                    id="closeOrderModal"
                    type="button"
                >
                    ×
                </button>

                <h2>Состав заказа</h2>

                <div id="orderItems"></div>

            </div>

        </div>
    `;

    setupAddForm();
    setupEditButtons();
    setupDeleteButtons();
    setupStatusButtons();
    setupOrderButtons();
}

// Предпросмотр фотографии
function previewFile(input, preview) {
    input.addEventListener("change", () => {
        const file = input.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Выбери изображение.");
            input.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Максимальный размер фотографии — 5 МБ.");
            input.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            preview.innerHTML = `
                <img src="${reader.result}" alt="Предпросмотр">
            `;
        };

        reader.readAsDataURL(file);
    });
}

// Загрузка фотографии в Supabase
async function uploadImage(file) {
    if (!file || !file.size) {
        throw new Error("Выбери фотографию.");
    }

    if (!file.type.startsWith("image/")) {
        throw new Error("Неверный формат фотографии.");
    }

    if (file.size > 5 * 1024 * 1024) {
        throw new Error("Фотография больше 5 МБ.");
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const fileName = `${crypto.randomUUID()}.${extension}`;

    const { error } = await db.storage
        .from("products")
        .upload(fileName, file);

    if (error) throw error;

    const { data } = db.storage
        .from("products")
        .getPublicUrl(fileName);

    return {
        url: data.publicUrl,
        path: fileName
    };
}

// Добавление товара
function setupAddForm() {
    const form = document.querySelector("#productForm");
    const message = document.querySelector("#uploadMessage");
    const preview = document.querySelector("#imagePreview");
    const imageInput = form.querySelector('[name="image"]');

    previewFile(imageInput, preview);

    form.addEventListener("submit", async e => {
        e.preventDefault();

        const data = new FormData(form);

        const title = data.get("title").trim();
        const description = data.get("description").trim();
        const price = Number(data.get("price"));
        const category = data.get("category").trim();
        const file = imageInput.files[0];

        if (!title || !category || !Number.isFinite(price) || price <= 0) {
            message.textContent = "Проверь заполнение полей.";
            return;
        }

        const button = form.querySelector("button");

        button.disabled = true;
        message.textContent = "Загружаем товар...";

        let uploaded = null;

        try {
            uploaded = await uploadImage(file);

            const { error } = await db.from("products").insert({
                title,
                description,
                price,
                category,
                image_url: uploaded.url
            });

            if (error) throw error;

            alert("Товар успешно добавлен!");

            await render();

        } catch (error) {
            if (uploaded) {
                await db.storage
                    .from("products")
                    .remove([uploaded.path]);
            }

            message.textContent = error.message;
            button.disabled = false;
        }
    });
}

// Редактирование товара
function setupEditButtons() {
    const modal = document.querySelector("#adminModal");
    const form = document.querySelector("#editForm");
    const preview = document.querySelector("#editImagePreview");
    const message = document.querySelector("#editMessage");
    const imageInput = form.querySelector('[name="image"]');

    previewFile(imageInput, preview);

    document.querySelector("#closeModal").addEventListener("click", () => {
        modal.hidden = true;
    });

    modal.addEventListener("click", e => {
        if (e.target === modal) modal.hidden = true;
    });

    root.querySelectorAll("[data-edit]").forEach(button => {
        button.addEventListener("click", () => {
            const product = products.find(
                p => String(p.id) === button.dataset.edit
            );

            if (!product) return;

            form.dataset.id = product.id;

            form.elements.title.value = product.title;
            form.elements.description.value = product.description || "";
            form.elements.price.value = product.price;
            form.elements.category.value = product.category;

            imageInput.value = "";

            preview.innerHTML = product.image_url
                ? `<img src="${escapeHtml(product.image_url)}" alt="">`
                : "";

            message.textContent = "";
            modal.hidden = false;
        });
    });

    form.addEventListener("submit", async e => {
        e.preventDefault();

        const id = form.dataset.id;

        const product = products.find(
            p => String(p.id) === id
        );

        if (!product) return;

        const data = new FormData(form);

        const title = data.get("title").trim();
        const description = data.get("description").trim();
        const price = Number(data.get("price"));
        const category = data.get("category").trim();
        const file = imageInput.files[0];

        if (!title || !category || !Number.isFinite(price) || price <= 0) {
            message.textContent = "Проверь поля.";
            return;
        }

        const button = form.querySelector("button");

        button.disabled = true;
        message.textContent = "Сохраняем изменения...";

        let uploaded = null;

        try {
            let imageUrl = product.image_url;

            if (file && file.size) {
                uploaded = await uploadImage(file);
                imageUrl = uploaded.url;
            }

            const { error } = await db
                .from("products")
                .update({
                    title,
                    description,
                    price,
                    category,
                    image_url: imageUrl
                })
                .eq("id", id);

            if (error) throw error;

            if (uploaded) {
                const oldPath = getStoragePath(product.image_url);

                if (oldPath) {
                    const { error: deleteError } = await db.storage
                        .from("products")
                        .remove([oldPath]);

                    if (deleteError) {
                        console.error(deleteError.message);
                    }
                }
            }

            alert("Изменения сохранены!");

            await render();

        } catch (error) {
            if (uploaded) {
                await db.storage
                    .from("products")
                    .remove([uploaded.path]);
            }

            message.textContent = error.message;
            button.disabled = false;
        }
    });
}

// Удаление товара
function setupDeleteButtons() {
    root.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", async () => {
            const product = products.find(
                p => String(p.id) === button.dataset.delete
            );

            if (!product) return;

            if (!confirm(`Удалить товар «${product.title}»?`)) {
                return;
            }

            button.disabled = true;

            const { error } = await db
                .from("products")
                .delete()
                .eq("id", product.id);

            if (error) {
                alert("Ошибка удаления: " + error.message);
                button.disabled = false;
                return;
            }

            const path = getStoragePath(product.image_url);

            if (path) {
                const { error: storageError } = await db.storage
                    .from("products")
                    .remove([path]);

                if (storageError) {
                    alert(
                        "Товар удалён, но фотографию не удалось удалить: " +
                        storageError.message
                    );
                }
            }

            await render();
        });
    });
}

// Изменение статуса заказа
function setupStatusButtons() {
    root.querySelectorAll("[data-status]").forEach(select => {
        select.addEventListener("change", async () => {
            const order = orders.find(
                o => String(o.id) === select.dataset.status
            );

            const oldStatus = order?.status;

            const { error } = await db
                .from("orders")
                .update({
                    status: select.value
                })
                .eq("id", select.dataset.status);

            if (error) {
                alert("Ошибка: " + error.message);
                select.value = oldStatus;
                return;
            }

            if (order) {
                order.status = select.value;
            }

            alert("Статус заказа обновлён.");
        });
    });
}

// Просмотр состава заказа
function setupOrderButtons() {
    const modal = document.querySelector("#orderModal");
    const content = document.querySelector("#orderItems");

    document.querySelector("#closeOrderModal").addEventListener("click", () => {
        modal.hidden = true;
    });

    modal.addEventListener("click", e => {
        if (e.target === modal) modal.hidden = true;
    });

    root.querySelectorAll("[data-order]").forEach(button => {
        button.addEventListener("click", () => {
            const order = orders.find(
                o => String(o.id) === button.dataset.order
            );

            if (!order) return;

            const items = Array.isArray(order.items)
                ? order.items
                : [];

            content.innerHTML = `
                <h3>Заказ #${order.id}</h3>

                ${items.map(item => `
                    <div class="admin-order-item">

                        <b>${escapeHtml(item.title || "Товар")}</b>

                        <span>
                            ${item.quantity} шт. × ${money(item.price)}
                        </span>

                        <strong>
                            ${money(
                                Number(item.price) *
                                Number(item.quantity)
                            )}
                        </strong>

                    </div>
                `).join("")}

                <h3>Итого: ${money(order.total_price)}</h3>
            `;

            modal.hidden = false;
        });
    });
}

init();