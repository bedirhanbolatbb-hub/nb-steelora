/**
 * Erken dokunuş (22 Ara 2026) — sayfa göründü ama betikleri daha inmedi.
 *
 * ÖLÇÜLEN KUSUR: yavaş bağlantıda düğmeler 1,3. saniyede görünüyor, 4. saniyede
 * çalışıyor. Arada basılan "Sepete ekle", menü ve arama kayboluyordu (6 denemenin
 * 6'sı) ve ekranda hiçbir karşılığı yoktu.
 *
 * Dokunuş beklemeye alınır, düğme soluklaşır; React düğmeyi devralınca bir kez
 * tıklanır. İki düğmeye basıldıysa sonuncusu geçerlidir, ~10 saniyede vazgeçilir.
 * Açılır kutuda (sıralama) son seçim aynı yolla, bir kez iletilir.
 *
 * Devralma, React'in öğeye koyduğu `__reactProps…` alanından anlaşılır; bu onun
 * iç adıdır. React ya da Next sürümü yükselince testi tarayıcıda yeniden koşun
 * (docs/erisilebilirlik/kontrol.md, "yavaş bağlantı").
 * Eski tarayıcıda da çalışsın diye ES5 yazılır.
 */
export const ERKEN_DOKUNUS = `(function(){
var d=null,n=0,s=null,m=0,v='';
function hazir(x){return Object.keys(x).some(function(k){return k.indexOf('__reactProps')===0})}
function bak(){
var x=d;
if(hazir(x)){d=null;x.style.opacity='';x.click()}
else if(!x.isConnected||++n>120){d=null;x.style.opacity=''}
else setTimeout(bak,80)
}
document.addEventListener('click',function(e){
var x=e.target.closest&&e.target.closest('button');
if(!x||hazir(x))return;
e.preventDefault();e.stopImmediatePropagation();
if(d)d.style.opacity='';else setTimeout(bak,80);
d=x;n=0;x.style.opacity='.6'
},true);
document.addEventListener('change',function(e){
var x=e.target;
if(x.tagName!=='SELECT'||hazir(x))return;
v=x.value;
if(s===x)return;
s=x;m=0;
(function b(){
if(hazir(x)){s=null;x.value=v;x.dispatchEvent(new Event('change',{bubbles:true}))}
else if(++m<=120)setTimeout(b,80);
else s=null
})()
},true)
})()`.replace(/\n/g, '')

/** Nonce'lu sayfalarda (ödeme, giriş, hesap) betiğin izni; testi doğru değeri yazar. */
export const ERKEN_DOKUNUS_OZETI = 'sha256-zamoULS054xVGG9vHe5fjMPw9MMdHkk4rBsLL/D5wHc='
