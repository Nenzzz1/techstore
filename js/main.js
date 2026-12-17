import {db,money,getCart,saveCart,updateCartCount,escapeHtml} from "./supabase.js";
const grid=document.querySelector("#productGrid"), search=document.querySelector("#searchInput"), categories=document.querySelector("#categoryList"), sort=document.querySelector("#sortSelect");
let products=[],activeCategory="all";
updateCartCount();
document.querySelector("#menuBtn")?.addEventListener("click",()=>document.querySelector("#mobileNav").classList.toggle("open"));
function render(){
 let list=products.filter(p=>(activeCategory==="all"||p.category===activeCategory)&&(`${p.title} ${p.description||""} ${p.category}`).toLowerCase().includes((search?.value||"").toLowerCase()));
 if(sort.value==="cheap")list.sort((a,b)=>a.price-b.price); if(sort.value==="expensive")list.sort((a,b)=>b.price-a.price);
 document.querySelector("#productsInfo").textContent=`Найдено: ${list.length}`;
 grid.innerHTML=list.length?list.map(p=>`<article class="product-card"><a class="product-image" href="javascript:void(0)"><img src="${escapeHtml(p.image_url||"")}" alt="${escapeHtml(p.title)}" loading="lazy" onerror="this.style.opacity='.15'"><span>${escapeHtml(p.category)}</span></a><div class="product-info"><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description||"")}</p><div class="product-bottom"><strong>${money(p.price)}</strong><button class="add-btn" data-id="${p.id}" aria-label="Добавить в корзину">+</button></div></div></article>`).join(""):`<div class="empty-state">Ничего не найдено. Попробуй изменить запрос.</div>`;
 grid.querySelectorAll(".add-btn").forEach(btn=>btn.addEventListener("click",()=>{const p=products.find(x=>String(x.id)===btn.dataset.id);let cart=getCart(),item=cart.find(x=>x.id===p.id);if(item)item.quantity++;else cart.push({id:p.id,title:p.title,price:p.price,image_url:p.image_url,quantity:1});saveCart(cart);btn.textContent="✓";setTimeout(()=>btn.textContent="+",900);}));
}
async function init(){
 const {data,error}=await db.from("products").select("*").order("id");
 if(error){grid.innerHTML=`<div class="empty-state">Не удалось загрузить каталог: ${escapeHtml(error.message)}<br><small>Проверь URL и Publishable Key в js/supabase.js.</small></div>`;document.querySelector("#productsInfo").textContent="Ошибка подключения";return;}
 products=data||[];const cats=[...new Set(products.map(p=>p.category).filter(Boolean))];
 categories.innerHTML=`<button class="chip selected" data-category="all">Все товары</button>`+cats.map(c=>`<button class="chip" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
 categories.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.category;categories.querySelectorAll("button").forEach(x=>x.classList.toggle("selected",x===b));render();}));
 render();
 const {data:{user}}=await db.auth.getUser();if(user){const a=document.querySelector("#authLink");if(a)a.textContent="Аккаунт";}
}
search?.addEventListener("input",render);sort?.addEventListener("change",render);init();