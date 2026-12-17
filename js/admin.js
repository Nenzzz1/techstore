import {db,money,escapeHtml} from "./supabase.js";
const root=document.querySelector("#adminContent");
const {data:{user}}=await db.auth.getUser();
if(!user){root.innerHTML='<div class="empty-state">Для доступа войди в аккаунт. <a href="account.html">Войти →</a></div>';}
else{
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).single();
 if(profile?.role!=="admin"){root.innerHTML='<div class="empty-state">Доступ запрещён. Эта страница доступна только администратору.</div>';}
 else{await render();}
}
async function render(){const [{data:products},{data:orders}]=await Promise.all([db.from("products").select("*").order("id"),db.from("orders").select("*, profiles(email)").order("created_at",{ascending:false})]);
root.innerHTML=`<div class="admin-columns"><section class="admin-panel"><h2>Добавить товар</h2><form id="productForm" class="stack-form"><input name="title" placeholder="Название" required><textarea name="description" placeholder="Описание"></textarea><input name="price" type="number" min="1" step=".01" placeholder="Цена, ₽" required><input name="category" placeholder="Категория" required><input name="image_url" placeholder="URL изображения"><button class="primary-btn">Добавить товар</button></form><h2 class="subheading">Каталог (${products?.length||0})</h2>${(products||[]).map(p=>`<div class="admin-item"><div><b>${escapeHtml(p.title)}</b><span>${money(p.price)} · ${escapeHtml(p.category)}</span></div><button class="remove" data-delete="${p.id}">Удалить</button></div>`).join("")}</section><section class="admin-panel"><h2>Заказы (${orders?.length||0})</h2>${(orders||[]).map(o=>`<div class="admin-order"><b>Заказ #${o.id}</b><span>${escapeHtml(o.profiles?.email||o.user_id)}</span><strong>${money(o.total_price)}</strong><select data-status="${o.id}">${["new","processing","shipped","delivered","cancelled"].map(s=>`<option value="${s}" ${s===o.status?"selected":""}>${s}</option>`).join("")}</select></div>`).join("")}</section></div>`;
document.querySelector("#productForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target),payload=Object.fromEntries(f);payload.price=Number(payload.price);const {error}=await db.from("products").insert(payload);if(error)alert(error.message);else render();});
root.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Удалить товар?"))return;const {error}=await db.from("products").delete().eq("id",b.dataset.delete);if(error)alert(error.message);else render();}));
root.querySelectorAll("[data-status]").forEach(s=>s.addEventListener("change",async()=>{const {error}=await db.from("orders").update({status:s.value}).eq("id",s.dataset.status);if(error)alert(error.message);}));
}