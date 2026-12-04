# Independence Day "Sweet" Mode (15 Aug) — Admin Controlled

Naya festive layer add karna hai, poori website par, jo admin panel se real-time on/off ho. Baaki kuch bhi touch nahi hoga.

## User side (poori website — public pages + dashboard)

1. **Waving Indian flag** — screenshot me yellow box se marked jagah par (dashboard header ke top-center) ek realistic tiranga jo hawa me lehrata hai. Cloth-jaisa physics feel (soft wave + slight sag + shadow), pure CSS/canvas animation, koi heavy 3D library nahi.
2. **Falling flowers** — poore screen par halke, dheere girte phool/petals (saffron-white-green tones), overlay ke roop me, clicks/scroll ko block nahi karega (pointer-events off), mobile par kam count taaki phone slow na ho.
3. **Background song** — admin ka uploaded song user ki pehli activity (mouse move / click / touch / key) par automatically play hoga (browser autoplay rules ke liye ye zaruri hai), loop me, low volume. Ek chhota mute/unmute button bhi rahega taaki user ko force na lage.
4. Sab kuch sirf tab dikhega jab admin ne enable kiya ho. Admin toggle karte hi **real-time** (Supabase realtime) sab open tabs par turant apply hoga — refresh ki zarurat nahi.

## Admin side

Notification page par PAN Finder / Support ke saath ek naya tab: **"Sweet"**. Us tab me:

- **Flag** — enable / disable toggle
- **Flowers** — enable / disable toggle
- **Song** — enable / disable toggle
- **Song upload** — ek hi active song. Naya upload karne par purana replace. Player preview ke saath.
- **Song delete** — SweetAlert2 confirm ke baad file Supabase Storage se **permanently** delete + setting clear.
- Har action par wahi normal SweetAlert2 confirmation/success popup jo baaki tabs me use hota hai.

## Technical notes

- **DB**: `app_settings` me naye keys — `sweet_flag_enabled`, `sweet_flowers_enabled`, `sweet_song_enabled`, `sweet_song_url`, `sweet_version`. Existing pattern follow karke `get_sweet_settings()` (public/authenticated read), `admin_get_sweet_settings()`, `admin_set_sweet_flag/flowers/song_enabled()`, `admin_set_sweet_song(url)` security-definer RPCs. `app_settings` ki read policy me ye keys add.
- **Storage**: naya bucket `sweet-audio` (public read, sirf admin write) song ke liye; delete par object bhi remove.
- **Server fns**: `src/lib/notification.functions.ts` me `getSweetSettings` (user read; public pages ke liye anon-safe path), `src/lib/admin.functions.ts` me admin get/set fns.
- **Naye UI files**: `src/components/sweet/WavingFlag.tsx`, `FlowerRain.tsx`, `SweetAudio.tsx`, aur ek `SweetLayer.tsx` jo settings fetch + realtime subscribe karke teeno render karega. Ye layer `src/routes/__root.tsx` me ek jagah mount hoga (poori website), flag ka position dashboard header par fixed-top-center.
- **Existing files me minimal edit**: `__root.tsx` (SweetLayer mount), `dashboard.notification.tsx` (naya "Sweet" tab), `admin.functions.ts` + `notification.functions.ts` (naye fns). Payment, wallet, PAN find, gateway, routes, RLS of other tables — kuch nahi chhua jayega.
- Delivery ke baad exact changed-files list confirmation ke saath dunga.
