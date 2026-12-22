/**
 * Açılış bekçisi (22 Ara 2026) — sayfanın İLK açılışında bir betik ya da biçem
 * dosyası inmezse devreye girer.
 *
 * ÖLÇÜLEN KUSUR: açılış betiklerinden herhangi biri inmeyince (ürün sayfasında
 * 15 dosyanın 15'i tek tek denendi) sayfa eksiksiz görünüyor ama hiçbir düğme
 * çalışmıyor. Hata ekranı da Sentry de göremiyor: kodun kendisi hiç başlamıyor.
 * Bu yüzden bekçi HTML'in içindedir ve başka hiçbir dosyaya ihtiyaç duymaz.
 *
 * `nbYenile()` aynı adresi bu sekmede yalnız BİR kez kendiliğinden yeniler (inmiş
 * dosyalar önbellekten gelir, eksik olan yeniden istenir); işaret saklanamıyorsa
 * ya da bağlantı yoksa hiç yenilemez, yoksa sayfa döngüye girer ya da tarayıcının
 * boş sayfasına düşerdi. Yenileyemezse altta "Sayfa tam yüklenemedi" satırı çıkar.
 * Site içi geçişte kopan parçada aynı işlevi hata ekranı çağırır (HataEkrani).
 *
 * React biçem dosyalarını <head>'de öne taşır, tarayıcı da satır içi betiği onlar
 * bitene kadar bekletir: bekçi başladığında biçem çoktan kopmuş olabilir. Bu
 * yüzden sonda biçemlere kendisi bakar (kopan biçemin kuralı yoktur).
 * Eski tarayıcıda da çalışsın diye ES5 yazılır.
 */
export const ACILIS_BEKCISI = `(function(){
var bitti=0;
window.nbYenile=function(){var k='nb_yenileme',y=location.pathname;try{if(navigator.onLine&&sessionStorage.getItem(k)!==y){sessionStorage.setItem(k,y);location.reload();return true}}catch(_){}return false};
function koptu(){
if(bitti)return;
bitti=1;
if(!nbYenile())addEventListener('load',function(){document.body.insertAdjacentHTML('beforeend','<p role="alert" style="position:fixed;left:0;right:0;bottom:0;z-index:99;margin:0;padding:18px 16px;background:#1C1A17;color:#fff;text-align:center;font:16px/1.4 system-ui,sans-serif">Sayfa tam yüklenemedi. <a href="" style="color:#fff;text-decoration:underline">Yenileyin</a></p>')})
}
addEventListener('error',function(e){
var t=e.target,u=t&&(t.src||t.href);
if(document.readyState!=='complete'&&/\\/_next\\/static\\//.test(u)&&(t.rel==='stylesheet'||t.hasAttribute('async')))koptu()
},true);
for(var b=document.querySelectorAll('link[rel=stylesheet][href*="/_next/static/"]'),i=0;i<b.length;i++)try{b[i].sheet.cssRules.length||koptu()}catch(_){koptu()}
})()`.replace(/\n/g, '')

/**
 * Nonce'lu sayfalarda (ödeme, hesap, panel) satır içi betik yalnız bu özetle
 * çalışır (lib/security/basliklar). Bekçinin tek harfi değişse özet de değişir;
 * doğru değeri testi yazar: __testler__/acilisBekcisi.test.mts.
 */
export const ACILIS_BEKCISI_OZETI = 'sha256-I+LLCnGu/em4fvG/2TYBewocTuLRUQ72TVV0I/Xzz3w='

declare global {
  interface Window {
    /** Sayfayı kendiliğinden yeniler; yenilemediyse false döner (yukarıdaki kural). */
    nbYenile?: () => boolean
  }
}
