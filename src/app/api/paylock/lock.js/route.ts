import { SITE_URL } from "@/lib/site";

/**
 * The snippet agencies paste into client sites:
 *   <script src="https://techvisiongh.com/api/paylock/lock.js" data-key="pl_..." defer></script>
 * It fails open: if PayLock cannot be reached, the site keeps working.
 */
const SCRIPT = `(function(){
  var me=document.currentScript; if(!me) return;
  var key=me.getAttribute("data-key"); if(!key) return;
  var base=${JSON.stringify(SITE_URL)};
  function money(c,a){try{return new Intl.NumberFormat("en-GH",{style:"currency",currency:c}).format(a)}catch(e){return c+" "+a}}
  function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt)e.textContent=txt;return e}
  function btn(href,label){var a=el("a","display:inline-block;margin-top:12px;padding:10px 18px;border-radius:8px;background:#111;color:#fff;font-weight:600;text-decoration:none",label);a.href=href;a.target="_blank";a.rel="noopener";return a}
  function banner(d){
    var b=el("div","position:sticky;top:0;z-index:2147483646;background:#fff4d6;color:#4a3200;border-bottom:2px solid #c98a00;padding:12px 16px;font:15px/1.5 system-ui,sans-serif;text-align:center");
    b.setAttribute("role","alert");
    var when=d.locksAt?new Date(d.locksAt).toLocaleDateString("en-GB",{day:"numeric",month:"long"}):"soon";
    b.appendChild(el("span","","Payment of "+money(d.currency,d.overdueAmount)+" for this website is overdue. The site will be paused on "+when+" unless it is paid. "));
    var a=el("a","color:#4a3200;font-weight:700;text-decoration:underline","Pay now");a.href=d.payUrl;a.target="_blank";a.rel="noopener";b.appendChild(a);
    document.body.insertBefore(b,document.body.firstChild);
  }
  function lock(d){
    for(var i=0;i<document.body.children.length;i++){document.body.children[i].setAttribute("inert","");document.body.children[i].setAttribute("aria-hidden","true")}
    var o=el("div","position:fixed;inset:0;z-index:2147483647;background:#f6f6f4;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.6 system-ui,sans-serif;color:#111");
    o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-labelledby","pl-h");
    var c=el("div","max-width:460px;text-align:center");
    var h=el("h1","font-size:24px;margin:0 0 8px;outline:none","This website is temporarily paused");h.id="pl-h";h.tabIndex=-1;c.appendChild(h);
    c.appendChild(el("p","margin:0","An instalment for this website has not been paid. It comes back online as soon as the payment is received. Nothing on the site has been deleted."));
    if(d.overdueAmount) c.appendChild(el("p","margin:8px 0 0;font-weight:600","Amount due: "+money(d.currency,d.overdueAmount)));
    c.appendChild(btn(d.payUrl,"Pay now"));
    c.appendChild(el("p","margin:16px 0 0;font-size:13px;color:#555","Managed by "+(d.agency||"the developer")+" with PayLock"));
    o.appendChild(c);document.body.appendChild(o);document.documentElement.style.overflow="hidden";h.focus();
  }
  function run(){
    fetch(base+"/api/paylock/status?key="+encodeURIComponent(key),{credentials:"omit",cache:"no-store"})
      .then(function(r){return r.ok?r.json():null})
      .then(function(d){if(!d)return;if(d.state==="locked")lock(d);else if(d.state==="warn")banner(d)})
      .catch(function(){});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();
})();`;

export function GET() {
  return new Response(SCRIPT, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}
