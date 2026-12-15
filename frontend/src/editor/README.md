# Editorul de PCB — cum funcționează

Documentul explică logica geometrică a editorului. Codul nu are comentarii; explicațiile sunt aici.

Fișiere implicate:

| Fișier | Rol |
|---|---|
| `logic/placementGeometry.js` | Toată matematica: contur, coliziuni, limitele plăcii |
| `canvas/BoardCanvas.jsx` | Scena 3D: verifică „fantoma” înainte de plasare și decide ce se colorează cu roșu |
| `EditorPage.jsx` | Calculează problemele pentru toată placa și blochează salvarea când există |
| `canvas/GhostLayer.jsx` | Componenta care urmărește mouse-ul (albă = OK, roșie = interzis) |
| `canvas/PlacedLayer.jsx` | Componentele deja plasate, cu evidențiere roșie sau verde (selecție) |
| `canvas/BoardScene.jsx` | Placa (formă, mască, contur), grila, axele și liniile de cotă |
| `canvas/Rulers.jsx` | Riglele de sus și din stânga, indicatorul cursorului și etichetele cotelor |
| `logic/boardModel.js` | Limitele dimensiunii plăcii (10–500 mm, pas 0.5) și presetările |
| `logic/partArt.js` | Desenul realist al fiecărei piese, văzută de sus, într-un `<canvas>` 2D |
| `canvas/PartArt.jsx` | Pune desenul ca textură pe placă; eticheta designatorului (`SilkLabel`) |
| `logic/designators.js` | Numerotarea automată a pieselor (R1, C1, U1…) |
| `../shared/useFontReady.js` | Așteaptă fontul JetBrains Mono înainte de a desena text pe canvas |
| `logic/bom.js` | Calculul BOM-ului: piese grupate, cantități, designatori, totaluri |
| `panels/BomReceipt.jsx` | Panoul „Bill of materials”, desenat ca un bon |
| `logic/layers.js` | Straturile (Top, Inner 1, Inner 2, Bottom, silkscreen), culorile, grosimile, tipurile de via |
| `logic/routingGeometry.js` | Pad-urile pe placă, rutarea la 45°, rețelele (net-uri), distanțele și verificarea regulilor |
| `logic/routingStyle.js` | Culoarea și înălțimea (z) fiecărui strat, geometria unui traseu |
| `canvas/RoutingLayer.jsx` | Desenează traseele, via-urile și textele; selecție și tragere |
| `canvas/RoutingTool.jsx` | Uneltele Traces, Vias și Text: previzualizare, click-uri, taste |
| `panels/RoutingInspector.jsx` | Setările uneltelor și proprietățile elementului selectat |
| `panels/LayersPanel.jsx` | Lista de straturi: strat activ și vizibilitate |
| `modals/LayerReduceModal.jsx` | Confirmarea la trecerea de la 4 la 2 straturi |
| `canvas/PreviewCapture.jsx` | Captura plăcii pentru imaginea de previzualizare a șablonului |
| `../profile/EditTemplateModal.jsx` | Fereastra de editare din Profile: detalii, vizibilitate, ștergere versiuni și șablon |
| `logic/footprints.js` | Geometria fiecărui footprint (corp și pad-uri, în mm), după numele din baza de date |
| `backend/Data/Scripts/AddDevBoardsAndFixFootprints.sql` | Plăcile de dezvoltare, modulele și corecturile de footprint din catalog |

---

## 0. Placa și sistemul de axe

- **Originea** `(0, 0)` e colțul din stânga-jos al plăcii; X crește spre dreapta, Y în sus. E marcată cu un cerc verde.
- **Grila**: linii la 1 mm (vizibile doar când zoom-ul e de cel puțin 4 px/mm, altfel ar deveni o pată) și linii mai groase la 10 mm. Axele X și Y trec prin origine. Grila se întinde de 1.5 ori dimensiunea plăcii în fiecare direcție.
- **Placa** e o formă cu colțuri rotunjite de 1 mm (`THREE.Shape` + `ShapeGeometry`). Culoarea măștii de lipire e verde, iar peste ea e o textură de zgomot generată o singură dată, într-un canvas 128×128. Coordonatele UV ale formei sunt chiar milimetri, deci textura se repetă la fiecare 24 mm indiferent de dimensiunea plăcii.
- **Conturul galben** este stratul Edge Cuts: linia pe care fabricantul taie placa.
- **Cotele** sunt sub placă și în stânga ei, la 6 mm distanță, cu liniuțe oblice la capete (stil desen tehnic).
- **Riglele** sunt două `<canvas>` 2D, nu obiecte din scenă. În fiecare cadru, `ViewReporter` citește poziția camerei, zoom-ul și dimensiunea vederii. Dacă s-a schimbat ceva, sau dacă s-a mișcat cursorul, redesenează riglele. Transformarea folosită este `ecran_x = (x − camera_x) · zoom + lățime/2` (pe Y semnul e inversat). Pasul gradațiilor se alege automat din 0.5, 1, 2, 5, 10… mm, ca etichetele să fie la cel puțin 56 px una de alta. Zona plăcii e mai deschisă pe riglă, iar poziția cursorului e o linie verde.
- **Etichetele cotelor** („100.00 mm”) sunt elemente HTML poziționate cu aceeași transformare, ca textul să rămână clar la orice zoom.
- **Dimensiunea plăcii** se schimbă din panoul Board. Valoarea se rotunjește la 0.5 mm și se limitează la 10–500 mm (backend-ul acceptă 1–500). Dacă placa se micșorează și unele piese rămân în afară, ele devin roșii și salvarea e blocată, ca la plasare.
- **Încadrarea**: la deschidere și la schimbarea dimensiunii **plăcii**, camera încadrează placa plus toate piesele (inclusiv cele ieșite din placă), cu 14 mm margine. `FitToBoard` ține minte pentru ce dimensiune a încadrat ultima dată (`fittedRef`) și nu mai repetă încadrarea când se schimbă doar mărimea canvas-ului. Așa zoom-ul și poziția rămân cum le-ai lăsat când schimbi unealta sau redimensionezi fereastra. Încadrarea așteaptă ca `OrbitControls` să existe, pentru că altfel ținta controalelor ar rămâne în (0, 0) și camera ar privi oblic.
- **Biblioteca de componente** e un panou suprapus peste marginea stângă a canvas-ului (`position: absolute`), nu o coloană din grid. Deschiderea sau închiderea ei nu schimbă mărimea canvas-ului, deci scena nu se redimensionează și nu „sare”. La încadrare, `coveredLeft` măsoară cât din canvas acoperă panoul, iar placa e centrată în zona rămasă vizibilă. Pe ecrane sub 900 px biblioteca rămâne în flux, deasupra canvas-ului, iar editorul trece pe o singură coloană. Pragul era 760 px, dar pe o tabletă în portret (768 px) biblioteca acoperea jumătate din canvas.

## 1. Sistemul de coordonate

- Placa ocupă dreptunghiul `[0, width] × [0, height]`, în milimetri.
- O componentă plasată are `x`, `y` (centrul) și `rotation` în grade.
- Rotația se schimbă cu rotița mouse-ului, în pași de 15°, între −90° și +90°.
- În scenă grupul e rotit cu `-rotation`, deci rotația pozitivă e în sensul acelor de ceasornic. Geometria folosește același unghi negativ, ca desenul și calculul să coincidă.
- În footprint, `y`-ul pad-urilor e inversat (`-pad.y`), la fel ca la randare.

## 2. Courtyard (zona ocupată de o componentă)

Pentru fiecare componentă se calculează un **courtyard**: cel mai mic dreptunghi care cuprinde corpul și toate pad-urile, plus o margine de **0.25 mm** pe fiecare latură (`COURTYARD_MARGIN`).

Marginea există pentru că în realitate două componente lipite una de alta nu pot fi lipite sau asamblate. Termenul și valoarea vin din practica de proiectare PCB (standardul IPC-7351).

`courtyardOf(footprint)` întoarce centrul (`cx`, `cy`, care nu e mereu în originea corpului dacă pad-urile ies asimetric) și dimensiunile (`w`, `h`).

## 3. Conturul pe placă

`outlineOf(placement, footprint)` ia cele 4 colțuri ale courtyard-ului, le rotește cu unghiul componentei și le translatează în poziția de pe placă. Rezultatul e un dreptunghi orientat (poate fi înclinat), dat ca 4 puncte.

`buildOutlines` face asta pentru toate componentele plasate și reține și cutia aliniată la axe (`bounds`) a fiecărui contur, folosită ca test rapid.

## 4. Detectarea suprapunerilor (SAT)

Două dreptunghiuri rotite nu se pot compara doar prin min/max pe X și Y. Se folosește **Separating Axis Theorem**:

> Două poligoane convexe **nu** se intersectează dacă și numai dacă există o axă pe care proiecțiile lor nu se suprapun.

Pentru dreptunghiuri, axele candidate sunt normalele laturilor (2 de la fiecare, 4 în total după eliminarea duplicatelor). Pentru fiecare axă:

1. Se proiectează toate colțurile fiecărui dreptunghi pe axă și se obține un interval `[min, max]`.
2. Dacă intervalele nu se suprapun, componentele sunt separate și algoritmul se oprește.

Dacă pe nicio axă nu există separare, componentele se suprapun.

Detalii:
- **Atingerea e permisă.** Dacă două courtyard-uri doar se ating pe o latură, nu se consideră suprapunere. Comparațiile folosesc o toleranță `EPSILON = 1e-6`, ca erorile de rotunjire să nu dea fals pozitive.
- **Test rapid înainte de SAT.** Întâi se compară cutiile aliniate la axe (`boundsOverlap`). Dacă nici acestea nu se ating, SAT nu mai rulează. Exemplu verificat: două componente rotite la 45° pot avea cutiile suprapuse fără să se atingă de fapt; testul rapid trece, iar SAT le declară corect separate.

## 5. Limitele plăcii

`insideBoard` cere ca **toate cele 4 colțuri** ale conturului să fie în `[0, width] × [0, height]`. Fiind un dreptunghi convex, dacă toate colțurile sunt pe placă, tot conturul e pe placă.

## 6. Ce se întâmplă în interfață

**La mutarea fantomei** (`BoardCanvas` → `checkPlacement`):
- se calculează conturul fantomei în poziția și rotația curentă;
- se caută componentele cu care se suprapune (`conflicts`) și se verifică dacă iese de pe placă (`outside`);
- dacă e invalidă, fantoma devine roșie și semitransparentă, iar componentele lovite se colorează cu roșu;
- conturul courtyard-ului e desenat mereu în jurul fantomei, ca utilizatorul să vadă marginea de 0.25 mm.

**La click**: `handlePlace` reface verificarea. Dacă poziția e invalidă, click-ul nu face nimic.

**Pentru toată placa** (`EditorPage` → `findPlacementProblems`):
- compară fiecare pereche de componente (o singură dată, `i < j`) și verifică fiecare componentă față de margini;
- toate componentele cu probleme sunt marcate cu roșu;
- butonul **Save / Create template** e dezactivat și apare un mesaj cu numărul de componente problematice.

**Mutarea unei componente plasate** (`BoardCanvas` → `handleDragStart` / `handleDrop`, `EditorPage` → `handleMove`):
- apeși pe o componentă și tragi. Componenta se selectează și urmărește mouse-ul, păstrând distanța față de punctul unde ai apucat-o. Poziția se aliniază la grila de 0.5 mm;
- în timpul tragerii, rotița mouse-ului o rotește în pași de 15° (în loc să facă zoom);
- verificarea e aceeași ca la plasare, dar componenta mutată e exclusă din listă, ca să nu se ciocnească cu ea însăși. Dacă poziția e invalidă, devine roșie, la fel și componentele lovite;
- la eliberarea butonului, `handleMove` din `EditorPage` mai verifică o dată și salvează poziția doar dacă e validă. Altfel componenta revine unde era;
- din tastatură, cu o componentă selectată: săgețile o mută cu 0.5 mm (cu Shift, 5 mm), `R` / `Shift+R` o rotește cu ±15°. Mutările invalide sunt ignorate, deci săgețile se opresc la margine sau lângă altă componentă;
- tragerea e dezactivată cât timp e aleasă o componentă din bibliotecă, ca să nu se confunde cu plasarea.

Toate mutările trec prin `handleMove`, deci regula de validare există într-un singur loc.

**Click dreapta** oriunde pe canvas (`handleStageContextMenu` din `BoardCanvas`) te întoarce la starea „nimic ales”:
- cu unealta Traces, Vias sau Text activă, iese din unealtă (ca un click pe același buton din bara din stânga). Traseul în curs de desenare se anulează cu toate colțurile lui (un traseu se salvează abia când îl termini); traseele terminate înainte rămân;
- cu o componentă aleasă din bibliotecă, o deselectează (fantoma dispare);
- cu o componentă, un traseu, un via sau un text selectat pe placă, îl deselectează. Același efect îl au click-ul pe o zonă goală și `Esc`.

Tragerea cu butonul drept mută camera, deci se deselectează doar dacă mouse-ul s-a mișcat cel mult 4 px între apăsare și eliberare (`RIGHT_CLICK_SLOP_PX`). Meniul contextual al browserului e oprit pe canvas.

Verificarea pentru toată placa e necesară pentru că o versiune salvată mai demult (sau o placă micșorată) poate conține deja componente suprapuse sau ieșite din placă. Plasarea nouă nu le poate produce, dar datele vechi da.

## 7. Straturi

- Placa are **2 sau 4 straturi de cupru**, alese din panoul Board și salvate cu versiunea. Ordinea de sus în jos: Top, Inner 1, Inner 2, Bottom. Pe lângă ele există silkscreen (textul alb) pe Top și pe Bottom.
- **Stratul activ** e cel pe care desenezi. Se alege din panoul Layers sau cu tastele 1–4 (numerotarea urmează lista: pe 2 straturi, 2 = Bottom).
- Fiecare strat are culoarea lui. Stratul activ e desenat cu culoarea plină și deasupra celorlalte; celelalte au culoarea amestecată cu verdele plăcii (60%). Amestecul e calculat, nu e transparență: traseele care se suprapun nu creează pete mai închise.
- **Ordinea pe axa Z** (camera privește de sus): placa 0, piesele 0.5, straturile inactive 0.60–0.63, stratul activ 0.66, via-urile 0.68, silkscreen 0.69–0.70, previzualizarea 0.9.
- Pad-urile SMD există doar pe Top. Pad-urile cu gaură (THT, au `drill`) există pe toate straturile.
- **2 → 4** se face direct: straturile interioare apar goale, iar via-urile through le traversează deja.
- **4 → 2**: dacă straturile interioare sunt goale, trecerea se face direct. Altfel `findInnerLayerItems` (din `routingGeometry.js`) strânge trei liste, iar `LayerReduceModal` cere confirmare și arată câte elemente din fiecare se vor șterge:
  1. via-urile blind și buried, adică orice via cu un capăt pe Inner 1/Inner 2;
  2. traseele de pe Inner 1/Inner 2;
  3. traseele de pe Top/Bottom care încep sau se termină într-unul din via-urile de la punctul 1. Fără via, ar rămâne cu un capăt care nu duce nicăieri, deci se șterg și ele.

  La confirmare se șterg toate, iar traseele care se agățau de un traseu șters (ancoră de tip `trace`) rămân, dar cu capătul liber, la fel ca la ștergerea manuală. Piesele, via-urile through și textul nu sunt atinse. **Cancel** sau `Esc` lasă placa pe 4 straturi. Schimbarea nu ajunge pe server până la Save.
- Cât timp fereastra e deschisă, scurtăturile editorului (Delete, săgeți, 1–4) sunt oprite, ca să nu modifice placa din spatele ei.
- Serverul verifică oricum straturile (`BoardDataService`), deci o placă de 2 straturi cu elemente pe Inner 1/2 nu poate fi salvată nici ocolind fereastra.

## 8. Trasee

**Rutarea la 45°** (`route45`). Între ultimul punct fixat și cursor se desenează cel mult două segmente: unul drept (orizontal sau vertical) și unul la 45°. Exemplu: de la (0, 0) la (10, 4) rezultă (0, 0) → (6, 0) → (10, 4); primul segment acoperă diferența dintre |dx| și |dy|, al doilea e diagonala. Tasta `/` inversează ordinea (întâi diagonala). Dacă cursorul e exact pe orizontală, verticală sau diagonală, rămâne un singur segment. Rezultatul: orice traseu are doar unghiuri de 0°, 45°, 90°, 135°.

**Desenarea:**
1. Click pe un **pad, via sau traseu** de pe stratul activ: acesta devine începutul (ancora de start). În altă parte, click-ul nu face nimic.
2. Fiecare click fixează colțurile până la cursor. Cursorul se aliniază la grila de 0.5 mm; când e deasupra unui pad sau via, se aliniază la centrul acestuia (apare un inel verde).
3. Click pe un alt pad/via/traseu termină traseul acolo (ancora de final). Dublu-click termină în locul curent, fără ancoră.
4. Backspace șterge ultimul colț, Esc anulează traseul.
5. Punctele se simplifică (`simplifyPath`): se elimină punctele duplicate și cele aflate pe aceeași linie cu vecinii.

**Ancore.** Un traseu ține minte de ce e legat la capete: `{ type: 'pad', part, pad }`, `{ type: 'via', id }` sau `{ type: 'trace', id }`. La fiecare randare, `resolveTraces` mută capătul legat de un pad sau via în poziția actuală a acestuia. Așa funcționează „ultimul segment se întinde”: când muți o piesă sau un via, capătul traseului îl urmează. Celelalte colțuri rămân pe loc, deci doar ultimul segment poate ieși din 45°. Dacă ștergi piesa sau via-ul, ancora devine `null` și capătul rămâne liber.

**Grosimea:** 0.15 / 0.25 / 0.4 / 0.6 / 1.0 mm, aleasă înainte de desen și modificabilă după, din panoul Trace. Tot de acolo traseul poate fi mutat pe alt strat.

**Desenul.** Un traseu e o singură geometrie: un dreptunghi pentru fiecare segment și un cerc în fiecare punct (capetele și colțurile rotunjite), unite cu `mergeGeometries`. Raza cercurilor e jumătate din grosime, deci forma e exact cea folosită la verificarea distanțelor.

## 9. Rețele (net-uri) și clearance

Componentele nu au o schemă electrică, deci rețelele se **deduc din legături**: două elemente sunt în aceeași rețea dacă un traseu le leagă (prin ancorele lui).

- `buildNets` folosește **union-find**. Fiecare pad, traseu și via e un nod. Pentru fiecare traseu se unesc nodul traseului cu nodurile ancorelor de la capete. Pad → traseu → via → traseu → pad ajung toate în același grup.
- Geometric, fiecare element de cupru e un „miez” plus o rază:
  - segment de traseu: segmentul, raza = grosime/2;
  - via: punctul central, raza = diametru/2;
  - pad dreptunghiular: cele 4 colțuri (rotite cu piesa), raza 0; pad rotund: centrul, raza = diametrul/2.
- Distanța dintre două elemente = distanța dintre miezuri − razele (`coreDistance`). Distanța dintre miezuri e 0 dacă se intersectează (segmente care se taie sau un punct în interiorul poligonului), altfel cea mai mică distanță punct–segment.
- **Regula:** două elemente care au un strat comun și sunt în **rețele diferite** trebuie să fie la cel puțin **0.2 mm** (`CLEARANCE`). Elementele din aceeași rețea se pot atinge și suprapune.
- Perechile pad–pad nu se verifică: distanța dintre pad-urile unei piese e dată de footprint, iar între piese se ocupă deja courtyard-ul.
- Ca la piese, se folosește întâi un test rapid cu cutii aliniate la axe (mărite cu 0.2 mm) și abia apoi calculul exact.

**În timpul desenării** previzualizarea e verificată față de toate elementele de pe stratul ei, cu excepția rețelei de start și a rețelei peste care se află cursorul (dacă termini acolo, cele două rețele se unesc). Dacă e roșie, click-ul nu fixează nimic.

**Pentru toată placa** (`findRoutingProblems`) se verifică toate perechile, marginile plăcii (traseul cu grosimea lui, via-ul cu diametrul lui trebuie să încapă) și straturile inexistente. Elementele cu probleme devin roșii, apare „N routing issues” în bară și salvarea e blocată.

## 10. Via-uri

- Un via leagă două straturi, `from` și `to`, și ocupă toate straturile dintre ele (`layerSpan`).
- **Tipul se deduce** din straturi (`viaType`): Top ↔ Bottom = **through**, un strat exterior ↔ unul interior = **blind**, Inner 1 ↔ Inner 2 = **buried**. Pe 2 straturi există doar through.
- **Dimensiuni:** Standard 0.6 mm cu gaură de 0.3 mm, Small 0.45 / 0.2, Power 1.0 / 0.5.
- **Unealta Vias:** alegi tipul și dimensiunea în panou, apoi click pe placă. Dacă dai click lângă capătul liber al unui traseu (pe un strat pe care via-ul îl atinge), via-ul se pune exact acolo și traseul primește ancora spre el.
- **Din traseu:** în timpul desenării, tastele 1–4 pun un via în punctul curent (de tipul dedus din cele două straturi), închid traseul în via și pornesc unul nou pe stratul ales. Dacă încă n-ai desenat nimic și începutul e un pad THT sau un via care ajunge pe stratul ales, se schimbă doar stratul, fără via nou.
- Culori: through gri, blind auriu, buried mov; gaura e neagră.
- Un via se poate trage cu mouse-ul sau muta cu săgețile; traseele legate de el îl urmează.

## 11. Text (silkscreen)

- Textul are conținut (max 64 caractere), înălțime (0.8–3 mm din presetări), rotație (pași de 15°) și o față: Top sau Bottom. Pe Bottom e desenat **oglindit**, pentru că e citit privind placa de dedesubt.
- Se desenează ca o textură: textul e scris o dată într-un `<canvas>` 2D cu JetBrains Mono și pus pe un dreptunghi. Fontul are lățimea fixă de 0.6 din înălțime, deci dreptunghiul are exact `caractere × 0.6 × înălțime` pe `înălțime` (`textBoxSize`). Același dreptunghi e folosit la verificări.
- **Reguli** (`textFits`): dreptunghiul rotit trebuie să fie pe placă și să nu atingă pad-uri sau via-uri de pe fața lui (vopseaua nu se pune peste cupru expus). Peste trasee e permis, ca în realitate.
- **Textele nu se pot suprapune** dacă sunt pe aceeași față. Dreptunghiurile rotite sunt comparate cu același test SAT ca la componente (`outlinesOverlap`); atingerea pe o latură e permisă. Un text pe Top și unul pe Bottom pot sta în același loc, pentru că sunt tipărite pe fețe diferite. La plasare, fantoma devine roșie și click-ul nu pune nimic. Un text mutat sau modificat din inspector (conținut, mărime, rotație) peste altul devine roșu și blochează salvarea, ca orice problemă de rutare.
- Unealta Text: scrii conținutul în panou, rotița rotește, click plasează. După plasare, textul se selectează cu click, se trage cu mouse-ul, săgețile îl mută și `R` îl rotește.

## 12. Salvarea

Versiunea salvată conține, pe lângă dimensiuni și piese: `board.layers`, `traces`, `vias`, `texts`. Traseele se trimit deja rezolvate (capetele în pozițiile actuale ale pad-urilor). Versiunile vechi, fără aceste câmpuri, se deschid ca plăci cu 2 straturi și fără trasee.

Serverul verifică formatul, nu geometria: straturile există pe placă, via-ul leagă două straturi diferite și gaura e mai mică decât pad-ul, id-urile sunt unice, ancorele trimit la piese/via-uri/trasee existente, valorile sunt în limite.

## 13. Imaginea de previzualizare

După fiecare salvare a **ultimei** versiuni (creare, versiune nouă sau suprascrierea ultimei), editorul face o captură a plăcii și o trimite la `PUT /api/templates/{id}/preview`.

Ștergerea ultimei versiuni reface și ea preview-ul. După ștergere, editorul deschide versiunea care a devenit ultima și așteaptă câteva cadre (`requestAnimationFrame`) ca scena să fie desenată și `captureRef` să fie setat. Abia apoi face captura și o trimite, prin efectul care urmărește `previewAfterDelete` în `EditorPage.jsx`. Efectul pornește doar după ce lista de versiuni nu mai conține versiunea ștearsă, ca să nu captureze placa veche dintr-o randare intermediară. Dacă ștergi ultima versiune în timp ce te uiți la alta, fereastra de confirmare spune că editorul se va muta pe versiunea anterioară.

Captura nu e o poză a ecranului. `PreviewCapture.jsx` randează din nou scena cu o cameră ortografică proprie, centrată pe placă, cu 2 mm de margine, într-un `WebGLRenderTarget` din memorie. Așa imaginea nu depinde de zoom-ul, panoramarea sau mărimea ferestrei. Rezoluția e fixă: 10 px pe mm, cel mult 1200 px pe latura mare. Pixelii citiți din GPU vin de jos în sus, deci rândurile se inversează înainte de a construi PNG-ul.

Rezoluția fixă contează pentru blur. Serverul aplică un blur gaussian cu σ = 12 px, care la 10 px/mm înseamnă aproximativ 1,2 mm pe placă, indiferent de mărimea ei. La această valoare se mai văd conturul plăcii, culorile și pozițiile pieselor mari, dar nu pinii, pad-urile, traseele sau textul. Cine se uită la preview nu poate copia placa.

Blur-ul se face **pe server**, nu în browser. Un client modificat ar putea trimite o imagine clară, dar serverul o blurează oricum.

### Cum decurge blurarea pe server

Biblioteca folosită e **SkiaSharp** (licență MIT), varianta .NET a Skia, motorul grafic din Chrome și Android. Pe serverul Linux mai e nevoie de pachetul `SkiaSharp.NativeAssets.Linux.NoDependencies`, care conține partea nativă a bibliotecii. Am ales-o în locul ImageSharp, care cere licență comercială în versiunile fără vulnerabilități cunoscute.

Pașii, în `ImageService.SaveTemplatePreviewAsync`:

1. **Validare și decodare.** PNG-ul primit e verificat (mărime, extensie, conținut real, cel mult 40 de megapixeli) și decodat într-un `SKBitmap`, adică un tablou de pixeli RGBA în memorie.
2. **Suprafața de desen.** Se creează un `SKSurface` gol, de aceeași mărime, pe care se va desena rezultatul.
3. **Filtrul.** Un `SKPaint` primește un `SKImageFilter.CreateBlur(12, 12)`. Blur-ul gaussian înlocuiește fiecare pixel cu o medie ponderată a vecinilor: cei apropiați contează mult, cei depărtați puțin. σ = 12 px înseamnă că aproape toată ponderea vine dintr-o rază de ~36 px (3σ), adică ~3,6 mm pe placă. Un pad de 0,5 mm se „topește” în culoarea plăcii, dar un corp de piesă de 5 mm rămâne vizibil ca pată.
4. **Marginile.** `SKShaderTileMode.Clamp` spune ce se întâmplă la marginea imaginii, unde nu există vecini: se repetă ultimul pixel. Fără el, marginile s-ar estompa spre transparent și ar apărea un chenar negru după conversia în JPG.
5. **Desenarea.** Bitmap-ul e desenat pe suprafață prin pensula cu blur. Rezultatul e luat ca `SKImage` (`Snapshot`).
6. **Salvarea.** Imaginea e encodată ca **JPG cu calitate 80** (o imagine blurată nu are detalii fine, deci JPG-ul e mult mai mic decât PNG-ul) și scrisă în `App_Data/uploads/previews/<guid>.jpg`. Re-encodarea elimină și metadatele sau datele ascunse în fișierul original.

După salvare, `UpdateTemplateService.UpdatePreviewAsync` pune calea nouă în `templates.preview_image_path` și abia apoi șterge fișierul vechi. Imaginea e servită de `GET /api/images/previews/<guid>.jpg`.

### Versiunile și ștergerea din pagina Profile

Creionul de pe cardul șablonului (`TemplateCard.jsx`) deschide `EditTemplateModal.jsx`. De acolo se pot schimba numele, descrierea și vizibilitatea, se pot șterge versiuni și se poate șterge tot șablonul.

- **Ștergerea unei versiuni** e permisă doar pentru versiunile mai vechi. Ultima versiune nu se poate șterge din Profile, pentru că preview-ul trebuie refăcut din placa versiunii anterioare, iar captura se face numai în editor (mai sus). Butonul e dezactivat și trimite la editor. Nici singura versiune rămasă nu se poate șterge.
- **Ștergerea șablonului** cere scrierea exactă a numelui. Serverul (`DELETE /api/templates/{id}`) verifică proprietarul și refuză cu 409 dacă șablonul a fost cumpărat vreodată. `TemplateRepository.DeleteAsync` șterge versiunile, prețurile și șablonul într-o singură tranzacție. Fișierul de preview e șters de pe disc abia după ce tranzacția a reușit, ca să nu rămână un șablon fără imagine dacă baza de date refuză ștergerea.

Valoarea σ = 12 a fost aleasă comparând σ = 0, 8, 12 și 18 pe o placă reală: la 8 se mai disting traseele, la 18 nu se mai recunosc nici piesele.

## 14. Catalogul de componente și footprint-urile

**Cum se leagă.** Tabela `components` ține doar numele piesei și **numele** footprint-ului (de exemplu `"TQFP-32"`). Geometria e în `footprints.js`, în obiectul `FOOTPRINTS`, cu cheia egală cu acel nume. Coordonatele sunt în mm, față de centrul corpului, cu `y` în jos. Un pad cu `drill` e THT și există pe toate straturile de cupru. Fără `drill`, pad-ul e SMD și stă doar pe Top. Un nume necunoscut cade pe un footprint implicit cu 2 pad-uri și apare un avertisment în consolă.

**O componentă nouă** cere două lucruri: o intrare în `FOOTPRINTS` (dacă footprint-ul nu există deja) și un rând în `components`, adăugat printr-un script SQL în `backend/Data/Scripts/`.

**Generatoare.** Majoritatea footprint-urilor sunt construite din câteva funcții:

| Funcție | Ce produce | Exemple |
|---|---|---|
| `twoPad`, `twoHole` | 2 pad-uri SMD sau THT | 0603, DO-35 |
| `dual`, `dip` | două rânduri de pini, numerotate pe rând stânga–dreapta | SOIC-8, DIP-8 |
| `quad` | 4 laturi, opțional pad central (`ep`) | TQFP-32, QFN-56 |
| `header` | grilă de pini la 2.54 mm | HEADER-2x20 |
| `pinModule` | două rânduri lungi de pini, numerotate în sens invers acelor (stânga de sus în jos, dreapta de jos în sus), ca la plăcile reale | Arduino Nano, Pico, ESP32 DevKitC |
| `shield` | pinii și găurile de prindere date în inch, cu originea în colțul stânga-jos al plăcii, ca în desenele oficiale Arduino | Uno, Mega |
| `castellated` | pad-uri pe marginile stânga, jos și dreapta, plus pad-ul GND central | ESP32-WROOM-32 |
| `headerAt` | unul sau mai multe rânduri scurte de pini, la capătul unui modul | HC-05, NRF24L01 |

**Plăcile de dezvoltare** (categoria *Development Board*) se montează pe pini: footprint-ul are găurile pentru pinii plăcii și conturul ei, iar placa stă înfiptă în PCB. La Uno și Mega e invers: PCB-ul devine un shield, cu header-ele și găurile de prindere aliniate cu placa Arduino. Găurile de prindere sunt fără cupru (`drill` egal cu diametrul).

**Precizie.** Distanțele dintre rânduri și pasul de 2.54 mm sunt cele standard. Pozițiile pinilor de la Mega (header-ul 14–21 și header-ul dublu) sunt aproximate din desenul plăcii. Înainte de fabricație, verifică-le pe o placă reală sau în desenul oficial.

## 15. Desenul realist al pieselor

**Ideea.** Fiecare piesă e pictată o singură dată într-un `<canvas>` 2D (`paintPart` din `partArt.js`) și folosită ca textură pe un dreptunghi plat. Desenul e în mm: contextul e scalat (16–96 px/mm, maximum 1536 px pe latură), deci funcțiile de desen lucrează direct cu coordonatele din `footprints.js`.

**Aspectul.** `lookOf(component)` alege stilul după footprint, tip și nume: rezistor 0603 cu cod (`103`), condensator ceramic bej, electrolitic cu dungă, IC negru cu picioare argintii și punct pentru pinul 1, DIP cu crestătură, TO-220 cu tab metalic, header-e, conectori, module (ESP32 cu antenă), plăci de dezvoltare colorate (Nano albastru, Pico verde, NodeMCU negru) și shield-urile Uno/Mega. Pad-urile sunt aurii (ENIG), găurile negre.

**Cache.** Textura se ține într-un `Map` după id-ul componentei, footprint și starea fontului. O piesă plasată de 50 de ori se pictează o singură dată.

**Ordinea pe axa z.** Desenul stă la `ART_Z = 0.3` peste grupul pieselor, adică deasupra traseelor, cum arată o placă reală. Dreptunghiul invizibil pentru click rămâne jos (+0.05), așa că un click pe un traseu are în continuare prioritate.

**Modul de rutare.** Cât timp e activă unealta Traces, Vias sau Text, desenul scade la 35% opacitate și peste el apare o a doua textură doar cu pad-urile. Se vede unde se leagă traseul, fără ca piesa să acopere cuprul.

**Fantoma.** Folosește același desen, la 75% opacitate, colorat roșu când plasarea e interzisă.

**Designatorii** nu se salvează. Se calculează la fiecare desenare, în ordinea plasării, cu prefixul tipului: R (rezistor), C, L, U (IC, senzor, optocuplor), D, Q, Y (cristal), J (conector, header, USB), LED, K (releu), SW, A (placă de dezvoltare), M (modul) și X pentru tipuri necunoscute. Ștergerea unei piese renumerotează restul.

## 16. BOM (lista de materiale)

**Ce arată.** Butonul **BOM** din bara editorului deschide un panou cu un bon: fiecare componentă de pe placă, cantitatea, prețul pe bucată, totalul pe rând și totalul general, în EUR.

Bonul e un `<table>` HTML, pentru că un BOM e prin natura lui un tabel: coloanele sunt Item, Qty, Unit și EUR. Antetul e în `<thead>`, fiecare componentă e un rând din `<tbody>`, cu numele ca `<th scope="row">`, iar totalurile (Parts, Lines, Total EUR) sunt în `<tfoot>`. `<caption>` e ascuns vizual, dar citit de cititoarele de ecran. Aspectul de bon vine doar din CSS: fără linii de grilă, cu font monospace și marginea zimțată.

Panoul se închide singur când selectezi pe placă o piesă, un traseu, un via sau un text, ca să rămână vizibile proprietățile elementului selectat.

Pe desktop bonul e un panou suprapus peste marginea dreaptă a canvas-ului. Sub 900 px, unde editorul are o singură coloană și se derulează vertical, bonul ar fi apărut sub canvas, în afara ecranului. Acolo devine un panou fix care urcă de jos (cel mult 75% din înălțime, cu derulare proprie), deci se vede imediat după apăsarea butonului.

**De unde vin datele.** BOM-ul se calculează în browser (`buildBom` din `bom.js`), din piesele aflate în acel moment în editor, deci include și modificările nesalvate. Prețul pe bucată vine de la `/api/components`, câmpul `price`: prețul cu cea mai recentă dată `valid_from` care nu e în viitor. Nu se salvează nicăieri: vechea tabelă `bom_items` a fost ștearsă (`backend/Data/Scripts/DropBomItems.sql`), pentru că BOM-ul se calculează mereu din placă.

**Calculul.**
- Piesele se grupează după componentă: 3 LED-uri identice fac un singur rând, `3 × 0.05 = 0.15`.
- Sumele se calculează în cenți (numere întregi), ca să nu apară erori de rotunjire.
- Designatorii vin din aceeași funcție ca etichetele de pe placă (`assignDesignators`). Numerele consecutive se comprimă: `R1, R2, R4, R5, R6` devine `R1, R2, R4–R6`.
- Rândurile sunt ordonate după prefix (A, C, D, J, LED, Q, R, U…), apoi după nume.
- O componentă fără preț apare cu `n/a` și nu intră în total; bonul spune câte astfel de rânduri există.

**Cine îl vede.** Oricine are șablonul deschis în editor. Un șablon salvat se încarcă prin endpoint-ul de versiuni, care acceptă doar autorul și utilizatorii care l-au cumpărat (`GetReadableTemplateAsync` din `TemplateVersionService`). Cine nu a cumpărat șablonul nu îl poate deschide, deci nu îi vede nici BOM-ul.

## 17. Teste

Logica pură a editorului (fără React și fără three.js) are teste cu Vitest. Se rulează cu `npm test` din `frontend/`.

| Fișier | Ce verifică |
|---|---|
| [placementGeometry.test.js](placementGeometry.test.js) | grila de 0.5 mm, limita de ±90°, courtyard-ul, SAT (suprapunere reală, atingere pe muchie care nu e conflict, piesă rotită care stă în colțul liber), piese ieșite de pe placă |
| [routingGeometry.test.js](routingGeometry.test.js) | `route45`, `simplifyPath`, clearance între rețele diferite, aceeași rețea permisă, straturi diferite permise, straturi interioare pe 2 straturi, text peste via, `hitAnchor` pe via/pad/traseu, ce se șterge la trecerea de la 4 la 2 straturi |
| [boardData.test.js](boardData.test.js) | designatori, BOM grupat cu intervale (`R1–R3`), totaluri în cenți, dimensiunea plăcii, tipurile de via, validarea imaginii înainte de upload |

Testele pentru validarea făcută de server (`BoardDataService`) sunt în proiectul [tests/PCBForge.Tests](../../../tests/PCBForge.Tests).

## 18. Limitări cunoscute

- Verificările geometrice (suprapuneri, clearance) se fac doar în browser. Serverul validează formatul, dar **nu** și geometria. Un client modificat ar putea salva componente suprapuse sau trasee prea apropiate.
- Courtyard-ul e un dreptunghi, deci pentru componente rotunde sau în formă de L e puțin mai mare decât forma reală. Pentru un editor de proiect e o aproximare acceptabilă.
- Rețelele sunt deduse doar din legăturile desenate. Fără o schemă electrică, editorul nu poate ști că două pad-uri *ar trebui* legate; poate doar să împiedice legăturile accidentale (scurtcircuite).
- Clearance-ul față de marginea plăcii e 0: cuprul poate atinge conturul. Fabricile cer de obicei 0.3 mm.
- Pe plăcile reale de 4 straturi, Inner 1 și Inner 2 sunt de obicei planuri întregi de cupru (masă și alimentare), nu trasee. Editorul nu are încă planuri de cupru, așa că straturile interioare sunt folosite ca straturi obișnuite de rutare.
