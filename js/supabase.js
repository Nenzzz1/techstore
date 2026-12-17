// Вставь сюда Project URL и Publishable key из Supabase → Project Settings → API Keys.
// Используй только publishable/anon key. Никогда не вставляй service_role или secret key.
const SUPABASE_URL = "ВСТАВЬТЕ_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "ВСТАВЬТЕ_SUPABASE_PUBLISHABLE_KEY";
if (!window.supabase) throw new Error("Supabase SDK не загрузился");
export const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const money = value => new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",maximumFractionDigits:0}).format(Number(value)||0);
export const getCart = () => JSON.parse(localStorage.getItem("techstore_cart") || "[]");
export const saveCart = cart => { localStorage.setItem("techstore_cart", JSON.stringify(cart)); updateCartCount(); };
export function updateCartCount(){const el=document.getElementById("cartCount");if(el)el.textContent=getCart().reduce((s,x)=>s+x.quantity,0);}
export const escapeHtml = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));