# IELTS Lokal Hazırlıq App-i — Dizayn

Tarix: 2026-12-11
Status: qaralama (təsdiq gözləyir)

## 1. Məqsəd və niyə

IELTS-ə hazırlaşan, pullu platformalara büdcəsi çatmayan tələbələr üçün pulsuz,
açıq mənbəli desktop app. Tələbə kompüter əsaslı (computer-delivered) IELTS
imtahanının interfeysini real şəkildə simulyasiya edə bilməlidir ki, imtahan
günü ekran ona yad gəlməsin. App lokal işləyir; məzmun (testlər) ayrıca repodan
yüklənir və müəllif (layihə sahibi) tərəfindən daim yenilənir.

## 2. Hədəflər

- **Bölmələr:** Listening, Reading, Writing. (Speaking yoxdur.)
- **İki rejim:**
  - **Practice mode** — bölmə və ya ayrıca hissə (part/passage) seçilir; taymer
    istəyə bağlıdır və dayandırıla bilər; audio dayandırılıb geri çəkilə bilər;
    cavablar dərhal yoxlanır; düzgün cavab, izah (varsa) və transkript (varsa)
    göstərilir.
  - **Real exam mode** — tam test ardıcıllıqla: Listening → Reading → Writing.
    Ciddi taymerlər, audio yalnız bir dəfə səslənir, dayandırmaq/geri çəkmək
    yoxdur, vaxt bitəndə avtomatik təhvil, nəticələr yalnız sonda.
- **1:1 imtahan interfeysi** (computer-delivered IELTS-in davranışı və düzülüşü):
  - Yuxarı panel: namizəd sahəsi, qalan vaxt, audio səs səviyyəsi (Listening).
  - Reading: bölünmüş ekran — solda mətn, sağda suallar, sürüşdürülə bilən
    ayırıcı.
  - Aşağı panel: sual naviqatoru (nömrəli düymələr, cavablanmış/cavablanmamış
    vəziyyəti, "review üçün işarələ"), part keçidləri, irəli/geri.
  - Mətndə highlight və qeyd (notes) əlavə etmə.
  - Ayarlar: şrift ölçüsü, kontrast (rəsmi imtahandakı kimi).
  - Writing: söz sayğacı, Task 1 / Task 2 keçidi, kopyala-yapışdır davranışı
    imtahandakı kimi.
  - Listening real exam-da: hissələr arası oxuma vaxtı və sonda cavabları
    yoxlamaq üçün 2 dəqiqə (computer-delivered formatına uyğun).
- **Sual tipləri:** multiple choice (tək/çox seçim), True/False/Not Given,
  Yes/No/Not Given, matching (headings, information, features, sentence
  endings), form/note/table/flow-chart/summary/sentence completion (boşluq
  doldurma və söz bankından seçim/drag-drop), map/plan/diagram labelling,
  short answer.
- **Academic və General Training** — hər test metadatada növünü bildirir;
  Reading band cədvəli və Writing Task 1 tipi buna görə seçilir.
- **Qiymətləndirmə:**
  - Listening/Reading: avtomatik; xam bal /40 → band (ictimai yayımlanmış
    təxmini çevirmə cədvəlləri; Academic və GT Reading üçün ayrı cədvəl).
    Cavab yoxlaması: böyük/kiçik hərfə həssas deyil, artıq boşluqlar
    nəzərə alınmır, testdə göstərilən alternativ cavablar qəbul edilir, söz
    limiti ("NO MORE THAN TWO WORDS") pozulursa səhv sayılır.
  - Writing: istifadəçinin öz **Gemini API açarı** ilə. App esseni ictimai IELTS
    band descriptor meyarları ilə (Task Achievement/Response, Coherence &
    Cohesion, Lexical Resource, Grammatical Range & Accuracy) qiymətləndirib
    meyar üzrə band + ümumi band + konkret rəy qaytarır. Açar yoxdursa,
    Writing yenə işləyir, sadəcə qiymətləndirmə olmur (nümunə cavab varsa
    göstərilir). Açarın necə alınacağı README-də və app daxilində izah olunur.
- **Tarixçə və irəliləyiş:** keçmiş cəhdlər, bölmə üzrə bandlar, zamanla
  qrafik, səhv cavabları yenidən nəzərdən keçirmə.
- **Dizayn keyfiyyəti:** "Apple-style" — təmiz, havadar, səlis; bütün keçidlər
  və animasiyalar 60fps (ProMotion ekranlarda 120Hz), yalnız transform/opacity
  ilə, layout-u titrətmədən. İmtahan ekranları isə rəsmi interfeysə sadiq qalır
  (animasiya orada minimal və imtahan hissini pozmamalıdır). App-in qalan
  hissəsi (ana səhifə, test seçimi, nəticələr, tarixçə) — premium, axıcı.
  Rəng palitrası IELTS-ə xas qırmızı/ağ/tünd boz tonlarında.
- **Platformalar:** macOS (Apple Silicon və Intel) və Windows 10/11.

## 3. Hədəf olmayanlar (non-goals)

- Speaking bölməsi.
- Hesablar, server, bulud sinxronizasiyası, istifadəçi məlumatlarının toplanması.
- App daxilində test redaktoru (v1-də yox; testlər sənədləşdirilmiş JSON
  formatında hazırlanır, yoxlama skripti ilə validasiya olunur).
- Linux paketi (v1-də yox; Electron sonradan asanlıqla əlavə edir).
- Mobil versiya.

## 4. Anti-hədəflər (texniki işləsə belə uğursuzluq sayılar)

- Animasiyaların donması/qırılması, "ucuz" görünən interfeys.
- İstifadəçidən terminal, Node.js və ya hər hansı texniki addım tələb etmək.
- İmtahan ekranının rəsmi formatdan fərqlənməsi (tələbə imtahanda
  çaşmamalıdır).
- İstifadəçinin məlumatlarının Gemini-dən (və yalnız istifadəçi qiymətləndirmə
  istəyəndə) başqa yerə getməsi.
- Rəsmi IELTS loqolarından/brendindən istifadə edib özünü rəsmi məhsul kimi
  göstərmək. App-də və README-də "IELTS, British Council, IDP və Cambridge ilə
  əlaqəsi yoxdur" qeydi olur.

## 5. Məhdudiyyətlər

- Açıq mənbə (lisenziya: MIT — builder-in seçimi, dəyişdirilə bilər).
- Kod imzalanmayacaq (Apple Developer $99/il, Windows sertifikatı pulludur).
  Nəticə: macOS ilk açılışda "unidentified developer" xəbərdarlığı, Windows-da
  SmartScreen xəbərdarlığı göstərir. README-də addım-addım necə açmaq izah
  olunur. Sonradan imza əlavə etmək mümkün olmalıdır.
- macOS-da imzasız app üçün avtomatik yeniləmə (Squirrel.Mac) işləmir; macOS-da
  app yeniləməsi "yeni versiya var → yüklə" bildirişi ilə olur. Windows-da
  avtomatik yeniləmə işləyir. Məzmun yeniləməsi isə hər iki platformada tam
  işləyir (bu, app yeniləməsindən asılı deyil).
- Məzmun (testlər, audio) app kodu ilə eyni repoda **olmur** — ayrıca məzmun
  reposundadır. App kodunun reposunda yalnız 1–2 orijinal nümunə test olur.
- Gemini pulsuz limiti məhduddur; app limit xətasını aydın mesajla göstərir.

## 6. Yanaşmalar

| Yanaşma | Üstünlük | Çatışmazlıq |
|---|---|---|
| **Electron (seçildi)** | Mac+Windows-da eyni görünüş, iki kliklə quraşdırma, böyük ekosistem, sahibin dəstəkləməsi asan | ~100 MB quraşdırma faylı |
| Tauri | Kiçik fayl (~10 MB) | Rust tələb edir; Windows/macOS-da fərqli webview-lar → animasiya və render fərqləri |
| Lokal veb app (`npm start`) | Ən sadə qurulum | İstifadəçidən Node.js və terminal tələb edir — hədəf auditoriya üçün yararsız |

Sahib Electron-u seçdi: istifadəçi üçün ən asan, sahib üçün dəstəkləməsi rahat.

## 7. Sahibin qərarları

- Speaking-siz üç bölmə.
- Practice və Real exam rejimləri.
- 1:1 imtahan interfeysi, IELTS rəngləri, Apple-style axıcı dizayn.
- Writing qiymətləndirməsi istifadəçinin pulsuz Gemini API açarı ilə.
- Electron, macOS + Windows.
- Məzmunu sahib özü hazırlayıb məzmun reposuna yükləyəcək; app onu oradan
  yeniləyəcək.

## 8. Arxitektura (builder üçün təklif)

- **Stack:** Electron + Vite + React + TypeScript. Animasiyalar: Framer Motion
  (motion). Stil: CSS Modules və ya Tailwind — builder-in seçimi, amma dizayn
  tokenləri (rəng, radius, kölgə, spring parametrləri) bir yerdə olsun.
- **Proseslər:** main process — fayl sistemi, məzmun yükləmə, Gemini çağırışı,
  açarın saxlanması (Electron `safeStorage` ilə şifrələnmiş); renderer — UI;
  əlaqə `contextBridge`/preload ilə, `nodeIntegration` söndürülmüş.
- **Lokal məlumat:** `app.getPath('userData')` altında:
  - `content/` — yüklənmiş testlər (hər test öz qovluğunda).
  - `attempts/` — cəhdlər, cavablar, ballar (JSON).
  - `settings.json`.
- **Məzmun formatı:**
  - Məzmun reposunun kökündə `manifest.json`: format versiyası, test siyahısı
    (id, ad, növ Academic/GT, bölmələr, versiya, ölçü, fayl yolu/arxiv URL-i).
  - Hər test: `test.json` (bölmələr → part/passage → sual qrupları → suallar,
    düzgün cavablar və alternativlər, söz limitləri, izahlar, transkript) +
    `audio/*.mp3` + `images/*` (map/diagram, Writing Task 1 qrafikləri).
  - JSON Schema ilə təsvir olunur; repoda validasiya skripti
    (`npm run validate-content`) və format sənədi olur.
- **Məzmun yeniləməsi:** Ayarlarda məzmun mənbəyinin URL-i (default: sahibin
  məzmun reposu; dəyişdirilə bilər — repo bağlansa, istifadəçi yeni mənbə yaza
  bilər). "Testləri yenilə" → `manifest.json` yüklənir → yeni/dəyişmiş testlər
  göstərilir → seçilənlər yüklənir, keşlənir, oflayn işləyir. Lokal qovluqdan
  idxal da mümkündür (internetsiz paylaşım üçün).
- **App yeniləməsi:** electron-builder + GitHub Releases; Windows-da
  electron-updater, macOS-da yeni versiya bildirişi.
- **Build/CI:** GitHub Actions — tag push olunanda macOS (universal `.dmg`) və
  Windows (NSIS `.exe`) build edib Release-ə yükləyir.
- **Testlər:** cavab yoxlama məntiqi, band çevirmə, məzmun validasiyası,
  taymer/rejim vəziyyət maşını üçün unit testlər; əsas axınlar üçün Playwright
  (Electron) ilə bir neçə e2e test.

## 9. Əlavə qərarlar (Claude-un qərarları, sahib düzəldə bilər)

- **Məzmun formatının sahibi:** `test.json` sxemini plan mərhələsində Claude
  layihələndirir; sahib məzmunu bu formatda hazırlayır. Sxem versiyalanır
  (`formatVersion`), app dəstəkləmədiyi versiyanı aydın mesajla rədd edir.
- **"1:1" istinad:** British Council / IELTS-in ictimai pulsuz computer-delivered
  familiarisation (sınaq) testlərinin interfeysi. Highlight-lar annotasiya modeli
  ilə saxlanır (mətn ofsetləri), part keçidlərində və review zamanı itmir.
- **Real exam rejimi** yalnız üç bölməsi də olan testlər üçün aktivdir; qismən
  testlər yalnız Practice-də görünür.
- **Taymerlər (real exam):** Listening — audio müddəti + 2 dəq yoxlama;
  Reading — 60 dəq; Writing — 60 dəq; bölmələr arası fasilə yoxdur (sahə
  arası "növbəti bölməyə keç" ekranı var). Vaxt bitəndə cavablar, o cümlədən
  Writing mətni, avtomatik təhvil verilir.
- **Davamlı saxlama və bərpa:** cəhdin vəziyyəti hər cavab dəyişəndə diskə
  yazılır. App bağlansa/çöksə, növbəti açılışda "davam et" təklif olunur;
  Listening real exam-da audio cari part-ın əvvəlindən yox, qaldığı yerdən
  davam edir, taymer app bağlı olduğu müddətdə dayanır.
- **Gemini:** çağırış yalnız main process-də; açar renderer-ə heç vaxt
  ötürülmür. Göndərilən: tapşırıq mətni, Task 1 şəkli (multimodal) və
  istifadəçinin mətni. Açar əlavə edilərkən bir dəfə nəyin göndərildiyi izah
  olunur; hər dəfə "Qiymətləndir" düyməsini basmaq razılıq sayılır. Model adı
  ayarlarda dəyişdirilə bilər (default — cari pulsuz Flash modeli).
- **Məzmun mənbəyi:** ictimai repo, sadə HTTPS (GitHub raw / release asset),
  token yoxdur. `manifest.json` hər fayl üçün SHA-256 hash saxlayır, app
  yükləmədən sonra yoxlayır. Məzmun etibarsız giriş sayılır: renderer-də HTML
  kimi işlənmir, mətn/markdown kimi təhlükəsiz render olunur.
- **Bal hesablaması:** Practice-də part/passage üzrə yalnız xam bal (x/13
  kimi); band yalnız tam bölmə üçün. Writing Gemini-siz qalırsa, ümumi band
  "Writing qiymətləndirilməyib" qeydi ilə L+R əsasında göstərilmir — yalnız
  bölmə bandları göstərilir.

## 10. Mərhələlər (sahib təsdiqlədi)

Hər mərhələ ayrıca plan alır və sonunda işləyən, sınana bilən nəticə verir.

1. **Əsas + Reading:** Electron/React skeleti, dizayn sistemi və animasiyalar,
   məzmun formatı (sxem + validator), məzmunun repodan yenilənməsi, Reading
   (practice + real exam), Reading sual tipləri.
2. **Listening:** audio pleyer, bir dəfə səslənmə, Listening sual tipləri
   (map/plan labelling daxil).
3. **Writing + Gemini:** redaktor, söz sayğacı, açarın saxlanması,
   qiymətləndirmə.
4. **Tamamlama:** tarixçə və qrafiklər, tam real exam axını (L→R→W),
   Mac/Windows build, CI, app yeniləməsi.

Repolar: kod — `<owner>/ielts-app`, məzmun — `<owner>/ielts-content`
(adlar hələ dəqiqləşməyib; konfiqurasiyada bir yerdə saxlanır, asan dəyişir).

## 11. Builder-ə qalanlar

- Dəqiq piksel ölçüləri, ikonlar, şriftlər (rəsmi interfeysə yaxın sistem
  şriftləri), komponent strukturu.
- Gemini model adı və prompt mətni (cari pulsuz model; cavab strukturlaşdırılmış
  JSON olmalıdır).
- Band çevirmə cədvəllərinin dəqiq dəyərləri (ictimai mənbələrdən).
- Lisenziya seçimi, app-in adı (sahib sonra qərar verə bilər; "IELTS" sözü
  adda tək və brend kimi istifadə olunmamalıdır).
