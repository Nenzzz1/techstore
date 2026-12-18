const SUPABASE_URL = "https://ljpmhjtwapshowpgkaiy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_b1P937818lmWE6647QAHrQ_PuzQn0oX";
if (!window.supabase) throw new Error("Supabase SDK не загрузился");
export const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);
export const money = value => new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",maximumFractionDigits:0}).format(Number(value)||0);
export const getCart = () => JSON.parse(localStorage.getItem("techstore_cart") || "[]");
export const saveCart = cart => { localStorage.setItem("techstore_cart", JSON.stringify(cart)); updateCartCount(); };
export function updateCartCount(){const el=document.getElementById("cartCount");if(el)el.textContent=getCart().reduce((s,x)=>s+x.quantity,0);}
export const escapeHtml = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));