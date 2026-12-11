import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpDown, Baby, Bell, Briefcase, Building2, Car, Check, ChevronDown, ChevronRight, Clock, Download, Dumbbell, Flag, Gamepad2, Heart, HelpCircle, Home, Laptop, LogOut, MapPin, Maximize2, Menu, MessageCircle, Minimize2, Minus, Package, PawPrint, Plus, Refrigerator, Search, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, SlidersHorizontal, Smartphone, Sofa, Sparkles, Sprout, Star, Store, Tag, TicketPercent, Trash2, Tv, UserCheck, UserRound, Wrench, X } from 'lucide-react';
import { storefrontCategories } from './storefrontCatalog';
import { type LiveProduct } from './storefrontMedia';
import { StorefrontImage } from './StorefrontImage';
import { StorefrontHeroCarousel } from './StorefrontHeroCarousel';
import { MobileFullscreenPwaBanner, OfflineIndicator, PWAInstallButton, useIsStandaloneApp } from './PwaInstall';
import './storefront-redesign.css';
import { FloatingAssistant } from './FloatingAssistant';
import { applyStorefrontSeo } from './storefrontSeo';
import { cleanProductTitle } from './catalogPolish';

import { StorefrontProductDetail } from './StorefrontProductDetail';
const StorefrontQuickView = lazy(()=>import('./StorefrontQuickView').then(m=>({default:m.StorefrontQuickView})));
const StorefrontFlow = lazy(()=>import('./StorefrontFlow').then(m=>({default:m.StorefrontFlow})));
const BuyerAuthPage = lazy(()=>import('./BuyerAuthPage').then(m=>({default:m.BuyerAuthPage})));
const SellerDashboard = lazy(()=>import('./SellerDashboard').then(m=>({default:m.SellerDashboard})));
const AuthPage = lazy(()=>import('./AuthPage').then(m=>({default:m.AuthPage})));
const WhatsAppCampaignStudio = lazy(()=>import('./WhatsAppCampaignStudio').then(m=>({default:m.WhatsAppCampaignStudio})));
function Deferred({children}:{children:any}) {
 return <Suspense fallback={<div className="dasnet-route-loading" role="status">Loading…</div>}>{children}</Suspense>;
}



async function readApiResponse(response: Response) {
 const raw=await response.text(); let data:any={};
 try{data=raw?JSON.parse(raw):{}}catch{data={error:response.ok?'The server returned an unreadable response.':`Server error (HTTP ${response.status}). Please retry and share the time if it continues.`}}
 if(!response.ok&&!data.error)data.error=`Request failed (HTTP ${response.status}).`; return data;
}
async function uploadToObjectStorage(url:string,file:File,label='File'){
 let response:Response;
 try{response=await fetch(url,{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file})}
 catch(e:any){throw Error(label+' could not reach object storage. Check the storage endpoint and browser network access, then retry. '+(e?.message||''))}
  if(!response.ok){
    const body=await response.text().catch(()=>'');
    const code=new RegExp('<Code>([^<]+)</Code>','i').exec(body)?.[1];
    const message=new RegExp('<Message>([^<]+)</Message>','i').exec(body)?.[1];
    throw Error(label+' rejected by storage (HTTP '+response.status+')'+(code?' · '+code:'')+(message?' · '+message:''));
  }
 return response;
}

function categorySlug(value:string){return value.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
function storeCategoryIcon(name:string){
 const key=name.toLowerCase();
 if(key.includes('phone'))return <Smartphone size={16}/>;
 if(key.includes('computer')||key.includes('laptop'))return <Laptop size={16}/>;
 if(key.includes('tv')||key.includes('audio'))return <Tv size={16}/>;
 if(key.includes('gaming'))return <Gamepad2 size={16}/>;
 if(key.includes('appliance'))return <Refrigerator size={16}/>;
 if(key.includes('furniture'))return <Sofa size={16}/>;
 if(key.includes('fashion'))return <Shirt size={16}/>;
 if(key.includes('beauty')||key.includes('health'))return <Sparkles size={16}/>;
 if(key.includes('babies')||key.includes('kids'))return <Baby size={16}/>;
 if(key.includes('sport')||key.includes('music'))return <Dumbbell size={16}/>;
 if(key.includes('vehicle'))return <Car size={16}/>;
 if(key.includes('property'))return <Building2 size={16}/>;
 if(key.includes('agriculture')||key.includes('food'))return <Sprout size={16}/>;
 if(key.includes('animal')||key.includes('pet'))return <PawPrint size={16}/>;
 if(key.includes('tool')||key.includes('business'))return <Wrench size={16}/>;
 return <Briefcase size={16}/>;
}
function categoryApiFilter(value:string){const selected=value.trim();const group=storefrontCategories.find(c=>c.name.toLocaleLowerCase()===selected.toLocaleLowerCase()||c.subcategories.some(child=>child.toLocaleLowerCase()===selected.toLocaleLowerCase()));if(!group)return selected;if(group.name.toLocaleLowerCase()===selected.toLocaleLowerCase()||selected.toLocaleLowerCase().startsWith('all '))return [group.name,...group.subcategories.filter(child=>!child.startsWith('All '))].join('|');return selected;}
function categoryRoute(value:string){const parent=storefrontCategories.find(c=>c.name===value||c.subcategories.includes(value));if(!parent)return '';if(value===parent.name)return categorySlug(parent.name);if(value.startsWith('All '))return categorySlug(parent.name)+'/'+(parent.name==='Gaming'?'all-games':'all-'+categorySlug(parent.name));return categorySlug(parent.name)+'/'+categorySlug(value);}
function isHostScopedDomain(){return true;}
function getCartScopeKey(slug:string){return slug.trim()||('host:'+window.location.hostname.toLowerCase());}
function sanitizeCartMap(saved:any):Record<string,number>{if(!saved||typeof saved!=='object'||Array.isArray(saved))return {};return Object.fromEntries(Object.entries(saved).filter(([id,q])=>typeof id==='string'&&id.trim().length>0&&Number.isInteger(q)&&Number(q)>0).map(([id,q])=>[id,Math.min(99,Number(q))]));}
function readBuyerSessionHint(scopeKey:string){try{const raw=sessionStorage.getItem('dasnet-buyer-session-'+scopeKey);if(!raw)return null;const parsed=JSON.parse(raw);return parsed&&typeof parsed==='object'&&parsed.phone?parsed:null;}catch{return null;}}
function readCachedStorefront(slug:string){if(!slug)return null;try{const raw=localStorage.getItem('dasnet-storefront-cache-'+slug);if(!raw)return null;const value=JSON.parse(raw);if(!value||!Array.isArray(value.products)||!value.shop||typeof value.shop!=='object'||typeof value.shop.name!=='string')return null;/* A legacy partial cache without totalProducts must never make a large catalogue look complete. */if(value.products.length<35&&value.totalProducts===undefined)return null;const safeProducts=value.products.filter((p:any)=>p&&typeof p==='object'&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.price==='number'&&Number.isFinite(p.price)).slice(0,60) as LiveProduct[];return {shop:value.shop,products:safeProducts,totalProducts:Number(value.totalProducts??safeProducts.length)}}catch{return null}}
function MerchantStore({ slug: initialSlug, initialBuyerPage = 'store' }: { slug: string; initialBuyerPage?: string }) {
 const [slug,setSlug]=useState(initialSlug);
 const slugRef=useRef<string>(initialSlug);
 slugRef.current=slug;
 const initialCartScope=getCartScopeKey(initialSlug);
 const cartScopeRef=useRef<string>(initialCartScope);
 const cachedStorefront=useMemo(()=>readCachedStorefront(slug||('host:'+window.location.hostname.toLowerCase())),[slug]);
 const hasCachedStorefrontRef=useRef<boolean>(Boolean(cachedStorefront));
 hasCachedStorefrontRef.current=Boolean(cachedStorefront);
 const buyerTheme='light' as const;
 const [reconnectTick,setReconnectTick]=useState(0);
 useEffect(()=>{const bump=()=>setReconnectTick(t=>t+1);window.addEventListener('online',bump);return()=>window.removeEventListener('online',bump)},[]);
 useEffect(()=>{
  try{
   for(let i=localStorage.length-1;i>=0;i--){
    const key=localStorage.key(i);
    if(key&&(key.startsWith('dasnet-cart-')||key.startsWith('dasnet-cart-items-')||key.startsWith('dasnet-delivery-pref-')))localStorage.removeItem(key);
   }
  }catch{}
 },[]);
 const previousPaymentStatus=useRef<string|null>(null);const [chatToken,setChatToken]=useState(''),[chatOrderId,setChatOrderId]=useState(''),[chatOrderNumber,setChatOrderNumber]=useState(''),[chatOrder,setChatOrder]=useState<any>(null),[chatMessages,setChatMessages]=useState<any[]>([]),[chatAttachments,setChatAttachments]=useState<any[]>([]),[chatDraft,setChatDraft]=useState(''),[chatSending,setChatSending]=useState(false),[paymentCelebration,setPaymentCelebration]=useState(false),[chatError,setChatError]=useState('');
 const [filter,setFilter]=useState('All products'),[search,setSearch]=useState(''),[sortOrder,setSortOrder]=useState('recommended'),[priceBand,setPriceBand]=useState<'all'|'under-1000'|'1000-5000'|'5000-15000'|'15000-plus'>('all'),[inStockOnly,setInStockOnly]=useState(false),[collectionSheet,setCollectionSheet]=useState<null|'sort'|'filter'>(null),[products,setProducts]=useState<LiveProduct[]>(()=>cachedStorefront?.products||[]);
 const [catalogueOffset,setCatalogueOffset]=useState(cachedStorefront?.products.length||0),[catalogueTotal,setCatalogueTotal]=useState(cachedStorefront?.totalProducts||0),[catalogueHasMore,setCatalogueHasMore]=useState(true),[loadingMore,setLoadingMore]=useState(false);const [catalogueSentinelNode,setCatalogueSentinelNode]=useState<HTMLDivElement|null>(null);const [shop,setShop]=useState<{name:string;description:string;logoUrl?:string;whatsappNumber?:string;contactPhone?:string;contactEmail?:string;termsAndConditions?:string;privacyPolicy?:string;returnPolicy?:string;deliveryPolicy?:string;deliveryHomeFee?:number;deliveryPickupFee?:number;cashOnDeliveryEnabled?:boolean;cashOnPickupEnabled?:boolean;faqs?:Array<{question:string;answer:string}>;theme?:string}|null>(()=>cachedStorefront?.shop||null),[loading,setLoading]=useState(!cachedStorefront),[error,setError]=useState(''),[notFound,setNotFound]=useState(false),[cart,setCart]=useState<Record<string,number>>({}),[cartHydrating,setCartHydrating]=useState(false),[selectedProduct,setSelectedProduct]=useState<LiveProduct|null>(null),[quickViewProduct,setQuickViewProduct]=useState<LiveProduct|null>(null),[mobileSidebarOpen,setMobileSidebarOpen]=useState(false),[desktopSidebarOpen,setDesktopSidebarOpen]=useState(false),[buyerMobileNavOpen,setBuyerMobileNavOpen]=useState(false);
 useEffect(()=>{if(slug||shop)window.dispatchEvent(new CustomEvent('dasmarket:shop-resolved',{detail:{slug,whatsapp:shop?.whatsappNumber||'',phone:shop?.contactPhone||'',email:shop?.contactEmail||''}}));},[slug,shop]);
 const cartRef=useRef<Record<string,number>>({});
 const productsRef=useRef<LiveProduct[]>([]);
 useEffect(()=>{productsRef.current=products;},[products]);
 const guestPendingCartRef=useRef<Record<string,number>>({});
 const cartHydratedForUserRef=useRef<string>('');
 const cartSyncQueueRef=useRef<Promise<void>>(Promise.resolve());
 const cartSyncPendingCountRef=useRef<number>(0);
 const hydratedProductIdsRef=useRef<Set<string>>(new Set());

 useEffect(()=>{if(!notFound)return;const previousTitle=document.title;const robots=document.head.querySelector('meta[name="robots"]') as HTMLMetaElement|null;const previousRobots=robots?.content||'';const meta=robots||document.createElement('meta');meta.name='robots';meta.content='noindex,nofollow';if(!robots)document.head.appendChild(meta);const canonical=document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement|null;const previousCanonical=canonical?.href||'';canonical?.remove();document.title='Shop not found | KINGSLEY COLLECTION';return()=>{document.title=previousTitle;if(previousRobots){meta.content=previousRobots}else{meta.remove()}if(previousCanonical){const restored=document.createElement('link');restored.rel='canonical';restored.href=previousCanonical;document.head.appendChild(restored)}}},[notFound]);
  const [cartDrawerOpen,setCartDrawerOpen]=useState(false),[cartToast,setCartToast]=useState<{key:number;title:string;qty:number}|null>(null);
  const cartToastTimerRef=useRef<number>(0);
  const [searchDropdownOpen,setSearchDropdownOpen]=useState(false);
  const [recentSearches,setRecentSearches]=useState<string[]>(()=>{try{const raw=JSON.parse(localStorage.getItem('dasnet-recent-searches-'+initialCartScope)||'[]');return Array.isArray(raw)?raw.filter((v:any)=>typeof v==='string'&&v.trim()).slice(0,5):[];}catch{return[];}});
  const searchWrapRef=useRef<HTMLDivElement|null>(null);
  const searchInputRef=useRef<HTMLInputElement|null>(null);
  useEffect(()=>()=>{if(cartToastTimerRef.current)window.clearTimeout(cartToastTimerRef.current);},[]);
  useEffect(()=>{
    if(!mobileSidebarOpen&&!desktopSidebarOpen&&!buyerMobileNavOpen&&!cartDrawerOpen&&!searchDropdownOpen)return;
    const closeOnEscape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        setMobileSidebarOpen(false);
        setDesktopSidebarOpen(false);
        setBuyerMobileNavOpen(false);
        setCartDrawerOpen(false);
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('keydown',closeOnEscape);
    return()=>document.removeEventListener('keydown',closeOnEscape);
  },[mobileSidebarOpen,desktopSidebarOpen,buyerMobileNavOpen,cartDrawerOpen,searchDropdownOpen]);
  useEffect(()=>{
    if(!searchDropdownOpen)return;
    const onPointerDown=(event:MouseEvent|TouchEvent)=>{
      if(searchWrapRef.current&&!searchWrapRef.current.contains(event.target as Node)){
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown',onPointerDown);
    document.addEventListener('touchstart',onPointerDown,{passive:true});
    return()=>{
      document.removeEventListener('mousedown',onPointerDown);
      document.removeEventListener('touchstart',onPointerDown);
    };
  },[searchDropdownOpen]);
  const isStandaloneApp=useIsStandaloneApp();
  const [isFullscreen,setIsFullscreen]=useState(true);
  const effectiveFullscreen=isStandaloneApp||isFullscreen;
  useEffect(()=>{
    const syncFullscreen=()=>{
      if(isStandaloneApp){
        setIsFullscreen(true);
        return;
      }
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange',syncFullscreen);
    return()=>document.removeEventListener('fullscreenchange',syncFullscreen);
  },[isStandaloneApp]);
  const toggleFullscreen=async()=>{
    if(isStandaloneApp)return;
    const next=!isFullscreen;
    setIsFullscreen(next);
    try{
      if(next){
        if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
      }else if(document.fullscreenElement&&document.exitFullscreen){
        await document.exitFullscreen();
      }
    }catch{}
  };
 const initialRouteParts=(initialBuyerPage||'store').split('/').filter(Boolean);const initialIsProductRoute=initialRouteParts.length>=3;const [buyerPage,setBuyerPage]=useState(initialIsProductRoute?'product-detail':initialBuyerPage||'store'),[expandedCategory,setExpandedCategory]=useState('');
 const emailOrderNumber=useRef(new URLSearchParams(window.location.search).get('order')||'');
  const [wishlistIds,setWishlistIds]=useState<string[]>(()=>{try{const saved=JSON.parse(localStorage.getItem('dasnet-wishlist-'+initialCartScope)||'[]');return Array.isArray(saved)?saved.filter((id:any)=>typeof id==='string'):[]}catch{return[]}});
  useEffect(()=>{if(cartScopeRef.current!==getCartScopeKey(slug))return;try{localStorage.setItem('dasnet-wishlist-'+cartScopeRef.current,JSON.stringify(wishlistIds))}catch{}},[wishlistIds,slug]);
  function toggleWishlist(id:string){
  setWishlistIds(current=>{
    const enabled=!current.includes(id);
    if(buyerCustomer?.phone&&slug)fetch('/api/buyer?action=buyer-wishlist',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,productId:id,enabled})}).then(async response=>{if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.error||'Wishlist could not be synced.');}}).catch(error=>console.warn('Buyer wishlist sync failed:',error));
    return enabled?[...current,id]:current.filter(value=>value!==id);
  });
}
 const [buyerCustomer,setBuyerCustomer]=useState<any>(()=>readBuyerSessionHint(initialCartScope)),[buyerAuthChecked,setBuyerAuthChecked]=useState(false),[buyerReturnPage,setBuyerReturnPage]=useState<string>(()=>{try{return sessionStorage.getItem('dasnet-buyer-return-'+initialCartScope)||'account';}catch{return 'account';}});
 const buyerCustomerRef=useRef<any>(buyerCustomer);
 buyerCustomerRef.current=buyerCustomer;
 const buyerAuthCheckedRef=useRef<boolean>(buyerAuthChecked);
 buyerAuthCheckedRef.current=buyerAuthChecked;
 const updateBuyerReturnPage=(next:string)=>{setBuyerReturnPage(next);try{sessionStorage.setItem('dasnet-buyer-return-'+getCartScopeKey(slug),next);}catch{}};
 async function hydrateServerCart(targetSlug:string,guestItemsToMerge?:Record<string,number>,forUserPhone?:string){
  if(!targetSlug)return;
  const cleanMerge=sanitizeCartMap(guestItemsToMerge);
  const hasMerge=Object.keys(cleanMerge).length>0;
  setCartHydrating(true);
  try{
   const response=await fetch(
    '/api/buyer?action=buyer-cart'+(hasMerge?'':'&slug='+encodeURIComponent(targetSlug)),
    hasMerge
     ?{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:targetSlug,mode:'merge',cart:cleanMerge})}
     :{credentials:'same-origin',cache:'no-store'}
   );
   if(response.status===401||response.status===403)return;
   const data=await readApiResponse(response);
   if(!response.ok)throw Error(data.error||'Could not load saved cart.');
   const serverCart=sanitizeCartMap(data.cart);
   if(hasMerge||cartSyncPendingCountRef.current===0){
    cartRef.current=serverCart;
    setCart(serverCart);
    (window as any).__dasmarketLiveCart = {cart:serverCart,items:Object.entries(serverCart).map(([id,quantity])=>{const product=productsRef.current.find((p:LiveProduct)=>String(p.id)===id);return {id,name:product?.name||'Item',quantity,unitPrice:Number(product?.price)||0,currency:product?.currency||'KES'};})};
   }
   const serverProducts:LiveProduct[]=Array.isArray(data.items)
    ?data.items.map((entry:any)=>entry?.product).filter((p:any):p is LiveProduct=>Boolean(p&&p.id))
    :[];
   if(serverProducts.length){
    setProducts((current:LiveProduct[])=>{
     const byId=new Map(current.map((p:LiveProduct)=>[p.id,p]));
     for(const sp of serverProducts)byId.set(sp.id,sp);
     return Array.from(byId.values());
    });
   }
   const userKey=forUserPhone||buyerCustomerRef.current?.phone;
   if(userKey)cartHydratedForUserRef.current=`${targetSlug}:${userKey}`;
  }catch(err){
   console.warn('Database cart sync unavailable:',err);
  }finally{
   setCartHydrating(false);
  }
 }
 function updateCart(nextOrUpdater:Record<string,number>|((prev:Record<string,number>)=>Record<string,number>)){
  const resolvedNext=sanitizeCartMap(typeof nextOrUpdater==='function'?nextOrUpdater(cartRef.current):nextOrUpdater);
  cartRef.current=resolvedNext;
  setCart(resolvedNext);
  (window as any).__dasmarketLiveCart = {cart:resolvedNext,items:Object.entries(resolvedNext).map(([id,quantity])=>{const product=productsRef.current.find((p:LiveProduct)=>String(p.id)===id);return {id,name:product?.name||'Item',quantity,unitPrice:Number(product?.price)||0,currency:product?.currency||'KES'};})};
   window.dispatchEvent(new CustomEvent('dasmarket:cart-updated',{detail:{cart:resolvedNext}}));
  const activeCustomer=buyerCustomerRef.current;
  const activeSlug=slugRef.current;
  if(activeCustomer?.phone&&activeSlug){
   guestPendingCartRef.current={};
   cartSyncPendingCountRef.current+=1;
   const snapshot={...resolvedNext};
   cartSyncQueueRef.current=cartSyncQueueRef.current
    .catch(()=>{})
    .then(async()=>{
     try{
      const isEmpty=Object.keys(snapshot).length===0;
      const response=await fetch('/api/buyer?action=buyer-cart',{
       method:'POST',
       credentials:'same-origin',
       headers:{'Content-Type':'application/json'},
       body:JSON.stringify(isEmpty?{slug:activeSlug,mode:'clear'}:{slug:activeSlug,mode:'sync',cart:snapshot}),
      });
      if(!response.ok){
       const d=await response.json().catch(()=>({}));
       throw Error(d.error||'Could not save cart.');
      }
     }catch(err){
      console.warn('Cart database sync failed:',err);
     }finally{
      cartSyncPendingCountRef.current=Math.max(0,cartSyncPendingCountRef.current-1);
     }
    });
  }else{
   guestPendingCartRef.current={...resolvedNext};
  }
 }
 function signOutBuyer(){
  const activeSlug=slugRef.current;
  fetch('/api/buyer-auth?action=logout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:activeSlug}),credentials:'same-origin'})
   .finally(()=>{
    const scope=getCartScopeKey(activeSlug);
    try{
     sessionStorage.removeItem('dasnet-buyer-session-'+scope);
     sessionStorage.removeItem('dasnet-buyer-return-'+scope);
    }catch{}
    cartHydratedForUserRef.current='';
    guestPendingCartRef.current={};
    cartRef.current={};
    setCart({});
     (window as any).__dasmarketLiveCart = {cart:{},items:[]};
    buyerCustomerRef.current=null;
    setBuyerCustomer(null);
    navigateBuyerPage('store');
   });
 }
  useEffect(()=>{
    let live=true;
    if(!buyerCustomer?.phone||!buyerAuthChecked||!slug)return;
    fetch('/api/buyer?action=buyer-account-data&slug='+encodeURIComponent(slug),{credentials:'same-origin',cache:'no-store'})
      .then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Could not load buyer account data.');return data;})
      .then(data=>{if(live&&Array.isArray(data.wishlist))setWishlistIds(data.wishlist.map((item:any)=>String(item.id)));})
      .catch(error=>console.warn('Buyer account sync unavailable:',error));
    return()=>{live=false;};
  },[slug,buyerCustomer?.phone,buyerAuthChecked]);
  useEffect(()=>{
   if(!buyerAuthChecked||!slug)return;
   if(!buyerCustomer?.phone){
    cartHydratedForUserRef.current='';
    return;
   }
   const key=`${slug}:${buyerCustomer.phone}`;
   if(cartHydratedForUserRef.current!==key){
    const pending=sanitizeCartMap(guestPendingCartRef.current);
    guestPendingCartRef.current={};
    void hydrateServerCart(slug,Object.keys(pending).length?pending:undefined,buyerCustomer.phone);
   }
  },[slug,buyerAuthChecked,buyerCustomer?.phone]);
  useEffect(()=>{
   if(!slug)return;
   const refreshFromServer=()=>{
    if(document.visibilityState==='hidden')return;
    if(!buyerAuthCheckedRef.current||!buyerCustomerRef.current?.phone)return;
    if(cartSyncPendingCountRef.current>0)return;
    void hydrateServerCart(slugRef.current);
   };
   window.addEventListener('focus',refreshFromServer);
   document.addEventListener('visibilitychange',refreshFromServer);
   return()=>{
    window.removeEventListener('focus',refreshFromServer);
    document.removeEventListener('visibilitychange',refreshFromServer);
   };
  },[slug]);

 const [buyerNotifications,setBuyerNotifications]=useState<any[]>([]),[buyerNotificationsOpen,setBuyerNotificationsOpen]=useState(false),[buyerInitialReportId,setBuyerInitialReportId]=useState('');
 const [recentlyViewed,setRecentlyViewed]=useState<string[]>(()=>{try{const saved=JSON.parse(localStorage.getItem('dasnet-recently-viewed-'+initialCartScope)||'[]');return Array.isArray(saved)?saved:[]}catch{return[]}});
 const isHostScoped=isHostScopedDomain();
 const storeBasePath=isHostScoped?'':`/${slug}`;
 const buyerPath=(page:string)=>page==='store'?(storeBasePath||'/'):`${storeBasePath}/${page}`||`/${page}`;
 function showCartToast(productName:string,qty=1){
  const label=cleanProductTitle(productName,{maxLength:42})||'Item';
  if(cartToastTimerRef.current)window.clearTimeout(cartToastTimerRef.current);
  setCartToast({key:Date.now(),title:label,qty});
  cartToastTimerRef.current=window.setTimeout(()=>setCartToast(null),3200);
 }
 function saveRecentSearch(term:string){
  const clean=term.trim();
  if(clean.length<2)return;
  setRecentSearches(current=>{
   const next=[clean,...current.filter(item=>item.toLocaleLowerCase()!==clean.toLocaleLowerCase())].slice(0,5);
   try{localStorage.setItem('dasnet-recent-searches-'+cartScopeRef.current,JSON.stringify(next));}catch{}
   return next;
  });
 }
 function clearRecentSearches(){
  setRecentSearches([]);
  try{localStorage.removeItem('dasnet-recent-searches-'+cartScopeRef.current);}catch{}
 }
 function commitSearch(term?:string){
  const activeTerm=(term!==undefined?term:search).trim();
  if(term!==undefined)setSearch(term);
  if(activeTerm)saveRecentSearch(activeTerm);
  setSearchDropdownOpen(false);
  searchInputRef.current?.blur();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(buyerPage==='store'){
   window.setTimeout(()=>document.getElementById('market-products-grid')?.scrollIntoView({behavior:'smooth',block:'start'}),60);
  }else if(!buyerPage.startsWith('collection/')){
   setFilter('All products');
   navigateBuyerPage('collection/all-products',true);
  }
 }
 function navigateBuyerPage(page:string,preserveFilters=false){setQuickViewProduct(null);setCartDrawerOpen(false);setSearchDropdownOpen(false);if(page==='reports'||page==='report-shop')page='my-reports';if(['recently-viewed','followed-shops','notification-settings','public-profile','newsletter'].includes(page))page='account';if((['account','profile','orders','order-detail','order-tracking','inbox','wishlist','recently-viewed','address-book','address-book/edit','vouchers','reviews','notifications','my-reports','followed-shops','newsletter','notification-settings','public-profile','account-management','close-account'].includes(page)||page.startsWith('orders/')||page.startsWith('my-reports/'))&&!buyerCustomer){updateBuyerReturnPage(page);page='buyer-login'}if((page==='checkout/delivery'||page==='checkout/payment'||page==='checkout/review')&&!buyerCustomer){updateBuyerReturnPage(page);page='buyer-login'}if(page==='store'&&!preserveFilters){setFilter('All products');setSearch('');setPriceBand('all');setInStockOnly(false);setExpandedCategory('');setSelectedProduct(null)}setCollectionSheet(null);setBuyerPage(page);if(page!=='product-detail')setSelectedProduct(null);setMobileSidebarOpen(false);setDesktopSidebarOpen(false);setBuyerMobileNavOpen(false);setBuyerNotificationsOpen(false);const nextPath=buyerPath(page);if(window.location.pathname!==nextPath)window.history.pushState({buyerPage:page},'',nextPath);if((page==='cart'||page.startsWith('checkout/'))&&buyerCustomerRef.current?.phone&&buyerAuthCheckedRef.current&&slugRef.current&&cartSyncPendingCountRef.current===0){void hydrateServerCart(slugRef.current);}window.scrollTo({top:0,behavior:'instant' as ScrollBehavior})}
 useEffect(()=>{
  const openAssistantCheckout=()=>navigateBuyerPage('cart');
  const openAssistantSignIn=()=>navigateBuyerPage('buyer-login');
  const openAssistantSignUp=()=>navigateBuyerPage('buyer-signup');
  const createAssistantCartShare=async()=>{
   const activeSlug=slugRef.current;
   const snapshot={...cartRef.current};
   try{
    const response=await fetch('/api/ai',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'cart-share-create',assistant:'jack',shopSlug:activeSlug,cart:snapshot})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.url)throw Error(data.error||'Could not create a cart link.');
    window.dispatchEvent(new CustomEvent('dasmarket:assistant-share-link',{detail:{url:data.url,expiresInDays:data.expiresInDays}}));
   }catch(error:any){
    window.dispatchEvent(new CustomEvent('dasmarket:assistant-share-link-error',{detail:{message:error?.message||'Could not create a cart link.'}}));
   }
  };
  const onAssistantBuyerAuthenticated=()=>{
   const activeSlug=slugRef.current;
   if(!activeSlug)return;
   fetch('/api/buyer-auth?action=session&slug='+encodeURIComponent(activeSlug),{credentials:'same-origin',cache:'no-store'})
    .then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Buyer session could not be confirmed.');return data.customer;})
    .then(customer=>{
     if(!customer)return;
     setBuyerCustomer(customer);
     try{sessionStorage.setItem('dasnet-buyer-session-'+getCartScopeKey(activeSlug),JSON.stringify({id:customer.id,name:customer.name,phone:customer.phone,email:customer.email,address:customer.address,alternativePhone:customer.alternativePhone}));}catch{}
     setBuyerAuthChecked(true);
     void hydrateServerCart(activeSlug);
    })
    .catch(error=>console.warn('Jack buyer session refresh failed:',error));
  };
  window.addEventListener('dasmarket:buyer-authenticated',onAssistantBuyerAuthenticated);
  window.addEventListener('dasmarket:assistant-checkout',openAssistantCheckout);
  window.addEventListener('dasmarket:assistant-signin',openAssistantSignIn);
  window.addEventListener('dasmarket:assistant-signup',openAssistantSignUp);
  window.addEventListener('dasmarket:assistant-share-cart',createAssistantCartShare);
  return()=>{
   window.removeEventListener('dasmarket:buyer-authenticated',onAssistantBuyerAuthenticated);
   window.removeEventListener('dasmarket:assistant-checkout',openAssistantCheckout);
   window.removeEventListener('dasmarket:assistant-signin',openAssistantSignIn);
   window.removeEventListener('dasmarket:assistant-signup',openAssistantSignUp);
   window.removeEventListener('dasmarket:assistant-share-cart',createAssistantCartShare);
  };
 },[]);
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const token=params.get('das_cart_share');
  if(!token||!slug)return;
  let cancelled=false;
  (async()=>{
   try{
    const response=await fetch('/api/ai',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'cart-share-get',assistant:'jack',shopSlug:slug,token})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.cart)throw Error(data.error||'This shared cart could not be opened.');
    if(cancelled)return;
    const restored=sanitizeCartMap(data.cart);
    if(!Object.keys(restored).length)throw Error('There are no available products in this shared cart.');
    updateCart(restored);
    navigateBuyerPage('cart');
    params.delete('das_cart_share');
    const cleanUrl=window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash;
    window.history.replaceState({buyerPage:'cart'},'',cleanUrl);
    window.dispatchEvent(new CustomEvent('dasmarket:assistant-share-restored',{detail:{shop:data.shop,itemCount:Object.keys(restored).length}}));
   }catch(error:any){
    if(!cancelled)window.dispatchEvent(new CustomEvent('dasmarket:assistant-share-link-error',{detail:{message:error?.message||'This shared cart could not be opened.'}}));
   }
  })();
  return()=>{cancelled=true;};
 },[slug]);

 useEffect(()=>{
  const assistantCartQuery=(event:Event)=>{
   const callback=(event as CustomEvent<{callback?:(value:any)=>void}>).detail?.callback;
   if(typeof callback!=='function')return;
   const snapshot=cartRef.current;
   const byId=new Map(productsRef.current.map((product:LiveProduct)=>[String(product.id),product]));
   callback(Object.entries(snapshot).map(([id,quantity])=>{
    const product=byId.get(id) as LiveProduct|undefined;
    return product?{id,name:product.name,quantity,unitPrice:Number(product.price)||0,currency:product.currency||'KES'}:{id,name:'Item',quantity,unitPrice:0,currency:'KES'};
   }));
  };
  window.addEventListener('dasmarket:assistant-cart-query',assistantCartQuery);
  const addAssistantProduct=(event:Event)=>{
   const detail=(event as CustomEvent<{productId?:string;quantity?:number}>).detail||{};
   const productId=String(detail.productId||'').trim();
   const requestedQuantity=Math.max(1,Math.min(99,Math.floor(Number(detail.quantity)||1)));
   const activeSlug=slugRef.current;
   const report=(success:boolean,message:string,productName?:string)=>window.dispatchEvent(new CustomEvent('dasmarket:assistant-cart-result',{detail:{productId,success,message,productName}}));
   if(!productId||!activeSlug){report(false,'I could not identify this shop or product. Please try again.');return;}
   void fetch('/api/storefront?slug='+encodeURIComponent(activeSlug)+'&limit=1&productKey='+encodeURIComponent(productId),{credentials:'same-origin',cache:'no-store'})
    .then(async response=>{
     const data=await readApiResponse(response);
     if(!response.ok)throw Error(data.error||'Could not load that product.');
     const product=(data.products||[]).find((item:any)=>String(item.id)===productId);
     if(!product)throw Error('That product is no longer available.');
     setProducts((current:LiveProduct[])=>current.some(item=>item.id===productId)?current.map(item=>item.id===productId?product:item):[product,...current]);
     if(product.stockQuantity===0){report(false,'Sorry, '+product.name+' is out of stock.');return;}
     updateCart(current=>({...current,[productId]:Math.min(99,product.stockQuantity??99,(current[productId]||0)+requestedQuantity)}));
     report(true,'',product.name);
    })
    .catch(error=>{const message=error?.message||'Could not add this item to your cart. Please try again.';report(false,message);console.warn('Jack add-to-cart failed:',error);});
  };
  window.addEventListener('dasmarket:assistant-add-to-cart',addAssistantProduct);
  const openAssistantProduct=(event:Event)=>{
   const productId=String((event as CustomEvent<{productId?:string}>).detail?.productId||'').trim();
   const activeSlug=slugRef.current;
   if(!productId||!activeSlug)return;
   void fetch('/api/storefront?slug='+encodeURIComponent(activeSlug)+'&limit=1&productKey='+encodeURIComponent(productId),{credentials:'same-origin',cache:'no-store'})
    .then(async response=>{
     const data=await readApiResponse(response);
     if(!response.ok)throw Error(data.error||'Could not open that product.');
     const product=(data.products||[]).find((item:any)=>String(item.id)===productId);
     if(!product)throw Error('That product is no longer available.');
     setProducts((current:LiveProduct[])=>current.some(item=>item.id===productId)?current.map(item=>item.id===productId?product:item):[product,...current]);
     openProduct(product);
    })
    .catch(error=>console.warn('Jack product open failed:',error));
  };
  window.addEventListener('dasmarket:assistant-open-product',openAssistantProduct);
  return()=>{
   window.removeEventListener('dasmarket:assistant-cart-query',assistantCartQuery);
   window.removeEventListener('dasmarket:assistant-add-to-cart',addAssistantProduct);
   window.removeEventListener('dasmarket:assistant-open-product',openAssistantProduct);
  };
 },[]);
 function selectStoreCategory(category:string){setQuickViewProduct(null);const parent=storefrontCategories.find(c=>c.name===category||c.subcategories.includes(category));const filterValue=category.startsWith('All ')?(parent?.name||category):category;setFilter(filterValue);setSearch('');setSelectedProduct(null);setCatalogueOffset(0);setCatalogueHasMore(false);setLoadingMore(false);setBuyerPage('store');setMobileSidebarOpen(false);setDesktopSidebarOpen(false);const catPath=filterValue==='All products'?'':categoryRoute(filterValue);const nextPath=catPath?((storeBasePath||'')+'/'+catPath):buyerPath('store');if(window.location.pathname!==nextPath)window.history.pushState({buyerPage:'store',category:filterValue},'',nextPath)}
 function hydrateStorefrontProduct(product:LiveProduct){const activeSlug=slugRef.current;if(!activeSlug||!product?.id||hydratedProductIdsRef.current.has(product.id))return;if(product.description&&product.description.length<250&&(product.images?.length??0)<3)return;fetch('/api/storefront?slug='+encodeURIComponent(activeSlug)+'&limit=1&productKey='+encodeURIComponent(product.id)).then(async response=>{const data=await readApiResponse(response);if(!response.ok)return null;return data.products?.[0] as LiveProduct|undefined;}).then(full=>{if(!full)return;hydratedProductIdsRef.current.add(full.id);setProducts(current=>current.map(item=>item.id===full.id?full:item));setSelectedProduct(current=>current?.id===full.id?full:current);setQuickViewProduct(current=>current?.id===full.id?full:current);}).catch(()=>{});}
 function openQuickView(product:LiveProduct){setQuickViewProduct(product);hydrateStorefrontProduct(product);}
 function openProduct(product:LiveProduct){setQuickViewProduct(null);setSelectedProduct(product);hydrateStorefrontProduct(product);setBuyerPage('product-detail');setMobileSidebarOpen(false);const cat=String(product.category||'').trim();const pcat=String(product.parentCategory||'').trim();const parent=storefrontCategories.find(c=>c.name===cat||c.subcategories.includes(cat)||(pcat?c.name===pcat||c.subcategories.includes(pcat):false));const first=parent?categorySlug(parent.name):pcat?categorySlug(pcat):cat&&!/^\d/.test(cat)?categorySlug(cat):'products';const subLabel=cat&&(!parent||cat!==parent.name)?cat:'';const second=subLabel&&!/^\d/.test(subLabel)?categorySlug(subLabel).replace(/-/g,''):'products';const route=first+'/'+second+'/'+encodeURIComponent(product.sku||product.id);window.history.pushState({productSku:product.sku||product.id},'',(storeBasePath||'')+'/'+route);window.scrollTo({top:0,left:0,behavior:'instant' as ScrollBehavior})}
 function closeProduct(){const route=categoryRoute(selectedProduct?.category||'');if(selectedProduct?.category)setFilter(selectedProduct.category);setBuyerPage('store');setSelectedProduct(null);window.history.pushState({},'',route?(storeBasePath+'/'+route):buyerPath('store'))}
 // Migrate temporary host-scoped storefront preferences when custom-domain storefront resolves its slug.
 useEffect(()=>{
  const nextScope=getCartScopeKey(slug);
  const prevScope=cartScopeRef.current;
  if(nextScope===prevScope)return;
  cartScopeRef.current=nextScope;
  const resolvedWish=(()=>{try{const s=JSON.parse(localStorage.getItem('dasnet-wishlist-'+nextScope)||'[]');return Array.isArray(s)?s.filter((id:any)=>typeof id==='string'):[];}catch{return[];}})();
  if(resolvedWish.length)setWishlistIds(current=>Array.from(new Set([...resolvedWish,...current])));
  const resolvedRecent=(()=>{try{const s=JSON.parse(localStorage.getItem('dasnet-recently-viewed-'+nextScope)||'[]');return Array.isArray(s)?s:[];}catch{return[];}})();
  if(resolvedRecent.length)setRecentlyViewed(current=>Array.from(new Set([...current,...resolvedRecent])).slice(0,12));
  try{const savedRet=sessionStorage.getItem('dasnet-buyer-return-'+nextScope);if(savedRet)setBuyerReturnPage(savedRet);}catch{}
  const cachedForResolved=readCachedStorefront(nextScope);
  setProducts(current=>{
   const known=new Set(current.map(p=>p.id));
   const cachedItems=(cachedForResolved?.products||[]).filter(p=>!known.has(p.id));
   return [...current,...cachedItems];
  });
  const resolvedHint=readBuyerSessionHint(nextScope);
  if(resolvedHint&&!buyerCustomerRef.current)setBuyerCustomer(resolvedHint);
  try{if(prevScope.startsWith('host:'))sessionStorage.removeItem('dasnet-buyer-session-'+prevScope);}catch{}
 },[slug]);
 // Restore cart products outside the first catalogue page if missing from active product list.
 useEffect(()=>{let live=true;const missing=Object.keys(cart).filter(id=>cart[id]>0&&!products.some((product:LiveProduct)=>product.id===id)).slice(0,50);if(!slug||!missing.length)return()=>{live=false};const params=new URLSearchParams({limit:String(missing.length),offset:'0',ids:missing.join(',')});fetch('/api/storefront?slug='+encodeURIComponent(slug)+'&'+params.toString()).then(async response=>{const data=await readApiResponse(response);if(!response.ok)throw Error(data.error||'Could not restore saved cart items');if(!live)return;const restored:LiveProduct[]=Array.isArray(data.products)?data.products:[];if(restored.length)setProducts((current:LiveProduct[])=>{const known=new Set(current.map((product:LiveProduct)=>product.id));return [...current,...restored.filter((product:LiveProduct)=>!known.has(product.id))]});}).catch(error=>console.warn('Saved cart restoration failed:',error));return()=>{live=false}},[cart,products,slug,reconnectTick]);
  useEffect(()=>{
    let live=true;
    // Custom-domain storefronts start with an empty slug until /api/storefront resolves
    // the domain mapping. Do not treat that temporary state as a signed-out session.
    if(!slug){
      const hint=readBuyerSessionHint(cartScopeRef.current);
      if(hint)setBuyerCustomer(hint);
      setBuyerAuthChecked(false);
      return()=>{live=false};
    }
    const scope=getCartScopeKey(slug);
    const cachedHint=readBuyerSessionHint(scope);
    if(cachedHint)setBuyerCustomer((current:any)=>current||cachedHint);
    setBuyerAuthChecked(false);
    fetch('/api/buyer-auth?action=session&slug='+encodeURIComponent(slug),{credentials:'same-origin',cache:'no-store'})
      .then(async r=>{
        if(r.status===401||r.status===403)return {confirmed:true,customer:null};
        if(!r.ok)throw new Error('HTTP_'+r.status);
        const d=await r.json();
        return {confirmed:true,customer:d.customer||null};
      })
      .then(res=>{
        if(!live)return;
        setBuyerCustomer(res.customer);
        try{
          if(res.customer)sessionStorage.setItem('dasnet-buyer-session-'+scope,JSON.stringify({id:res.customer.id,name:res.customer.name,phone:res.customer.phone,email:res.customer.email,address:res.customer.address,alternativePhone:res.customer.alternativePhone}));
          else sessionStorage.removeItem('dasnet-buyer-session-'+scope);
        }catch{}
        setBuyerAuthChecked(true);
      })
      .catch(()=>{
        // Network loss or transient 5xx must not sign out the buyer or kick them off checkout.
        if(!live)return;
        if(cachedHint){
          setBuyerCustomer((current:any)=>current||cachedHint);
          setBuyerAuthChecked(true);
        }else if(!buyerPage.startsWith('checkout/')){
          setBuyerCustomer(null);
          setBuyerAuthChecked(true);
        }
      });
    return()=>{live=false};
  },[slug,reconnectTick]);
 useEffect(()=>{if(!buyerAuthChecked||buyerCustomer)return;const protectedPage=['account','profile','orders','order-detail','order-tracking','inbox','wishlist','recently-viewed','address-book','vouchers','reviews','notifications','my-reports','report-shop','followed-shops','newsletter','notification-settings','public-profile','account-management','close-account','checkout/delivery','checkout/payment','checkout/review'];if(protectedPage.includes(buyerPage)||buyerPage.startsWith('my-reports/')||buyerPage.startsWith('address-book/')){updateBuyerReturnPage(buyerPage);setBuyerPage('buyer-login');const next=buyerPath('buyer-login');if(window.location.pathname!==next)window.history.replaceState({buyerPage:'buyer-login'},'',next)}},[buyerAuthChecked,buyerCustomer,buyerPage]);
  useEffect(()=>{let live=true;const syncBuyerPage=()=>{const rawParts=window.location.pathname.replace(/^\/+|\/+$/g,'').split('/').filter(Boolean);const parts=(rawParts[0]||'').toLowerCase()==='kingsley'?rawParts.slice(1):rawParts;const hostIsScoped=isHostScopedDomain();const routeParts=hostIsScoped?parts:(parts[0]===slug?parts.slice(1):[]);if(routeParts.length>=3){const key=decodeURIComponent(routeParts[routeParts.length-1]);const found=products.find(p=>p.sku===key||p.id===key);if(found){setSelectedProduct(found);hydrateStorefrontProduct(found);setBuyerPage('product-detail');return}const detailUrl='/api/storefront?'+(slug?'slug='+encodeURIComponent(slug)+'&':'')+'limit=1&productKey='+encodeURIComponent(key);fetch(detailUrl,{cache:'no-store'}).then(async response=>{const data=await readApiResponse(response);if(!response.ok)throw Error(data.error||'Product unavailable');return data}).then((data:any)=>{const product=data.products?.[0] as LiveProduct|undefined;if(live&&product){if(data.shop){setShop(data.shop);if(data.shop.slug&&!slugRef.current)setSlug(data.shop.slug)}hydratedProductIdsRef.current.add(product.id);setProducts(current=>current.some(item=>item.id===product.id)?current:[...current,product]);setSelectedProduct(product);setBuyerPage('product-detail')}}).catch(error=>{console.warn('Direct product link could not be restored:',error);if(live){setBuyerPage('store');setSelectedProduct(null)}});return}if(routeParts.length>=1){const parent=storefrontCategories.find(c=>categorySlug(c.name)===routeParts[0]);if(parent){let resolvedCategory=parent.name;if(routeParts[1]){if(routeParts[1]==='all-'+routeParts[0]||routeParts[1]==='all-games'){resolvedCategory=parent.name;}else{const sub=parent.subcategories.find(s=>categorySlug(s)===routeParts[1]);if(sub)resolvedCategory=sub;}}setFilter(resolvedCategory);setBuyerPage('store');setSelectedProduct(null);return}}const routeKey=routeParts.map(part=>part.toLowerCase()).join('/');if(routeKey==='buyer-login'&&buyerCustomer?.phone){setBuyerPage('store');setSelectedProduct(null);const homePath=buyerPath('store');if(window.location.pathname!==homePath)window.history.replaceState({buyerPage:'store'},'',homePath);return}if(routeKey==='my-reports/reports/new'||routeKey==='my-reports/reports'){setBuyerInitialReportId('');setBuyerPage('my-reports');setSelectedProduct(null);return}const retiredBuyerRoutes:Record<string,string>={'recently-viewed':'account','followed-shops':'account','notification-settings':'account','public-profile':'account','newsletter':'account'};const canonicalRoute=retiredBuyerRoutes[routeKey]||routeKey;if(canonicalRoute!==routeKey)window.history.replaceState({buyerPage:canonicalRoute},'',buyerPath(canonicalRoute));if(!canonicalRoute)setFilter('All products');setBuyerPage(canonicalRoute==='orders/ongoing'||canonicalRoute==='orders/delivered'||canonicalRoute==='orders/cancelled'?canonicalRoute:canonicalRoute||'store');setSelectedProduct(null)};syncBuyerPage();window.addEventListener('popstate',syncBuyerPage);return()=>{live=false;window.removeEventListener('popstate',syncBuyerPage)}},[slug,buyerCustomer?.phone]); useEffect(()=>{if(!selectedProduct||cartScopeRef.current!==getCartScopeKey(slug))return;setRecentlyViewed(current=>{const next=[selectedProduct.id,...current.filter(id=>id!==selectedProduct.id)].slice(0,12);try{localStorage.setItem('dasnet-recently-viewed-'+cartScopeRef.current,JSON.stringify(next))}catch{}return next})},[selectedProduct?.id,slug]);
 // Customer conversations belong in the customer workspace, not on the public storefront.
 useEffect(()=>{if(!chatToken&&!chatOrderId)return;let live=true;const query=chatToken?'token='+encodeURIComponent(chatToken):'orderId='+encodeURIComponent(chatOrderId)+'&slug='+encodeURIComponent(slug);const refresh=()=>fetch('/api/buyer?action=customer-chat&'+query,{credentials:'same-origin',cache:'no-store'}).then(async r=>{const d=await readApiResponse(r);if(!r.ok)throw Error(d.error||'Could not load conversation');if(live){setChatMessages(d.messages||[]);setChatAttachments(d.attachments||[]);setChatOrder(d.order||null)}}).catch(e=>{if(live)setChatError(e.message)});refresh();const timer=window.setInterval(()=>{if(!document.hidden)refresh();},15000);const onVis=()=>{if(!document.hidden)refresh();};document.addEventListener('visibilitychange',onVis);return()=>{live=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',onVis)}},[chatToken,chatOrderId,slug]);
 useEffect(()=>{const status=String(chatOrder?.paymentStatus||'');if(previousPaymentStatus.current&&previousPaymentStatus.current!=='succeeded'&&status==='succeeded'){setPaymentCelebration(true);const timer=window.setTimeout(()=>setPaymentCelebration(false),5200);previousPaymentStatus.current=status;return()=>window.clearTimeout(timer)}if(status)previousPaymentStatus.current=status},[chatOrder?.paymentStatus]);

 async function sendCustomerMessage(e:any){e.preventDefault();if(!chatDraft.trim()||chatSending)return;setChatSending(true);setChatError('');try{const r=await fetch('/api/buyer?action=customer-chat',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(chatToken?{token:chatToken,message:chatDraft}:{orderId:chatOrderId,slug,message:chatDraft})});const d=await readApiResponse(r);if(!r.ok)throw Error(d.error||'Message could not be sent');setChatMessages(d.messages||[]);setChatDraft('')}catch(e:any){setChatError(e.message)}finally{setChatSending(false)}}

 async function uploadCustomerAttachment(file?:File){if(!file||(!chatToken&&!chatOrderId))return;if(file.size>10485760){setChatError('Each attachment must be 10 MB or smaller.');return;}setChatError('');try{const sign=await fetch('/api/buyer?action=chat-attachment',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(chatToken?{token:chatToken,mode:'upload',fileName:file.name,contentType:file.type,size:file.size}:{orderId:chatOrderId,slug,mode:'upload',fileName:file.name,contentType:file.type,size:file.size})});const sd=await readApiResponse(sign);if(!sign.ok)throw Error(sd.error||'Could not prepare upload');await uploadToObjectStorage(sd.uploadUrl,file,'Chat attachment');const done=await fetch('/api/buyer?action=chat-attachment',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(chatToken?{token:chatToken,mode:'complete',attachmentId:sd.attachmentId}:{orderId:chatOrderId,slug,mode:'complete',attachmentId:sd.attachmentId})});const dd=await readApiResponse(done);if(!done.ok)throw Error(dd.error||'Could not confirm upload');setChatAttachments(a=>[...a,dd.attachment]);}catch(e:any){setChatError(e.message)}}
 async function downloadCustomerAttachment(id:string){try{const r=await fetch('/api/buyer?action=chat-attachment',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(chatToken?{token:chatToken,mode:'download',attachmentId:id}:{orderId:chatOrderId,slug,mode:'download',attachmentId:id})});const d=await readApiResponse(r);if(!r.ok)throw Error(d.error||'Download unavailable');const link=document.createElement('a');link.href=d.url;link.target='_blank';link.rel='noopener noreferrer';document.body.appendChild(link);link.click();link.remove();}catch(e:any){setChatError(e.message)}}
 useEffect(()=>{const w=window as any;let timer=0;let idle=0;const warm=()=>{void import('./StorefrontQuickView');void import('./StorefrontFlow');void import('./BuyerAuthPage');};if(typeof w.requestIdleCallback==='function'){idle=w.requestIdleCallback(warm,{timeout:2500});}else{timer=window.setTimeout(warm,1800);}return()=>{if(idle&&typeof w.cancelIdleCallback==='function')w.cancelIdleCallback(idle);if(timer)window.clearTimeout(timer);};},[]);
 const loadedQueryRef=useRef<{slug:string;filter:string;search:string}>({slug:initialSlug,filter:'All products',search:''});
 const catalogueOffsetRef=useRef(catalogueOffset);
 catalogueOffsetRef.current=catalogueOffset;
 useEffect(()=>{let live=true;let activeCtrl:AbortController|null=null;const runFetch=()=>{if(initialIsProductRoute&&!slug&&!hasCachedStorefrontRef.current){setLoading(false);return}setNotFound(false);if(!hasCachedStorefrontRef.current&&!productsRef.current.length)setLoading(true);const params=new URLSearchParams({limit:'24',offset:'0'});if(filter.trim()&&filter.trim().toLocaleLowerCase()!=='all products')params.set('category',categoryApiFilter(filter.trim()));if(search.trim())params.set('search',search.trim());const base=slug?'/api/storefront?slug='+encodeURIComponent(slug)+'&':'/api/storefront?';activeCtrl?.abort();const ctrl=typeof AbortController!=='undefined'?new AbortController():null;activeCtrl=ctrl;const timeoutId=ctrl?window.setTimeout(()=>ctrl.abort(),15000):0;fetch(base+params.toString(),ctrl?{signal:ctrl.signal}:undefined).then(async r=>{const d=await readApiResponse(r);if(!r.ok){if(r.status===400||r.status===404){setNotFound(true);setCatalogueHasMore(false);setCatalogueTotal(0);setProducts([]);setShop(null)}throw Error(d.error||'Shop unavailable')}if(!live)return;const nextProducts:LiveProduct[]=Array.isArray(d.products)?d.products:[];const resolvedSlug=String(d.shop?.slug||slug||'').trim();setShop(d.shop);if(!slug&&resolvedSlug)setSlug(resolvedSlug);const prevQuery=loadedQueryRef.current;const isSameQuery=prevQuery.filter===filter&&prevQuery.search===search&&(prevQuery.slug===resolvedSlug||prevQuery.slug==='');loadedQueryRef.current={slug:resolvedSlug,filter,search};const totalCount=Number(d.totalProducts??nextProducts.length);const preserveExistingPages=isSameQuery&&productsRef.current.length>nextProducts.length;setProducts((current:LiveProduct[])=>{const incomingById=new Map(nextProducts.map((p:LiveProduct)=>[p.id,p]));if(preserveExistingPages){const updatedCurrent=current.map((p:LiveProduct)=>incomingById.get(p.id)||p);const knownIds=new Set(updatedCurrent.map((p:LiveProduct)=>p.id));const prependedMissing=nextProducts.filter((p:LiveProduct)=>!knownIds.has(p.id));return [...prependedMissing,...updatedCurrent];}const preservedCartProducts=current.filter((p:LiveProduct)=>cartRef.current[p.id]>0&&!incomingById.has(p.id));return [...nextProducts,...preservedCartProducts];});if(preserveExistingPages){const keptOffset=Math.max(catalogueOffsetRef.current,Number(d.nextOffset||nextProducts.length));setCatalogueOffset(keptOffset);setCatalogueTotal(totalCount);setCatalogueHasMore(keptOffset<totalCount);}else{setCatalogueOffset(Number(d.nextOffset||nextProducts.length));setCatalogueTotal(totalCount);setCatalogueHasMore(Boolean(d.hasMore));}const requestedProduct=new URLSearchParams(window.location.search).get('product');if(requestedProduct){const match=nextProducts.find((product:any)=>product.id===requestedProduct||product.sku===requestedProduct||product.slug===requestedProduct);if(match){setSelectedProduct(match);setBuyerPage('product-detail')}}setError('');if(resolvedSlug&&filter.trim().toLocaleLowerCase()==='all products'&&!search.trim()){try{localStorage.setItem('dasnet-storefront-cache-'+resolvedSlug,JSON.stringify({shop:d.shop,products:nextProducts.slice(0,24),totalProducts:totalCount,cachedAt:Date.now()}));if(isHostScopedDomain())localStorage.setItem('dasnet-storefront-cache-host:'+window.location.hostname.toLowerCase(),JSON.stringify({shop:d.shop,products:nextProducts.slice(0,24),totalProducts:totalCount,cachedAt:Date.now()}))}catch{}}}).catch(e=>{if(!live)return;const isAbort=e?.name==='AbortError';setError(isAbort?'Storefront timed out while loading. Please try again.':(e?.message||'Could not load shop'));}).finally(()=>{if(timeoutId)window.clearTimeout(timeoutId);if(live)setLoading(false)})};if(!search.trim()){runFetch();return()=>{live=false;activeCtrl?.abort();};}const timer=window.setTimeout(runFetch,180);return()=>{live=false;activeCtrl?.abort();window.clearTimeout(timer)}},[slug,filter,search,reconnectTick]);
  // Contact details refresh with the storefront request; avoid polling the full catalogue.
  useEffect(()=>{let live=true;const refresh=async()=>{if(!buyerCustomer||!slug){if(live)setBuyerNotifications([]);return}try{if(localStorage.getItem('dasnet-buyer-notifications-'+slug)==='false'){if(live)setBuyerNotifications([]);return}const r=await fetch('/api/buyer?action=buyer-notifications&slug='+encodeURIComponent(slug),{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const d=await r.json();if(live)setBuyerNotifications(Array.isArray(d.notifications)?d.notifications:[])}catch{}};refresh();const timer=window.setInterval(()=>{if(!document.hidden)void refresh();},45000);const onVis=()=>{if(!document.hidden)void refresh();};document.addEventListener('visibilitychange',onVis);return()=>{live=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',onVis)}},[slug,buyerCustomer?.id]);
  const catalogueHasMoreRef = useRef(catalogueHasMore);
  catalogueHasMoreRef.current = catalogueHasMore;
  const loadingMoreRef = useRef(loadingMore);
  loadingMoreRef.current = loadingMore;

  async function loadMoreProducts() {
    if (loadingMoreRef.current || !catalogueHasMoreRef.current) return;
    setLoadingMore(true);
    try {
      const base = slug ? '/api/storefront?slug=' + encodeURIComponent(slug) + '&' : '/api/storefront?';
      const params = new URLSearchParams({ limit: '24', offset: String(catalogueOffsetRef.current) });
      if (filter.trim() && filter.trim().toLocaleLowerCase() !== 'all products')
        params.set('category', categoryApiFilter(filter.trim()));
      if (search.trim()) params.set('search', search.trim());
      const response = await fetch(base + params.toString());
      const data = await readApiResponse(response);
      if (!response.ok) {
        const failure: any = new Error(data.error || 'Could not load more products');
        failure.status = response.status;
        if (response.status === 400 || response.status === 404) setCatalogueHasMore(false);
        throw failure;
      }
      const incoming = Array.isArray(data.products) ? data.products : [];
      setProducts((current: LiveProduct[]) => {
        const known = new Set(current.map((p: LiveProduct) => p.id));
        return [...current, ...incoming.filter((p: LiveProduct) => !known.has(p.id))];
      });
      setCatalogueOffset(Number(data.nextOffset || catalogueOffsetRef.current + incoming.length));
      if (data.totalProducts !== undefined) setCatalogueTotal(Number(data.totalProducts));
      setCatalogueHasMore(Boolean(data.hasMore));
    } catch (error: any) {
      if (error?.status === 404 || error?.status === 400) {
        setNotFound(true);
        setCatalogueHasMore(false);
        setProducts([]);
        setShop(null);
      }
      setError(error.message || 'Could not load more products');
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    const node = catalogueSentinelNode;
    const isCollection = buyerPage.startsWith('collection/') && buyerPage !== 'collection/featured-products';
    if (!node || !catalogueHasMore || (buyerPage !== 'store' && !isCollection)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && catalogueHasMoreRef.current && !loadingMoreRef.current) {
          void loadMoreProducts();
        }
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [catalogueSentinelNode, catalogueHasMore, buyerPage, filter, search, slug]);

  useEffect(() => {
    const node = catalogueSentinelNode;
    const isCollection = buyerPage.startsWith('collection/') && buyerPage !== 'collection/featured-products';
    if (!node || loadingMore || !catalogueHasMore || (buyerPage !== 'store' && !isCollection)) return;
    const rect = node.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 500) {
      void loadMoreProducts();
    }
  }, [catalogueSentinelNode, loadingMore, catalogueHasMore, buyerPage, products.length]);
 const normalizedFilter=filter.trim().toLocaleLowerCase();
 const normalizedSearch=search.trim().toLocaleLowerCase();
 const categoryMatches=(productCategoryValue:string,selectedValue:string,parentCategoryValue='',categoryPathValue='',brandValue='',productNameValue='')=>{const productName=String(productNameValue||'').toLocaleLowerCase();const productCategory=String(productCategoryValue||'').trim().toLocaleLowerCase();const parentCategory=String(parentCategoryValue||'').trim().toLocaleLowerCase();const brand=String(brandValue||'').trim().toLocaleLowerCase();const selected=String(selectedValue||'').trim().toLocaleLowerCase();const categoryParts=[...String(categoryPathValue||'').split('>'),...productCategory.split('>')].map(part=>part.trim().toLocaleLowerCase()).filter(Boolean);if(!selected||selected==='all products')return true;const group=storefrontCategories.find(item=>item.name.toLocaleLowerCase()===selected||item.subcategories.some(child=>child.toLocaleLowerCase()===selected));if(group&&group.name.toLocaleLowerCase()===selected){const allowed=[group.name,...group.subcategories.filter(child=>!child.startsWith('All '))].map(value=>value.toLocaleLowerCase());return allowed.includes(parentCategory)||allowed.includes(productCategory)||categoryParts.some(part=>allowed.includes(part));}if(group&&selected.startsWith('all '))return parentCategory===group.name.toLocaleLowerCase();const aliases:Record<string,string>={smartphones:'mobile phones',"men's fashion":"men's clothing","women's fashion":"women's clothing",watches:'jewellery & accessories','all games':'video games'};const alias=aliases[selected]||'';const brandLabel=selected==='iphones'?'apple':selected.endsWith(' phones')?selected.slice(0,-7).trim():'';return parentCategory===selected||productCategory===selected||categoryParts.includes(selected)||(Boolean(alias)&&(productCategory===alias||categoryParts.includes(alias)))||(Boolean(brandLabel)&&brand===brandLabel&&parentCategory==='mobile phones'&&!/(lcd|digitizer|screen replacement|replacement screen|tempered glass|screen protector|phone case|back cover|phone cover|battery replacement|charging port|flex cable|repair part|spare part|phone holder|phone stand|phone charger|charging cable|camera lens)/i.test(productName));};
 const matchesSearchTokens=(p:LiveProduct,query:string)=>{const q=query.trim().toLocaleLowerCase();if(!q)return true;const haystack=[p.name,p.description,p.category,p.parentCategory,p.brand,p.seoKeywords,p.sku].filter(Boolean).join(' ').toLocaleLowerCase();if(haystack.includes(q))return true;const stop=new Set(['buy','best','cheap','for','in','kenya','nairobi','online','price','under','below','kes','ksh']);const cleaned=q.replace(/\b(?:under|below|above|over)\s*(?:kes|ksh|sh\.?)?\s*\d[\d,]*\s*k?\b/gi,' ').split(/\s+/).map(t=>t.trim()).filter(t=>t.length>=2&&!stop.has(t));if(!cleaned.length)return true;return cleaned.every(t=>haystack.includes(t));};
 const visible=useMemo(()=>products.filter(p=>(!inStockOnly||p.stockQuantity!==0)&&categoryMatches(p.category,normalizedFilter,p.parentCategory,(p as any).categoryPath,p.brand,p.name)&&matchesSearchTokens(p,normalizedSearch)),[products,inStockOnly,normalizedFilter,normalizedSearch]);
 const sortedVisible=useMemo(()=>[...visible].sort((a,b)=>sortOrder==='price-low'?a.price-b.price:sortOrder==='price-high'?b.price-a.price:sortOrder==='name'?a.name.localeCompare(b.name):0),[visible,sortOrder]);
 const mixedProducts=sortedVisible;
 const collectionKey=buyerPage.startsWith('collection/')?buyerPage.slice('collection/'.length):'';
 const collectionTitle=collectionKey==='featured-products'?'Featured Products':collectionKey==='top-picks'?'Top Picks':'All Products';
 useEffect(()=>{
  (window as any).__dasmarketSeoActive=true;
  applyStorefrontSeo({
   shopName:shop?.name,
   shopDescription:shop?.description,
   shopLogoUrl:shop?.logoUrl,
   whatsappNumber:shop?.whatsappNumber,
   contactPhone:shop?.contactPhone,
   contactEmail:shop?.contactEmail,
   faqs:shop?.faqs,
   slug,
   buyerPage,
   filter,
   search,
   collectionTitle,
   selectedProduct,
   products,
   totalProducts:catalogueTotal,
   notFound,
   isHostScoped,
  });
 },[shop?.name,shop?.description,shop?.logoUrl,shop?.whatsappNumber,shop?.contactPhone,shop?.contactEmail,shop?.faqs,slug,buyerPage,filter,search,collectionTitle,selectedProduct,products,catalogueTotal,notFound,isHostScoped]);
 const collectionSorted=useMemo(()=>{
  const collectionBase=collectionKey==='featured-products'?(products.some(p=>p.spotlight)?products.filter(p=>p.spotlight):products.filter(p=>Boolean(p.images?.[0]||p.imageUrl)).slice(0,5)):collectionKey==='top-picks'?[...products].sort((a,b)=>(b.ratingAverage||0)-(a.ratingAverage||0)||(b.ratingCount||0)-(a.ratingCount||0)):products;
  const matchesPriceBand=(price:number)=>{if(priceBand==='under-1000')return price<1000;if(priceBand==='1000-5000')return price>=1000&&price<=5000;if(priceBand==='5000-15000')return price>5000&&price<=15000;if(priceBand==='15000-plus')return price>15000;return true;};
  const filtered=collectionBase.filter(p=>{const stockMatch=!inStockOnly||p.stockQuantity!==0;return categoryMatches(p.category,normalizedFilter,p.parentCategory,(p as any).categoryPath,p.brand,p.name)&&matchesSearchTokens(p,normalizedSearch)&&stockMatch&&matchesPriceBand(Number(p.price||0));});
  return [...filtered].sort((a,b)=>sortOrder==='price-low'?a.price-b.price:sortOrder==='price-high'?b.price-a.price:sortOrder==='rating'?(b.ratingAverage||0)-(a.ratingAverage||0)||(b.ratingCount||0)-(a.ratingCount||0):sortOrder==='name'?a.name.localeCompare(b.name):0);
 },[products,collectionKey,normalizedSearch,inStockOnly,normalizedFilter,priceBand,sortOrder]);
 const stableMixedOrderRef=useRef<{key:string;ids:string[]}>({key:'',ids:[]});
 const storePreviewProducts=useMemo(()=>{
  const queryKey=`${slug}|${filter}|${search}`;
  const productById=new Map(products.map(p=>[p.id,p]));
  if(stableMixedOrderRef.current.key!==queryKey){
   stableMixedOrderRef.current={key:queryKey,ids:[]};
  }
  const existingIds=stableMixedOrderRef.current.ids.filter(id=>productById.has(id));
  const existingSet=new Set(existingIds);
  const incoming=products.filter(p=>!existingSet.has(p.id));
  if(incoming.length>0){
   const groups=new Map<string,LiveProduct[]>();
   for(const product of incoming){
    const key=String(product.category||'Other').trim()||'Other';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(product);
   }
   const buckets=[...groups.values()];
   for(let index=0;buckets.some(bucket=>bucket.length>index);index++){
    for(const bucket of buckets){
     if(bucket[index])existingIds.push(bucket[index].id);
    }
   }
  }
  stableMixedOrderRef.current={key:queryKey,ids:existingIds};
  return existingIds.map(id=>productById.get(id)!).filter(Boolean);
 },[products,slug,filter,search]);
 const spotlightProducts=useMemo(()=>products.filter(p=>Boolean((p as any).spotlight)).slice(0,5),[products]);
 const heroSlides=useMemo(()=>{const homeHeroProducts=(spotlightProducts.length?spotlightProducts:products.filter(p=>Boolean(p.images?.[0]||p.imageUrl))).slice(0,5);return homeHeroProducts.length?homeHeroProducts:(products[0]?[products[0]]:[])},[spotlightProducts,products]);
 const {total,totalCartUnits}=useMemo(()=>{const entries=Object.entries(cart).filter(([,q])=>q>0);const priceById=new Map(products.map(p=>[p.id,p.price]));let sum=0,units=0;for(const [id,q] of entries){sum+=(priceById.get(id)||0)*q;units+=q;}return {total:sum,totalCartUnits:units};},[cart,products]);
 const cartDrawerItems=useMemo(()=>{
  const byId=new Map(products.map(p=>[p.id,p]));
  return Object.entries(cart)
   .filter(([,q])=>q>0)
   .map(([id,quantity])=>{
    const product=byId.get(id);
    return {
     id,
     quantity,
     product,
     name:product?cleanProductTitle(product.name,{brand:product.brand,category:product.category,maxLength:56}):'Cart item',
     price:Number(product?.price||0),
     image:product?.images?.[0]||product?.imageUrl||'',
     stock:product?.stockQuantity??99,
    };
   });
 },[cart,products]);
 const unreadNotifs=buyerNotifications.some((n:any)=>!n.read_at);
 const chatPanel=Boolean(chatOrderId||chatToken)&&(buyerPage==='inbox'||buyerPage==='order-tracking')?(
  <section className="sf-chat-box">
   {paymentCelebration&&<div className="sf-alert success" role="status" aria-live="polite"><Check size={16}/><span>Payment verified — your order is confirmed. Thank you for shopping.</span></div>}
   <div className="sf-panel-head">
    <div>
     <span className="sf-kicker">Order conversation</span>
     <h3>Chat with {shop?.name||'the seller'}</h3>
     <p>Order {chatOrderNumber}</p>
    </div>
    <span className="sf-status-text is-success">Direct chat</span>
   </div>
   <div className="sf-chat-messages">
    {chatMessages.length?chatMessages.map((m:any)=>(
     <div key={m.id} className={'sf-chat-bubble '+(m.sender_type==='customer'?'mine':'theirs')}>
      <span>{m.sender_type==='customer'?'You':shop?.name||'Merchant'}</span>
      <p>{m.message}</p>
      <small>{new Date(m.created_at).toLocaleString('en-KE')}</small>
     </div>
    )):(
     <div className="sf-state-box" style={{padding:'24px 16px'}}>
      <span className="sf-state-icon"><MessageCircle size={20}/></span>
      <strong>Start a new conversation</strong>
      <p>Send {shop?.name||'the seller'} a message about order {chatOrderNumber}.</p>
     </div>
    )}
   </div>
   {chatAttachments.length>0&&(
    <div className="sf-chat-attachments">
     <strong>Shared files</strong>
     {chatAttachments.map((a:any)=>(
      <button type="button" key={a.id} onClick={()=>downloadCustomerAttachment(a.id)}>
       {a.file_name} · {(Number(a.size_bytes)/1024/1024).toFixed(2)} MB <Download size={13}/>
      </button>
     ))}
    </div>
   )}
   {chatError&&<div className="sf-alert error">{chatError}</div>}
   <form onSubmit={sendCustomerMessage} className="sf-chat-compose">
    <input value={chatDraft} onChange={e=>setChatDraft(e.target.value)} maxLength={2000} placeholder="Write a message to the seller…"/>
    <button type="submit" className="sf-btn sf-btn-primary" disabled={chatSending||!chatDraft.trim()}>{chatSending?'Sending…':'Send'}</button>
   </form>
   <label className="sf-chat-upload">
    <Plus size={15}/> Attach file
    <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp" onChange={e=>{uploadCustomerAttachment(e.target.files?.[0]);e.currentTarget.value=''}}/>
    <small>PDF, Office, TXT or image · max 10 MB</small>
   </label>
  </section>
 ):null;

 if(notFound&&!loading)return <main role="main" className="sf-auth-shell" data-sf-theme={buyerTheme} style={{display:'flex'}}><section className="sf-auth-card" style={{textAlign:'center',alignItems:'center'}}><span className="sf-state-icon" style={{color:'var(--sf-warn)'}}>!</span><span className="sf-kicker">KINGSLEY COLLECTION</span><h1 style={{fontSize:28}}>Shop not found</h1><p style={{margin:0,color:'var(--sf-muted)'}}>This shop address may be incorrect, or the shop may no longer be available.</p><a href="/" className="sf-btn sf-btn-primary">Go to KINGSLEY COLLECTION</a></section></main>;

 const isBuyerAccountRoute=buyerPage==='account'||['orders','order-detail','order-tracking','profile','inbox','wishlist','recently-viewed','address-book','vouchers','reviews','notifications','my-reports','report-shop','followed-shops','newsletter','notification-settings','public-profile','account-management','close-account','assistant'].includes(buyerPage)||buyerPage.startsWith('orders/')||buyerPage.startsWith('my-reports/')||buyerPage.startsWith('address-book/');

 if(buyerPage==='buyer-login'||buyerPage==='buyer-signup') return <Deferred><BuyerAuthPage slug={slug} shopName={shop?.name||'This shop'} shopLogoUrl={shop?.logoUrl} initial={buyerPage==='buyer-signup'?'signup':'login'} theme="light" onBack={()=>navigateBuyerPage('store')} onPolicyNavigate={(page)=>navigateBuyerPage(page)} onAuthenticated={(customer)=>{buyerCustomerRef.current=customer;setBuyerCustomer(customer);buyerAuthCheckedRef.current=true;setBuyerAuthChecked(true);try{const scope=getCartScopeKey(slug);if(customer)sessionStorage.setItem('dasnet-buyer-session-'+scope,JSON.stringify({id:customer.id,name:customer.name,phone:customer.phone,email:customer.email,address:customer.address,alternativePhone:customer.alternativePhone}));}catch{}const guestPending=sanitizeCartMap(guestPendingCartRef.current);guestPendingCartRef.current={};if(slug&&customer?.phone)void hydrateServerCart(slug,Object.keys(guestPending).length?guestPending:undefined,customer.phone);const target=buyerReturnPage||'account';try{sessionStorage.removeItem('dasnet-buyer-return-'+getCartScopeKey(slug));}catch{}setBuyerPage(target);const next=buyerPath(target);if(window.location.pathname!==next)window.history.replaceState({buyerPage:target},'',next)}}/></Deferred>;

 const addSingleToCart=(productId:string,stockQuantity:number|null)=>{
  updateCart(c=>({...c,[productId]:Math.min(99,stockQuantity??99,(c[productId]||0)+1)}));
  const matched=productsRef.current.find(item=>item.id===productId);
  showCartToast(matched?.name||'Item',1);
 };

 const renderProductCard=(p:LiveProduct,tag?:string,eager=false)=>{
  const qtyInCart=cart[p.id]||0;
  const outOfStock=p.stockQuantity===0||(p.stockQuantity!==null&&qtyInCart>=p.stockQuantity);
  const saved=wishlistIds.includes(p.id);
  const ratingVal=Number((p.ratingCount??0)>0?p.ratingAverage:(p as any).catalogRating||5).toFixed(1);
  const ratingCountVal=Number((p.ratingCount??0)>0?p.ratingCount:(p as any).catalogRatingCount||0);
  const lowStock=p.stockQuantity!==null&&p.stockQuantity>0&&p.stockQuantity<=5;
  const badgeText=p.stockQuantity===0?'Out of stock':lowStock?`Only ${p.stockQuantity} left`:tag||'';
  const cardTitle=cleanProductTitle(p.name,{brand:p.brand,category:p.category,maxLength:74});
  return (
   <article className="sf-card" key={p.id}>
    <div className="sf-card-media-wrap">
     <button type="button" className="sf-card-media sf-card-thumb-btn" aria-label={`Quick view ${cardTitle}`} onClick={()=>openQuickView(p)}>
      <StorefrontImage
       src={p.images?.[0]||p.imageUrl}
       alt={cardTitle}
       preferredWidth={360}
       responsiveWidths={[240,360,540,720]}
       sizes="(max-width: 520px) 46vw, (max-width: 960px) 31vw, 260px"
       eager={eager}
      />
      <span className="sf-thumb-qv" aria-hidden="true">Quick view</span>
     </button>
     {badgeText&&(
      <span className={'sf-card-tag'+(p.stockQuantity===0?' is-out':lowStock?' is-low':'')}>
       {badgeText}
      </span>
     )}
     <button
      type="button"
      className={'sf-card-fav'+(saved?' active':'')}
      aria-label={saved?`Remove ${cardTitle} from wishlist`:`Save ${cardTitle} to wishlist`}
      aria-pressed={saved}
      onClick={()=>toggleWishlist(p.id)}
     >
      <Heart size={15} fill={saved?'currentColor':'none'}/>
     </button>
     <button
      type="button"
      className={'sf-collection-add-btn sf-card-media-add'+(qtyInCart>0?' in-cart':'')}
      disabled={outOfStock}
      aria-label={outOfStock?`${p.name} is out of stock`:qtyInCart>0?`Add another ${p.name} (${qtyInCart} in cart)`:`Add ${p.name} to cart`}
      onClick={()=>addSingleToCart(p.id,p.stockQuantity)}
     >
      <Plus size={17} strokeWidth={2.5}/>
      {qtyInCart>0&&<span className="sf-collection-add-count sf-num">{qtyInCart}</span>}
     </button>
    </div>
    <button type="button" className="sf-card-open sf-card-body-btn" onClick={()=>openProduct(p)}>
     <div className="sf-card-body">
      <span className="sf-card-title">{cardTitle}</span>
      <div className="sf-card-price-row">
       <strong className="sf-card-price sf-num">KES {Number(p.price||0).toLocaleString('en-KE')}</strong>
      </div>
      <div className="sf-card-meta-inline">
       <span className="sf-card-rating">
        <Star size={11} fill="currentColor"/>
        <strong>{ratingVal}</strong>
        {ratingCountVal>0?(
         <span>({ratingCountVal.toLocaleString()})</span>
        ):p.category?(
         <span>· {p.category}</span>
        ):null}
       </span>
      </div>
     </div>
    </button>
   </article>
  );
 };

 const renderCollectionCard=(p:LiveProduct,eager=false)=>{
  const outOfStock=p.stockQuantity===0||(p.stockQuantity!==null&&(cart[p.id]||0)>=p.stockQuantity);
  const qtyInCart=cart[p.id]||0;
  const saved=wishlistIds.includes(p.id);
  const lowStock=p.stockQuantity!==null&&p.stockQuantity>0&&p.stockQuantity<=5;
  const ratingVal=Number((p.ratingCount??0)>0?p.ratingAverage:(p as any).catalogRating||5).toFixed(1);
  const ratingCountVal=Number((p.ratingCount??0)>0?p.ratingCount:(p as any).catalogRatingCount||0);
  const badgeText=p.stockQuantity===0?'Out of stock':lowStock?`Only ${p.stockQuantity} left`:'';
  const cardTitle=cleanProductTitle(p.name,{brand:p.brand,category:p.category,maxLength:74});
  return (
   <article className="sf-collection-card" key={p.id}>
    <div className="sf-card-media-wrap">
     <button type="button" className="sf-collection-card-media sf-card-thumb-btn" aria-label={`Quick view ${cardTitle}`} onClick={()=>openQuickView(p)}>
      <StorefrontImage
       src={p.images?.[0]||p.imageUrl}
       alt={cardTitle}
       preferredWidth={360}
       responsiveWidths={[240,360,540,720]}
       sizes="(max-width: 520px) 46vw, (max-width: 960px) 31vw, 240px"
       eager={eager}
      />
      <span className="sf-thumb-qv" aria-hidden="true">Quick view</span>
     </button>
     {badgeText&&(
      <span className={'sf-card-tag'+(p.stockQuantity===0?' is-out':lowStock?' is-low':'')}>
       {badgeText}
      </span>
     )}
     <button
      type="button"
      className={'sf-card-fav sf-collection-fav'+(saved?' active':'')}
      aria-label={saved?`Remove ${cardTitle} from wishlist`:`Save ${cardTitle} to wishlist`}
      aria-pressed={saved}
      onClick={()=>toggleWishlist(p.id)}
     >
      <Heart size={15} fill={saved?'currentColor':'none'}/>
     </button>
     <button
      type="button"
      className={'sf-collection-add-btn sf-card-media-add'+(qtyInCart>0?' in-cart':'')}
      disabled={outOfStock}
      aria-label={outOfStock?`${p.name} is out of stock`:qtyInCart>0?`Add another ${p.name} (${qtyInCart} in cart)`:`Add ${p.name} to cart`}
      onClick={()=>addSingleToCart(p.id,p.stockQuantity)}
     >
      <Plus size={17} strokeWidth={2.5}/>
      {qtyInCart>0&&<span className="sf-collection-add-count sf-num">{qtyInCart}</span>}
     </button>
    </div>
    <button type="button" className="sf-collection-card-open sf-card-body-btn" onClick={()=>openProduct(p)}>
     <div className="sf-collection-card-body">
      <span className="sf-collection-card-title">{cardTitle}</span>
      <strong className="sf-collection-card-price sf-num">KES {Number(p.price||0).toLocaleString('en-KE')}</strong>
      <div className="sf-card-meta-inline">
       <span className="sf-collection-card-rating">
        <Star size={11} fill="currentColor"/>
        <strong>{ratingVal}</strong>
        {ratingCountVal>0?(
         <span>({ratingCountVal.toLocaleString()})</span>
        ):p.category?(
         <span>· {p.category}</span>
        ):null}
       </span>
      </div>
     </div>
    </button>
   </article>
  );
 };

 const renderSkeletonGrid=(count=8)=>(
  <div className="sf-product-grid" aria-busy="true" aria-label="Loading products">
   {Array.from({length:count}).map((_,index)=>(
    <article className="sf-skeleton-card" key={index} aria-hidden="true">
     <div className="sf-skeleton-block" style={{aspectRatio:'1 / 1',width:'100%',borderRadius:12}}/>
     <div className="sf-skeleton-line" style={{height:15,width:'88%'}}/>
     <div className="sf-skeleton-line" style={{height:16,width:'44%'}}/>
     <div className="sf-skeleton-line" style={{height:12,width:'52%'}}/>
    </article>
   ))}
  </div>
 );

 const isCheckoutFlowRoute=buyerPage.startsWith('checkout/');
 const renderStoreHeader=(compact=false)=>(
  <>
   <header className="sf-header">
    <div className={'sf-header-inner'+(compact?' is-compact':'')}>
     <div className="sf-header-left">
      <button type="button" className="sf-icon-btn sf-menu-trigger" aria-label="Browse shop categories" onClick={()=>{if(window.innerWidth>760)setDesktopSidebarOpen(v=>!v);else setMobileSidebarOpen(true)}}>
       <Menu size={22}/>
      </button>
      <a className="sf-brand" href={buyerPath('store')} aria-label={shop?.name||'Store home'} title={shop?.name||'Store'} onClick={e=>{e.preventDefault();navigateBuyerPage('store')}}>
       {(()=>{const headerLogo=shop?.logoUrl||(slug==='kingsley'||isHostScoped?'/kingsley-logo.jpg':'');const brandInitial=(shop?.name||'K').trim().charAt(0).toUpperCase();return (
        <span className="sf-brand-mark" aria-hidden="true">
         {headerLogo?<img src={headerLogo} alt="" referrerPolicy="no-referrer" onError={e=>{const img=e.currentTarget;img.style.display='none';const parent=img.parentElement;if(parent)parent.textContent=brandInitial;}}/>:brandInitial}
        </span>
       );})()}
       <strong className="sf-brand-name">{shop?.name||'Kingsley Collection'}</strong>
      </a>
     </div>
     {!compact&&(
      <div className="sf-search-wrap" ref={searchWrapRef}>
       <form className={'sf-search-form'+(buyerPage.startsWith('collection/')?' is-pill-search':'')} onSubmit={e=>{e.preventDefault();commitSearch();}}>
        <button type="submit" className="sf-search-submit" aria-label="Search products"><Search size={18}/></button>
        <input
         ref={searchInputRef}
         type="search"
         enterKeyHint="search"
         aria-label="Search products"
         aria-expanded={searchDropdownOpen}
         aria-controls="sf-search-suggestions"
         value={search}
         onFocus={()=>setSearchDropdownOpen(true)}
         onChange={e=>{setSearch(e.target.value);setSearchDropdownOpen(true);}}
         onKeyDown={e=>{if(e.key==='Escape'){setSearchDropdownOpen(false);e.currentTarget.blur();}}}
         placeholder="Search products, categories and brands"
        />
        {search.trim()&&(
         <button type="button" className="sf-search-clear" aria-label="Clear search" onClick={()=>{setSearch('');searchInputRef.current?.focus();setSearchDropdownOpen(true);}}>
          <X size={16}/>
         </button>
        )}
       </form>
       {searchDropdownOpen&&(()=>{
        const q=search.trim();
        const ql=q.toLocaleLowerCase();
        const catMatches:Array<{label:string;group?:string}>=[];
        if(ql){
         const seen=new Set<string>();
         for(const group of storefrontCategories){
          if(group.name.toLocaleLowerCase().includes(ql)&&!seen.has(group.name)){
           seen.add(group.name);
           catMatches.push({label:group.name});
          }
          for(const sub of group.subcategories){
           if(!sub.startsWith('All ')&&sub.toLocaleLowerCase().includes(ql)&&!seen.has(sub)){
            seen.add(sub);
            catMatches.push({label:sub,group:group.name});
           }
          }
         }
        }
        const topCats=catMatches.slice(0,3);
        const topProducts=ql?products.filter(p=>matchesSearchTokens(p,ql)).slice(0,4):[];
        const showRecent=!ql&&recentSearches.length>0;
        const showLive=Boolean(ql);
        if(!showRecent&&!showLive)return null;
        return (
         <div id="sf-search-suggestions" className="sf-search-dropdown" role="region" aria-label="Search suggestions">
          {showRecent&&(
           <div className="sf-search-section">
            <div className="sf-search-section-head">
             <span>Recent searches</span>
             <button type="button" className="sf-search-clear-recent" onClick={clearRecentSearches}>Clear</button>
            </div>
            {recentSearches.map(term=>(
             <button type="button" key={term} className="sf-search-row" onClick={()=>commitSearch(term)}>
              <Clock size={14} className="sf-search-row-icon" aria-hidden="true"/>
              <span className="sf-search-row-text">{term}</span>
             </button>
            ))}
           </div>
          )}
          {showLive&&(
           <>
            {topCats.length>0&&(
             <div className="sf-search-section">
              <div className="sf-search-section-head"><span>Categories</span></div>
              {topCats.map(cat=>(
               <button
                type="button"
                key={cat.label}
                className="sf-search-row"
                onClick={()=>{setSearchDropdownOpen(false);selectStoreCategory(cat.label);}}
               >
                <Tag size={14} className="sf-search-row-icon" aria-hidden="true"/>
                <span className="sf-search-row-text">
                 <strong>{cat.label}</strong>
                 {cat.group&&<small>in {cat.group}</small>}
                </span>
               </button>
              ))}
             </div>
            )}
            <div className="sf-search-section">
             <div className="sf-search-section-head"><span>Products</span></div>
             {topProducts.length>0?(
              topProducts.map(item=>(
               <button
                type="button"
                key={item.id}
                className="sf-search-product-row"
                onClick={()=>{saveRecentSearch(q);setSearchDropdownOpen(false);openProduct(item);}}
               >
                <span className="sf-search-product-thumb">
                 <StorefrontImage src={item.images?.[0]||item.imageUrl} alt={item.name} preferredWidth={96} responsiveWidths={[96]} sizes="42px"/>
                </span>
                <span className="sf-search-product-info">
                 <strong>{cleanProductTitle(item.name,{brand:item.brand,category:item.category,maxLength:58})}</strong>
                 <small>{item.category||'Product'}</small>
                </span>
                <span className="sf-search-product-price sf-num">KES {Number(item.price||0).toLocaleString('en-KE')}</span>
               </button>
              ))
             ):(
              <div className="sf-search-empty">Searching catalogue for “{q}”…</div>
             )}
            </div>
            <button type="button" className="sf-search-all-btn" onClick={()=>commitSearch(q)}>
             <span>View all results for “{q}”</span>
             <ArrowRight size={14}/>
            </button>
           </>
          )}
         </div>
        );
       })()}
      </div>
     )}
     <div className="sf-header-actions">
      {!isStandaloneApp&&(
       <button type="button" className="sf-header-action sf-fullscreen-btn" onClick={()=>{void toggleFullscreen();}} aria-label={effectiveFullscreen?'Exit app mode':'App mode'} aria-pressed={effectiveFullscreen} title={effectiveFullscreen?'Exit app mode':'App mode'}>
        {effectiveFullscreen?<Minimize2 size={18}/>:<Maximize2 size={18}/>}
       </button>
      )}
      <button type="button" className="sf-header-action" onClick={()=>{setBuyerReturnPage('account');navigateBuyerPage(buyerCustomer?'account':'buyer-login')}} aria-label={buyerCustomer?'My account':'Account'} title={buyerCustomer?'My account':'Sign in'}>
       {buyerCustomer?<UserCheck size={22}/>:<UserRound size={22}/>}
      </button>
      <button type="button" className="sf-header-action sf-header-cart" onClick={()=>setCartDrawerOpen(true)} aria-label="Shopping cart" aria-expanded={cartDrawerOpen} title="Shopping cart">
       <span className="sf-cart-icon-wrap">
        <ShoppingCart size={22}/>
        {totalCartUnits>0&&<span className="sf-cart-count">{totalCartUnits}</span>}
       </span>
      </button>
     </div>
    </div>
   </header>
   <MobileFullscreenPwaBanner isFullscreen={effectiveFullscreen} onEnterFullscreen={isStandaloneApp?undefined:()=>{void toggleFullscreen();}} shopName={shop?.name}/>
   {buyerNotificationsOpen&&buyerCustomer&&(
    <section className="sf-popover" aria-label="Recent notifications">
     <div className="sf-popover-head">
      <div><strong>Notifications</strong><small>{buyerNotifications.length} recent updates</small></div>
      <button type="button" className="sf-popover-close" aria-label="Close notifications" onClick={()=>setBuyerNotificationsOpen(false)}>×</button>
     </div>
     {buyerNotifications.length?buyerNotifications.slice(0,6).map((item:any,index:number)=>(
      <button type="button" className="sf-popover-item" key={item.id||item.orderId||item.complaintId||index} onClick={()=>{setBuyerNotificationsOpen(false);navigateBuyerPage(item.complaint_id||item.complaintId?'my-reports':'orders')}}>
       <span className="sf-popover-item-icon"><Bell size={15}/></span>
       <span>
        <strong>{item.title||'Order update'}</strong>
        <small>{item.detail||'There is an update on your account.'}</small>
        <time>{item.created_at?new Date(item.created_at).toLocaleString('en-KE'):item.updatedAt?new Date(item.updatedAt).toLocaleString('en-KE'):'Recently'}</time>
       </span>
      </button>
     )):(
      <div className="sf-popover-empty">
       <Bell size={20}/>
       <strong>You’re all caught up</strong>
       <p>Order, payment and delivery updates will appear here.</p>
      </div>
     )}
     <button type="button" className="sf-popover-foot" onClick={()=>{setBuyerNotificationsOpen(false);navigateBuyerPage('notifications')}}>View all updates <ArrowRight size={14}/></button>
    </section>
   )}
  </>
 );

 const renderShopDrawer=()=>(
  <>
   {(mobileSidebarOpen||desktopSidebarOpen)&&<button type="button" className="sf-scrim" aria-label="Close navigation menu" onClick={()=>{setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}/>}
   <aside className={'sf-drawer'+((mobileSidebarOpen||desktopSidebarOpen)?' is-open':'')} aria-label="Shop navigation">
    <div className="sf-drawer-head">
     <a className="sf-drawer-brand" href={buyerPath('store')} onClick={e=>{e.preventDefault();navigateBuyerPage('store')}}>
      <span className="sf-brand-mark">{(shop?.name||'S').trim().charAt(0).toUpperCase()}</span>
      <span><strong>{shop?.name||'Shop'}</strong><small>Browse store</small></span>
     </a>
     <button type="button" className="sf-icon-btn" aria-label="Close navigation" onClick={()=>{setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><X size={16}/></button>
    </div>
    <div className="sf-drawer-account">
     <div className="sf-drawer-account-info">
      <UserRound size={19}/>
      <div><strong>{buyerCustomer?.name||'Guest shopper'}</strong><small>{buyerCustomer?.phone||'Sign in to track orders'}</small></div>
     </div>
     <button type="button" className="sf-drawer-account-btn" onClick={()=>{setBuyerReturnPage('account');navigateBuyerPage(buyerCustomer?'account':'buyer-login');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}>{buyerCustomer?'Account':'Sign in'} <ArrowRight size={13}/></button>
    </div>
    <div className="sf-drawer-section-label">Discover</div>
    <nav className="sf-drawer-links" aria-label="Shop destinations">
     <PWAInstallButton variant="drawer"/>
     <button type="button" onClick={()=>{navigateBuyerPage('collection/all-products');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><span><ShoppingBag size={16}/> All products</span></button>
     <button type="button" onClick={()=>{navigateBuyerPage('collection/top-picks');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><span><Star size={16}/> Top picks</span></button>
     <button type="button" onClick={()=>{navigateBuyerPage('collection/featured-products');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><span><TicketPercent size={16}/> Featured products</span></button>
     <button type="button" onClick={()=>{navigateBuyerPage('faqs');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><span><HelpCircle size={16}/> Shopping help</span></button>
    </nav>
    <div className="sf-drawer-section-label">Categories</div>
    <div className="sf-drawer-links">
     <button type="button" className={'sf-drawer-cat-btn'+(filter==='All products'?' active':'')} onClick={()=>{selectStoreCategory('All products');setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}><span>All categories</span></button>
     {storefrontCategories.map(category=>(
      <div key={category.name}>
       <button type="button" className={'sf-drawer-cat-btn'+(filter===category.name?' active':'')} aria-expanded={expandedCategory===category.name} onClick={()=>setExpandedCategory(current=>current===category.name?'':category.name)}>
        <span>{storeCategoryIcon(category.name)} {category.name}</span>
        <ChevronRight size={14} className="sf-drawer-cat-chevron"/>
       </button>
       {expandedCategory===category.name&&(
        <div className="sf-drawer-subcats">
         {category.subcategories.map(child=>(
          <button type="button" key={child} className={filter===child?'active':''} onClick={()=>{selectStoreCategory(child);setMobileSidebarOpen(false);setDesktopSidebarOpen(false)}}>{child}</button>
         ))}
        </div>
       )}
      </div>
     ))}
    </div>
    {buyerCustomer&&(
     <div className="sf-drawer-footer">
      <button type="button" className="sf-drawer-logout" onClick={signOutBuyer}>
       <LogOut size={16}/> Sign out
      </button>
     </div>
    )}
   </aside>
  </>
 );

 const renderFooter=()=>(
  <footer className="sf-footer">
   <div className="sf-footer-grid">
    <div className="sf-footer-col sf-footer-brand">
     <a className="sf-brand" href={buyerPath('store')} onClick={e=>{e.preventDefault();navigateBuyerPage('store')}}>
      <span className="sf-brand-mark">{(shop?.name||'S').trim().charAt(0).toUpperCase()}</span>
      <span className="sf-brand-text"><strong className="sf-brand-name">{shop?.name||'Shop'}</strong><span className="sf-brand-sub">Official Store</span></span>
     </a>
     <p>Shop online from {shop?.name||'this store'} with clear pricing, order tracking, and direct merchant support.</p>
     <a className="sf-btn sf-btn-secondary" href={`https://wa.me/${shop?.whatsappNumber?shop.whatsappNumber.replace(/\D/g,''):'254719841370'}?text=Hello%2C%20I%20need%20help%20with%20a%20storefront.`} target="_blank" rel="noopener noreferrer">
      <MessageCircle size={15}/> WhatsApp Support
     </a>
    </div>
    <div className="sf-footer-col">
     <b>Shop</b>
     <button type="button" onClick={()=>navigateBuyerPage('collection/all-products')}>All products</button>
     <button type="button" onClick={()=>navigateBuyerPage('collection/top-picks')}>Top picks</button>
     <button type="button" onClick={()=>navigateBuyerPage('cart')}>Shopping cart</button>
     <button type="button" onClick={()=>navigateBuyerPage('orders')}>My orders</button>
    </div>
    <div className="sf-footer-col">
     <b>Account</b>
     <button type="button" onClick={()=>{if(!buyerCustomer){setBuyerReturnPage('account');navigateBuyerPage('buyer-login')}else navigateBuyerPage('account')}}>Overview</button>
     <button type="button" onClick={()=>navigateBuyerPage('wishlist')}>Saved items</button>
     <button type="button" onClick={()=>navigateBuyerPage('buyer-login')}>Sign in / Sign up</button>
     <button type="button" onClick={()=>navigateBuyerPage('faqs')}>Help &amp; FAQs</button>
    </div>
    <div className="sf-footer-col">
     <b>Policies</b>
     <button type="button" onClick={()=>navigateBuyerPage('shop-delivery')}>Delivery &amp; Collection</button>
     <button type="button" onClick={()=>navigateBuyerPage('shop-returns')}>Returns &amp; Refunds</button>
     <button type="button" onClick={()=>navigateBuyerPage('shop-terms')}>Terms &amp; Privacy</button>
     <button type="button" onClick={()=>navigateBuyerPage('assistant')}>Contact shop</button>
    </div>
   </div>
   <div className="sf-footer-bottom">
    <span>© {new Date().getFullYear()} {shop?.name||'Shop'}. All rights reserved.</span>
    <span>Nairobi, Kenya · <a href="https://blackhole.co.ke">KINGSLEY COLLECTION</a></span>
   </div>
  </footer>
 );

 const renderFlow=()=>(
  <StorefrontFlow
   slug={slug}
   shopName={shop?.name||'Store'}
   shopWhatsappNumber={shop?.contactPhone||shop?.whatsappNumber||''}
   shopContactEmail={shop?.contactEmail||''}
   shopTermsAndConditions={shop?.termsAndConditions||''}
   shopPrivacyPolicy={shop?.privacyPolicy||''}
   shopReturnPolicy={shop?.returnPolicy||''}
   shopDeliveryPolicy={shop?.deliveryPolicy||''}
   shopDeliveryHomeFee={shop?.deliveryHomeFee||0}
   shopDeliveryPickupFee={shop?.deliveryPickupFee||0}
   shopCashOnDeliveryEnabled={shop?.cashOnDeliveryEnabled===true}
   shopCashOnPickupEnabled={shop?.cashOnPickupEnabled===true}
   shopFaqs={shop?.faqs||[]}
   products={products}
   productsLoading={loading}
   storeError={error}
   onRetryConnection={()=>setReconnectTick(t=>t+1)}
   recentlyViewed={recentlyViewed}
   cart={cart}
   cartLoading={cartHydrating}
   onCartChange={updateCart}
   view={buyerPage}
   initialOrderNumber={emailOrderNumber.current}
   onNavigate={navigateBuyerPage}
   initialReportId={buyerInitialReportId||(buyerPage.startsWith('my-reports/')&&buyerPage!=='my-reports/new'?decodeURIComponent(buyerPage.slice('my-reports/'.length)):undefined)}
   customerName={buyerCustomer?.name||''}
   customerPhone={buyerCustomer?.phone||''}
   customerEmail={buyerCustomer?.email||''}
   customerAddress={buyerCustomer?.address||''}
   customerAlternativePhone={buyerCustomer?.alternativePhone||''}
   wishlistIds={wishlistIds}
   onToggleWishlist={toggleWishlist}
   onOpenProduct={(product)=>openProduct(product as LiveProduct)}
   notifications={buyerNotifications}
   onProfileUpdated={setBuyerCustomer}
   onSignOut={signOutBuyer}
   chatPanel={chatPanel}
   onOpenChat={(token,orderNumber,orderId)=>{setChatToken(token||'');setChatOrderId(orderId||'');setChatOrderNumber(orderNumber);setChatMessages([]);setChatAttachments([]);setChatOrder(null);setChatDraft('');setChatError('');}}
   onOrderCreated={(token,orderNumber)=>{setChatToken(token);setChatOrderId('');setChatOrderNumber(orderNumber);setChatError('');}}
   theme={buyerTheme}
   isFullscreen={effectiveFullscreen}
   onToggleFullscreen={isStandaloneApp?undefined:()=>{void toggleFullscreen();}}
  />
 );

 const homeCatalogueList=filter==='All products'&&!search.trim()&&sortOrder==='recommended'&&!inStockOnly&&!buyerPage.startsWith('collection/')
  ?storePreviewProducts
  :mixedProducts;
 const totalMatchingCount=Math.max(homeCatalogueList.length,catalogueTotal);
 const totalCollectionCount=collectionKey==='featured-products'?collectionSorted.length:Math.max(collectionSorted.length,catalogueTotal);

  const showAppBottomNav = false;
  const focusAppSearch=()=>{
   if(buyerPage!=='store'&&!buyerPage.startsWith('collection/')){
    navigateBuyerPage('store',true);
    window.setTimeout(()=>{searchInputRef.current?.focus();setSearchDropdownOpen(true);},90);
    return;
   }
   window.scrollTo({top:0,behavior:'smooth'});
   window.setTimeout(()=>{searchInputRef.current?.focus();setSearchDropdownOpen(true);},60);
  };

 return (
  <main className="sf-shell" data-store-theme="marketplace" data-sf-theme={buyerTheme} data-fullscreen={effectiveFullscreen?'true':undefined} data-standalone-app={isStandaloneApp?'true':undefined} style={{'--store-accent':(!shop?.theme||['#7c3aed','#e47a13','#c85a17'].includes(shop.theme.toLowerCase()))?'#0068B5':shop.theme} as any}>
   {isBuyerAccountRoute?(
    <>
     <header className="sf-account-topbar">
      <div className="sf-account-topbar-left">
       <button type="button" className="sf-icon-btn sf-account-mobile-trigger" aria-label="Open account navigation" aria-expanded={buyerMobileNavOpen} onClick={()=>setBuyerMobileNavOpen(v=>!v)}>
        <Menu size={20}/>
       </button>
       <button type="button" className="sf-account-brand" onClick={()=>navigateBuyerPage('account')}>
        <span className="sf-brand-mark"><ShoppingBag size={17}/></span>
        <span className="sf-account-brand-name">{shop?.name||'My Account'}</span>
       </button>
      </div>
      <div className="sf-account-topbar-right">
       {!isStandaloneApp&&(
        <button type="button" className="sf-header-action sf-fullscreen-btn" onClick={()=>{void toggleFullscreen();}} aria-label={effectiveFullscreen?'Exit app mode':'App mode'} aria-pressed={effectiveFullscreen} title={effectiveFullscreen?'Exit app mode':'App mode'}>
         {effectiveFullscreen?<Minimize2 size={18}/>:<Maximize2 size={18}/>}
        </button>
       )}
       <button type="button" className="sf-btn sf-btn-secondary sf-account-back-btn" onClick={()=>navigateBuyerPage('store')} aria-label="Back to shop">
        <Store size={15}/>
        <span className="sf-account-back-full">Back to shop</span>
        <span className="sf-account-back-short" aria-hidden="true">Shop</span>
       </button>
       <button type="button" className="sf-icon-btn" aria-label="Notifications" onClick={()=>navigateBuyerPage('notifications')} style={{position:'relative'}}>
        <Bell size={18}/>
        {unreadNotifs&&<i className="sf-notif-badge"/>}
       </button>
       <button type="button" className="sf-header-action sf-header-cart sf-account-cart-btn" aria-label="Shopping cart" aria-expanded={cartDrawerOpen} onClick={()=>setCartDrawerOpen(true)}>
        <span className="sf-cart-icon-wrap">
         <ShoppingCart size={18}/>
         {totalCartUnits>0&&<span className="sf-cart-count">{totalCartUnits}</span>}
        </span>
       </button>
       <button type="button" className="sf-account-avatar-btn" aria-label="My account" onClick={()=>navigateBuyerPage('profile')}>
        {(buyerCustomer?.name||'B').trim().charAt(0).toUpperCase()}
       </button>
      </div>
     </header>
     <MobileFullscreenPwaBanner isFullscreen={effectiveFullscreen} onEnterFullscreen={isStandaloneApp?undefined:()=>{void toggleFullscreen();}} shopName={shop?.name}/>
     {buyerMobileNavOpen&&<button type="button" className="sf-scrim" aria-label="Close account navigation" onClick={()=>setBuyerMobileNavOpen(false)}/>}
     <div className="sf-account-frame">
      <aside className={'sf-account-sidebar'+(buyerMobileNavOpen?' is-open':'')} aria-label="Buyer account navigation">
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='account'?' active':'')} onClick={()=>navigateBuyerPage('account')}><Home size={17}/><span>Overview</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='orders'||buyerPage.startsWith('orders/')||buyerPage==='order-detail'||buyerPage==='order-tracking'?' active':'')} onClick={()=>navigateBuyerPage('orders')}><ShoppingBag size={17}/><span>My Orders</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='inbox'?' active':'')} onClick={()=>navigateBuyerPage('inbox')}><MessageCircle size={17}/><span>Messages</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='wishlist'?' active':'')} onClick={()=>navigateBuyerPage('wishlist')}><Heart size={17}/><span>Saved Items</span></button>
       <button type="button" className={'sf-account-nav-item'+((buyerPage==='my-reports'||buyerPage.startsWith('my-reports/'))?' active':'')} onClick={()=>navigateBuyerPage('my-reports')}><Flag size={17}/><span>My Reports</span></button>
       <div className="sf-account-nav-group">ACCOUNT</div>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='profile'?' active':'')} onClick={()=>navigateBuyerPage('profile')}><UserRound size={17}/><span>Profile</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage.startsWith('address-book')?' active':'')} onClick={()=>navigateBuyerPage('address-book')}><MapPin size={17}/><span>Delivery Addresses</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='vouchers'?' active':'')} onClick={()=>navigateBuyerPage('vouchers')}><TicketPercent size={17}/><span>Vouchers</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='reviews'?' active':'')} onClick={()=>navigateBuyerPage('reviews')}><Star size={17}/><span>Reviews</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='notifications'?' active':'')} onClick={()=>navigateBuyerPage('notifications')}><Bell size={17}/><span>Notifications</span></button>
       <button type="button" className={'sf-account-nav-item'+(buyerPage==='account-management'?' active':'')} onClick={()=>navigateBuyerPage('account-management')}><ShieldCheck size={17}/><span>Security</span></button>
       <div className="sf-account-sidebar-help">
        <strong>Need Help?</strong>
        <span>Our support team is ready to assist you.</span>
        <button type="button" className="sf-btn sf-btn-primary" style={{minHeight:36,fontSize:13}} onClick={()=>navigateBuyerPage('assistant')}>Contact Us</button>
       </div>
       <button type="button" className="sf-account-logout" onClick={signOutBuyer}>
        <LogOut size={16}/><span>Logout</span>
       </button>
      </aside>
      <div className="sf-account-main">
       <Deferred>{renderFlow()}</Deferred>
      </div>
     </div>
     {renderFooter()}
    </>
   ):buyerPage==='store'?(
    <>
     {renderShopDrawer()}
     {renderStoreHeader()}
     <div className="sf-container">
      {/* 1. Editorial Hero Showcase */}
      <StorefrontHeroCarousel
       slides={heroSlides}
       shopName={shop?.name}
       shopDescription={shop?.description}
       active={buyerPage==='store'}
       onOpenProduct={openProduct}
       onShopCollection={()=>selectStoreCategory('All products')}
      />

      {/* 2. Featured Spotlight Grid (if configured) */}
      {spotlightProducts.length>0&&(
       <section className="sf-section">
        <div className="sf-section-head">
         <div>
          <span className="sf-kicker">Curated selection</span>
          <h2>Featured Spotlight</h2>
          <p>Highlighted picks from {shop?.name||'this shop'}.</p>
         </div>
         <button type="button" className="sf-link-action" onClick={()=>navigateBuyerPage('collection/featured-products')}>See all <ChevronRight size={15}/></button>
        </div>
        <div className="sf-spotlight-grid">
         {spotlightProducts.slice(0,6).map((p:LiveProduct,idx:number)=>renderProductCard(p,'Featured',idx<6))}
        </div>
       </section>
      )}

      {/* 3. Main Storefront Catalogue */}
      <section className="sf-section" id="market-products-grid">
       <div className="sf-section-head">
        <div>
         <span className="sf-kicker">Store catalogue</span>
         <h2>{search.trim()||filter!=='All products'?`Results: ${filter==='All products'?`"${search.trim()}"`:filter}`:'All Products'}</h2>
        </div>
        <button type="button" className="sf-link-action" onClick={()=>{setSearch('');setFilter('All products');setSortOrder('recommended');navigateBuyerPage('collection/all-products')}}>Browse full catalogue <ChevronRight size={15}/></button>
       </div>

       <div className="sf-cat-tabs" role="tablist" aria-label="Shop by category">
        <button type="button" role="tab" aria-selected={filter==='All products'} className={'sf-cat-tab'+(filter==='All products'?' active':'')} onClick={()=>selectStoreCategory('All products')}>All Categories</button>
        {storefrontCategories.map(category=>(
         <button type="button" role="tab" key={category.name} aria-selected={filter===category.name} className={'sf-cat-tab'+(filter===category.name?' active':'')} onClick={()=>selectStoreCategory(category.name)}>{category.name}</button>
        ))}
       </div>

       <div className="sf-toolbar" aria-label="Product filters">
        <div className="sf-toolbar-controls">
         <select className="sf-select" aria-label="Sort products" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}>
          <option value="recommended">Recommended</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
         </select>
         <button
          type="button"
          className={'sf-toolbar-filter-btn'+(inStockOnly?' is-active':'')}
          aria-pressed={inStockOnly}
          onClick={()=>setInStockOnly(v=>!v)}
         >
          <Package size={12}/>
          <span>In stock only</span>
         </button>
        </div>
        <p className="sf-result-count">{totalMatchingCount>homeCatalogueList.length?`${homeCatalogueList.length} of ${totalMatchingCount.toLocaleString('en-KE')}`:`${homeCatalogueList.length.toLocaleString('en-KE')} products`}</p>
       </div>

       {loading&&homeCatalogueList.length===0?(
        renderSkeletonGrid(8)
       ):error&&homeCatalogueList.length===0?(
        <div className="sf-state-box">
         <h3>Unable to load products</h3>
         <p>{error}</p>
         <button type="button" className="sf-btn sf-btn-primary" onClick={()=>{setError('');setReconnectTick(t=>t+1)}}>Try again</button>
        </div>
       ):homeCatalogueList.length===0?(
        <div className="sf-state-box">
         <h3>No matching products</h3>
         <p>Try clearing your filters or searching another keyword.</p>
         <button type="button" className="sf-btn sf-btn-secondary" onClick={()=>{setSearch('');setFilter('All products')}}>Reset filters</button>
        </div>
       ):(
        <>
         <div className="sf-product-grid">{homeCatalogueList.map((p:LiveProduct,idx:number)=>renderProductCard(p,undefined,idx<6))}</div>
         {catalogueHasMore&&(
          <div className="sf-load-more" ref={setCatalogueSentinelNode} aria-live="polite">
           <button type="button" className="sf-btn sf-btn-secondary" disabled={loadingMore} onClick={()=>void loadMoreProducts()}>
            {loadingMore?'Loading more products…':`Load more products (${homeCatalogueList.length} of ${totalMatchingCount.toLocaleString('en-KE')})`}
           </button>
          </div>
         )}
        </>
       )}
      </section>
     </div>

     {totalCartUnits>0&&(
      <div className="sf-mobile-cartbar">
       <div className="sf-mobile-cartbar-meta">
        <strong>{totalCartUnits} item{totalCartUnits===1?'':'s'} in cart</strong>
        <small>KES {total.toLocaleString('en-KE')}</small>
       </div>
       <button type="button" className="sf-btn sf-btn-accent" style={{minHeight:38,padding:'0 14px',fontSize:13}} onClick={()=>setCartDrawerOpen(true)}>
        View bag <ArrowRight size={15}/>
       </button>
      </div>
     )}
     {renderFooter()}
    </>
   ):buyerPage.startsWith('collection/')?(
    <>
     {renderShopDrawer()}
     {renderStoreHeader()}
     <div className="sf-collection-page">
      <div className="sf-collection-breadcrumb-bar">
       <div className="sf-collection-container sf-collection-breadcrumb-inner">
        <nav className="sf-collection-breadcrumb" aria-label="Breadcrumb">
         <button type="button" onClick={()=>navigateBuyerPage('store')}>Home</button>
         <ChevronRight size={14} aria-hidden="true"/>
         <span aria-current="page">{collectionTitle}</span>
        </nav>
        <span className="sf-collection-count-desktop sf-num">
         {totalCollectionCount>collectionSorted.length?`${collectionSorted.length} of ${totalCollectionCount.toLocaleString('en-KE')} products`:`${collectionSorted.length.toLocaleString('en-KE')} ${collectionSorted.length===1?'product':'products'}`}
        </span>
       </div>
      </div>

      <div className="sf-collection-chips-bar">
       <div className="sf-collection-container sf-collection-chips">
        <button
         type="button"
         className={'sf-filter-chip'+(inStockOnly?' is-active':'')}
         aria-pressed={inStockOnly}
         onClick={()=>setInStockOnly(v=>!v)}
        >
         <Package size={14}/>
         <span>In Stock</span>
        </button>

        <div className={'sf-filter-chip-select'+(filter!=='All products'?' is-active':'')}>
         <span className="sf-filter-chip-label">{filter==='All products'?'Category':filter}</span>
         <ChevronDown size={14} aria-hidden="true"/>
         <select aria-label="Filter collection by category" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="All products">Category</option>
          {storefrontCategories.map(category=>(
           <optgroup key={category.name} label={category.name}>
            <option value={category.name}>{category.name}</option>
            {category.subcategories.map(child=><option key={child} value={child}>{child}</option>)}
           </optgroup>
          ))}
         </select>
        </div>

        <div className={'sf-filter-chip-select'+(priceBand!=='all'?' is-active':'')}>
         <span className="sf-filter-chip-label">{priceBand==='under-1000'?'Under KES 1,000':priceBand==='1000-5000'?'KES 1,000 – 5,000':priceBand==='5000-15000'?'KES 5,000 – 15,000':priceBand==='15000-plus'?'KES 15,000+':'Price'}</span>
         <ChevronDown size={14} aria-hidden="true"/>
         <select aria-label="Filter collection by price" value={priceBand} onChange={e=>setPriceBand(e.target.value as any)}>
          <option value="all">Price</option>
          <option value="under-1000">Under KES 1,000</option>
          <option value="1000-5000">KES 1,000 – 5,000</option>
          <option value="5000-15000">KES 5,000 – 15,000</option>
          <option value="15000-plus">KES 15,000+</option>
         </select>
        </div>

        <div className={'sf-filter-chip-select sf-collection-desktop-sort'+(sortOrder!=='recommended'?' is-active':'')}>
         <span className="sf-filter-chip-label">{sortOrder==='price-low'?'Price: Low to High':sortOrder==='price-high'?'Price: High to Low':sortOrder==='rating'?'Top Rated':sortOrder==='name'?'Name: A to Z':'Sort: Recommended'}</span>
         <ChevronDown size={14} aria-hidden="true"/>
         <select aria-label="Sort collection" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}>
          <option value="recommended">Sort: Recommended</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="rating">Top Rated</option>
          <option value="name">Name: A to Z</option>
         </select>
        </div>

        {(filter!=='All products'||priceBand!=='all'||inStockOnly||search.trim()!==''||sortOrder!=='recommended')&&(
         <button
          type="button"
          className="sf-filter-chip sf-filter-reset"
          onClick={()=>{setFilter('All products');setPriceBand('all');setInStockOnly(false);setSearch('');setSortOrder('recommended');}}
         >
          <X size={13}/>
          <span>Clear</span>
         </button>
        )}
       </div>
      </div>

      <div className="sf-collection-container sf-collection-body">
       {loading&&collectionSorted.length===0?(
        renderSkeletonGrid(8)
       ):error&&collectionSorted.length===0?(
        <div className="sf-state-box">
         <h2>Unable to load products</h2>
         <p>{error}</p>
         <button type="button" className="sf-btn sf-btn-primary" onClick={()=>{setError('');setReconnectTick(t=>t+1)}}>Try again</button>
        </div>
       ):collectionSorted.length===0?(
        <div className="sf-state-box">
         <h2>{collectionKey==='featured-products'?'No featured products yet':'No matching products'}</h2>
         <p>{collectionKey==='featured-products'?'This shop has not highlighted any products yet. Browse all products instead.':'Try clearing a filter or searching another keyword.'}</p>
         <button type="button" className="sf-btn sf-btn-primary" onClick={()=>{setSearch('');setFilter('All products');setPriceBand('all');setInStockOnly(false);setSortOrder('recommended');navigateBuyerPage('collection/all-products')}}>Reset &amp; browse all</button>
        </div>
       ):(
        <>
         <div className="sf-collection-grid">{collectionSorted.map((p:LiveProduct,idx:number)=>renderCollectionCard(p,idx<6))}</div>
         {catalogueHasMore&&collectionKey!=='featured-products'&&(
          <div className="sf-load-more" ref={setCatalogueSentinelNode} aria-live="polite">
           <button type="button" className="sf-btn sf-btn-secondary" disabled={loadingMore} onClick={()=>void loadMoreProducts()}>
            {loadingMore?'Loading more products…':`Load more products (${collectionSorted.length} of ${totalCollectionCount.toLocaleString('en-KE')})`}
           </button>
          </div>
         )}
        </>
       )}
      </div>

      <div className="sf-collection-floating-bar" role="region" aria-label="Sort and filter products">
       <button type="button" onClick={()=>setCollectionSheet('sort')}>
        <span>Sort by</span>
        <ArrowUpDown size={15}/>
       </button>
       <span className="sf-collection-floating-sep" aria-hidden="true"/>
       <button type="button" onClick={()=>setCollectionSheet('filter')}>
        <span>Filter{(filter!=='All products'||priceBand!=='all'||inStockOnly)?` (${(filter!=='All products'?1:0)+(priceBand!=='all'?1:0)+(inStockOnly?1:0)})`:''}</span>
        <SlidersHorizontal size={15}/>
       </button>
      </div>

      {collectionSheet&&(
       <>
        <button type="button" className="sf-scrim" aria-label="Close options" onClick={()=>setCollectionSheet(null)}/>
        <section className="sf-collection-sheet" role="dialog" aria-modal="true" aria-label={collectionSheet==='sort'?'Sort products':'Filter products'}>
         <div className="sf-collection-sheet-head">
          <strong>{collectionSheet==='sort'?'Sort products':'Filter products'}</strong>
          <button type="button" className="sf-icon-btn" aria-label="Close" onClick={()=>setCollectionSheet(null)}><X size={16}/></button>
         </div>
         {collectionSheet==='sort'?(
          <div className="sf-collection-sheet-list">
           {[['recommended','Recommended'],['price-low','Price: Low to High'],['price-high','Price: High to Low'],['rating','Top Rated'],['name','Name: A to Z']].map(([val,label])=>(
            <button
             type="button"
             key={val}
             className={'sf-collection-sheet-option'+(sortOrder===val?' is-active':'')}
             onClick={()=>{setSortOrder(val);setCollectionSheet(null);}}
            >
             <span>{label}</span>
             {sortOrder===val&&<Check size={16}/>}
            </button>
           ))}
          </div>
         ):(
          <div className="sf-collection-sheet-filters">
           <label className="sf-collection-toggle-row">
            <span>In stock only</span>
            <input type="checkbox" checked={inStockOnly} onChange={e=>setInStockOnly(e.target.checked)}/>
           </label>
           <div className="sf-collection-filter-group">
            <span>Price range</span>
            <div className="sf-collection-price-grid">
             {[['all','All prices'],['under-1000','Under 1,000'],['1000-5000','1,000 – 5,000'],['5000-15000','5,000 – 15,000'],['15000-plus','15,000+']].map(([val,label])=>(
              <button
               type="button"
               key={val}
               className={'sf-filter-chip'+(priceBand===val?' is-active':'')}
               onClick={()=>setPriceBand(val as any)}
              >
               {label}
              </button>
             ))}
            </div>
           </div>
           <label className="sf-collection-filter-group">
            <span>Category</span>
            <select className="sf-select" style={{maxWidth:'none',width:'100%'}} value={filter} onChange={e=>setFilter(e.target.value)}>
             <option value="All products">All categories</option>
             {storefrontCategories.map(category=>(
              <optgroup key={category.name} label={category.name}>
               <option value={category.name}>{category.name}</option>
               {category.subcategories.map(child=><option key={child} value={child}>{child}</option>)}
              </optgroup>
             ))}
            </select>
           </label>
           <div className="sf-collection-sheet-actions">
            <button type="button" className="sf-btn sf-btn-secondary" onClick={()=>{setFilter('All products');setPriceBand('all');setInStockOnly(false);}}>Reset</button>
            <button type="button" className="sf-btn sf-btn-accent" onClick={()=>setCollectionSheet(null)}>Show {collectionSorted.length} products</button>
           </div>
          </div>
         )}
        </section>
       </>
      )}
     </div>
     {renderFooter()}
    </>
   ):buyerPage==='product-detail'?(
    <>
     {renderShopDrawer()}
     {renderStoreHeader()}
     {selectedProduct?(
       <StorefrontProductDetail
        product={selectedProduct}
        products={products}
        slug={slug}
        shopName={shop?.name||'This shop'}
        cart={cart}
        cartQuantity={cart[selectedProduct.id]||0}
        saved={wishlistIds.includes(selectedProduct.id)}
        wishlistIds={wishlistIds}
        deliveryHomeFee={shop?.deliveryHomeFee}
        deliveryPickupFee={shop?.deliveryPickupFee}
        cashOnDeliveryEnabled={shop?.cashOnDeliveryEnabled===true}
        cashOnPickupEnabled={shop?.cashOnPickupEnabled===true}
        onToggleSaved={()=>toggleWishlist(selectedProduct.id)}
        onToggleWishlist={toggleWishlist}
        onBack={closeProduct}
        onAdd={(quantity)=>{
         updateCart(c=>({...c,[selectedProduct.id]:Math.min(99,selectedProduct.stockQuantity??99,(c[selectedProduct.id]||0)+quantity)}));
         showCartToast(selectedProduct.name,quantity);
        }}
        onBuyNow={(quantity)=>{
         updateCart(c=>({...c,[selectedProduct.id]:Math.min(99,selectedProduct.stockQuantity??99,(c[selectedProduct.id]||0)+quantity)}));
         navigateBuyerPage('checkout/delivery');
        }}
        onQuickAdd={(target)=>addSingleToCart(target.id,target.stockQuantity)}
        onOpen={openProduct}
       />
     ):(
      <div className="sf-container" style={{paddingTop:28,paddingBottom:48}}>
       <div className="sf-skeleton-pdp" aria-busy="true" aria-label="Loading product">
        <div className="sf-skeleton-block" style={{aspectRatio:'1 / 1',width:'100%'}}/>
        <div style={{display:'flex',flexDirection:'column',gap:14,justifyContent:'center'}}>
         <div className="sf-skeleton-line" style={{height:14,width:'36%'}}/>
         <div className="sf-skeleton-line" style={{height:28,width:'82%'}}/>
         <div className="sf-skeleton-line" style={{height:24,width:'32%'}}/>
         <div className="sf-skeleton-line" style={{height:60,width:'100%'}}/>
         <button type="button" className="sf-btn sf-btn-secondary" style={{width:'max-content'}} onClick={()=>navigateBuyerPage('store')}>← Back to shop</button>
        </div>
       </div>
      </div>
     )}
     {renderFooter()}
    </>
   ):isCheckoutFlowRoute?(
    <Deferred>{renderFlow()}</Deferred>
   ):(
    <>
     {renderShopDrawer()}
     {renderStoreHeader(false)}
     {buyerPage!=='cart'&&(
      <nav className="sf-routebar" aria-label="Store navigation">
       <div className="sf-routebar-inner">
        <div className="sf-routebar-nav">
         <button type="button" className="sf-routebar-link" onClick={()=>navigateBuyerPage('store')}><Home size={15}/> Shop home</button>
         <span style={{color:'var(--sf-muted)'}}>/</span>
         <button type="button" className="sf-routebar-link" onClick={()=>navigateBuyerPage(buyerCustomer?'account':'buyer-login')}><UserRound size={15}/> My account</button>
        </div>
       </div>
      </nav>
     )}
     <Deferred>{renderFlow()}</Deferred>
     {renderFooter()}
    </>
   )}
   {quickViewProduct&&(
    <Suspense fallback={null}>
     <StorefrontQuickView
      product={quickViewProduct}
      shopName={shop?.name||'This shop'}
      cartQuantity={cart[quickViewProduct.id]||0}
      saved={wishlistIds.includes(quickViewProduct.id)}
      onClose={()=>setQuickViewProduct(null)}
      onAdd={(quantity)=>{
       updateCart(c=>({...c,[quickViewProduct.id]:Math.min(99,quickViewProduct.stockQuantity??99,(c[quickViewProduct.id]||0)+quantity)}));
       showCartToast(quickViewProduct.name,quantity);
      }}
      onToggleSaved={()=>{toggleWishlist(quickViewProduct.id);}}
      onOpenFullDetails={(product)=>openProduct(product)}
     />
    </Suspense>
   )}
   {cartDrawerOpen&&<button type="button" className="sf-scrim sf-cart-drawer-scrim" aria-label="Close shopping bag" onClick={()=>setCartDrawerOpen(false)}/>}
   <aside className={'sf-cart-drawer'+(cartDrawerOpen?' is-open':'')} role="dialog" aria-modal="true" aria-label="Shopping bag" aria-hidden={!cartDrawerOpen}>
    <div className="sf-cart-drawer-head">
     <div>
      <strong>Shopping bag</strong>
      <small className="sf-num">{totalCartUnits} item{totalCartUnits===1?'':'s'}</small>
     </div>
     <button type="button" className="sf-icon-btn" aria-label="Close shopping bag" onClick={()=>setCartDrawerOpen(false)}>
      <X size={18}/>
     </button>
    </div>
    <div className="sf-cart-drawer-body">
     {cartDrawerItems.length===0?(
      <div className="sf-cart-drawer-empty">
       <span className="sf-cart-drawer-empty-icon"><ShoppingBag size={26} strokeWidth={1.6}/></span>
       <strong>Your bag is empty</strong>
       <p>Tap + on any product card to add items quickly.</p>
       <button type="button" className="sf-btn sf-btn-primary" onClick={()=>{setCartDrawerOpen(false);if(buyerPage!=='store')navigateBuyerPage('store');}}>
        Browse products
       </button>
      </div>
     ):(
      <ul className="sf-cart-drawer-list">
       {cartDrawerItems.map(item=>(
        <li className="sf-cart-drawer-item" key={item.id}>
         <button
          type="button"
          className="sf-cart-drawer-thumb"
          aria-label={`View ${item.name}`}
          onClick={()=>{
           if(item.product){
            setCartDrawerOpen(false);
            openProduct(item.product);
           }
          }}
         >
          <StorefrontImage src={item.image} alt={item.name} preferredWidth={140} responsiveWidths={[120,180]} sizes="64px"/>
         </button>
         <div className="sf-cart-drawer-info">
          <button
           type="button"
           className="sf-cart-drawer-title"
           onClick={()=>{
            if(item.product){
             setCartDrawerOpen(false);
             openProduct(item.product);
            }
           }}
          >
           {item.name}
          </button>
          <div className="sf-cart-drawer-price sf-num">
           KES {(item.price*item.quantity).toLocaleString('en-KE')}
           {item.quantity>1&&<small> ({item.price.toLocaleString('en-KE')} each)</small>}
          </div>
          <div className="sf-cart-drawer-controls">
           <div className="sf-cart-drawer-stepper">
            <button
             type="button"
             aria-label={item.quantity<=1?`Remove ${item.name}`:`Decrease quantity of ${item.name}`}
             onClick={()=>{
              updateCart(c=>{
               const nextQty=(c[item.id]||0)-1;
               if(nextQty<=0){
                const copy={...c};
                delete copy[item.id];
                return copy;
               }
               return {...c,[item.id]:nextQty};
              });
             }}
            >
             {item.quantity<=1?<Trash2 size={13}/>:<Minus size={13}/>}
            </button>
            <span className="sf-num">{item.quantity}</span>
            <button
             type="button"
             aria-label={`Increase quantity of ${item.name}`}
             disabled={item.quantity>=Math.min(99,item.stock??99)}
             onClick={()=>updateCart(c=>({...c,[item.id]:Math.min(99,item.stock??99,(c[item.id]||0)+1)}))}
            >
             <Plus size={13}/>
            </button>
           </div>
           <button
            type="button"
            className="sf-cart-drawer-remove"
            aria-label={`Remove ${item.name}`}
            onClick={()=>updateCart(c=>{const copy={...c};delete copy[item.id];return copy;})}
           >
            Remove
           </button>
          </div>
         </div>
        </li>
       ))}
      </ul>
     )}
    </div>
    {cartDrawerItems.length>0&&(
     <div className="sf-cart-drawer-foot">
      <div className="sf-cart-drawer-subtotal">
       <span>Subtotal</span>
       <strong className="sf-num">KES {total.toLocaleString('en-KE')}</strong>
      </div>
      <p className="sf-cart-drawer-note">Delivery fee calculated at checkout</p>
      <button
       type="button"
       className="sf-btn sf-btn-accent sf-cart-drawer-checkout"
       onClick={()=>{
        setCartDrawerOpen(false);
        navigateBuyerPage('checkout/delivery');
       }}
      >
       Checkout <ArrowRight size={16}/>
      </button>
      <div className="sf-cart-drawer-links">
       <button type="button" onClick={()=>{setCartDrawerOpen(false);navigateBuyerPage('cart');}}>
        View full cart
       </button>
       <button type="button" onClick={()=>setCartDrawerOpen(false)}>
        Continue shopping
       </button>
      </div>
     </div>
    )}
   </aside>
   {cartToast&&(
    <div className={'sf-toast'+(showAppBottomNav?' has-app-nav':'')} key={cartToast.key} role="status" aria-live="polite">
     <Check size={15} className="sf-toast-icon" aria-hidden="true"/>
     <span className="sf-toast-text">Added to bag · <strong>{cartToast.title}</strong></span>
     <button type="button" className="sf-toast-action" onClick={()=>{setCartToast(null);setCartDrawerOpen(true);}}>
      View
     </button>
    </div>
   )}
   {showAppBottomNav&&(
    <nav
     className={'sf-app-bottom-nav'+(buyerPage==='cart'&&totalCartUnits>0?' has-mobile-cart-cta':'')}
     aria-label="App navigation"
    >
     <button
      type="button"
      className={'sf-app-nav-item'+((buyerPage==='store'||buyerPage.startsWith('collection/'))&&!searchDropdownOpen&&!cartDrawerOpen?' is-active':'')}
      aria-label="Home"
      aria-current={(buyerPage==='store'||buyerPage.startsWith('collection/'))&&!searchDropdownOpen&&!cartDrawerOpen?'page':undefined}
      onClick={()=>{
       setCartDrawerOpen(false);
       setSearchDropdownOpen(false);
       if(buyerPage==='store'){
        window.scrollTo({top:0,behavior:'smooth'});
       }else{
        navigateBuyerPage('store');
       }
      }}
     >
      <Home size={20} strokeWidth={2}/>
     </button>
     <button
      type="button"
      className={'sf-app-nav-item'+(searchDropdownOpen?' is-active':'')}
      aria-label="Search products"
      onClick={()=>{
       setCartDrawerOpen(false);
       focusAppSearch();
      }}
     >
      <Search size={20} strokeWidth={2}/>
     </button>
     <button
      type="button"
      className={'sf-app-nav-item'+(cartDrawerOpen||buyerPage==='cart'?' is-active':'')}
      aria-label={totalCartUnits>0?`Shopping bag (${totalCartUnits} items)`:'Shopping bag'}
      aria-expanded={cartDrawerOpen}
      onClick={()=>{
       setSearchDropdownOpen(false);
       if(buyerPage==='cart'){
        window.scrollTo({top:0,behavior:'smooth'});
       }else{
        setCartDrawerOpen(true);
       }
      }}
     >
      <span className="sf-app-nav-icon-wrap">
       <ShoppingBag size={20} strokeWidth={2}/>
       {totalCartUnits>0&&<span className="sf-app-nav-badge sf-num">{totalCartUnits>99?'99+':totalCartUnits}</span>}
      </span>
     </button>
     <button
      type="button"
      className={'sf-app-nav-item'+((isBuyerAccountRoute||buyerPage==='buyer-login'||buyerPage==='buyer-signup')&&!cartDrawerOpen?' is-active':'')}
      aria-label={buyerCustomer?'My account':'Sign in'}
      aria-current={isBuyerAccountRoute&&!cartDrawerOpen?'page':undefined}
      onClick={()=>{
       setCartDrawerOpen(false);
       setBuyerReturnPage('account');
       navigateBuyerPage(buyerCustomer?'account':'buyer-login');
      }}
     >
      <UserRound size={20} strokeWidth={2}/>
     </button>
    </nav>
   )}
  </main>
 );
}
function AppRoutes() {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const lowerPath = path.toLowerCase();
  const hostname = window.location.hostname.toLowerCase();
  useEffect(() => {
    const privateRoute = hostname.startsWith("adm.") || ["auth", "king", "login", "signup", "reset-password", "dashboard", "whatsapp-campaigns"].includes(lowerPath) || lowerPath.startsWith("dashboard/") || lowerPath.startsWith("king/");
    if (privateRoute) {
      document.title = lowerPath === "auth" || lowerPath === "login" || lowerPath === "signup" ? "Seller sign in | KINGSLEY COLLECTION" : lowerPath === "reset-password" ? "Reset password | KINGSLEY COLLECTION" : lowerPath === "whatsapp-campaigns" ? "WhatsApp Campaign Studio | KINGSLEY COLLECTION" : "Seller dashboard | KINGSLEY COLLECTION";
      let robots = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
      if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); }
      robots.content = "noindex,follow";
      document.head.querySelector('link[rel="canonical"]')?.remove();
    }
  }, [lowerPath, hostname]);
  if (lowerPath === 'whatsapp-campaigns') return <Deferred><WhatsAppCampaignStudio standalone /></Deferred>;
  if (lowerPath === 'auth' || lowerPath === 'login' || lowerPath === 'signup') return <Deferred><AuthPage initial="login" /></Deferred>;
  if (lowerPath === 'reset-password') return <Deferred><AuthPage initial="reset" /></Deferred>;
  if (lowerPath === 'king' || lowerPath.startsWith('king/') || lowerPath === 'dashboard' || lowerPath.startsWith('dashboard/')) {
    const prefix = lowerPath.startsWith('king/') ? 'king/' : 'dashboard/';
    const dashboardSubpath = lowerPath === 'king' || lowerPath === 'dashboard' ? '' : path.slice(prefix.length);
    const dashboardSubLower = dashboardSubpath.toLowerCase();
    const isReportRoute = dashboardSubLower === 'reports' || dashboardSubLower.startsWith('reports/');
    const isSubscriptionRoute = dashboardSubLower.startsWith('subscriptions/');
    return <Deferred><SellerDashboard initialOrderNumber={dashboardSubpath&&!isReportRoute&&!isSubscriptionRoute?decodeURIComponent(dashboardSubpath):''} initialSubscriptionCheckoutPlanId={dashboardSubLower.startsWith('subscriptions/checkout/')?decodeURIComponent(dashboardSubpath.slice('subscriptions/checkout/'.length)):''} /></Deferred>;
  }
  if (hostname.startsWith('adm.')) {
    if (lowerPath === 'login' || lowerPath === 'signup' || lowerPath === 'auth') return <Deferred><AuthPage initial="login" /></Deferred>;
    if (lowerPath === 'reset-password') return <Deferred><AuthPage initial="reset" /></Deferred>;
    return <Deferred><SellerDashboard initialOrderNumber={lowerPath.startsWith("dashboard/")&&!lowerPath.startsWith("dashboard/subscriptions/")&&!lowerPath.startsWith("dashboard/reports/")?decodeURIComponent(path.slice("dashboard/".length)):''} initialSubscriptionCheckoutPlanId={lowerPath.startsWith("dashboard/subscriptions/checkout/")?decodeURIComponent(path.slice("dashboard/subscriptions/checkout/".length)):''} /></Deferred>;
  }
  const storeBuyerPath = lowerPath === 'kingsley' ? '' : lowerPath.startsWith('kingsley/') ? path.slice('kingsley/'.length) : path;
  return <MerchantStore slug="kingsley" initialBuyerPage={storeBuyerPath || 'store'} />;
}
export default function App() {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  const hostname = window.location.hostname.toLowerCase();
  const sellerOrAuthRoute = hostname.startsWith('adm.') || path === 'auth' || path === 'king' || path.startsWith('king/') || path === 'dashboard' || path.startsWith('dashboard/') || path === 'login' || path === 'signup' || path === 'reset-password' || path === 'whatsapp-campaigns';
  return (
    <>
      <AppRoutes />
      {!sellerOrAuthRoute && <FloatingAssistant />}
      <OfflineIndicator />
    </>
  );
}