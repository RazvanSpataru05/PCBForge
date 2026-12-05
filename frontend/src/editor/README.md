# Editorul de PCB — cum funcționează

Documentul explică logica geometrică a editorului. Codul nu are comentarii; explicațiile sunt aici.

Fișiere implicate:

| Fișier | Rol |
|---|---|
| `placementGeometry.js` | Toată matematica: contur, coliziuni, limitele plăcii |
| `BoardCanvas.jsx` | Scena 3D: verifică „fantoma” înainte de plasare și decide ce se colorează cu roșu |
| `EditorPage.jsx` | Calculează problemele pentru toată placa și blochează salvarea când există |
| `../components/GhostLayer.jsx` | Componenta care urmărește mouse-ul (albă = OK, roșie = interzis) |
| `../components/PlacedLayer.jsx` | Componentele deja plasate, cu evidențiere roșie sau verde (selecție) |
| `BoardScene.jsx` | Placa (formă, mască, contur), grila, axele și liniile de cotă |
| `Rulers.jsx` | Riglele de sus și din stânga, indicatorul cursorului și etichetele cotelor |
| `boardModel.js` | Limitele dimensiunii plăcii (10–500 mm, pas 0.5) și presetările |
| `../components/FootprintView.jsx` | Desenul unui footprint: corp dreptunghiular sau rotund, pad-uri |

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
- **Încadrarea**: la deschidere și la schimbarea dimensiunii, camera încadrează placa plus toate piesele (inclusiv cele ieșite din placă), cu 14 mm margine.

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

Verificarea pentru toată placa e necesară pentru că o versiune salvată mai demult (sau o placă micșorată) poate conține deja componente suprapuse sau ieșite din placă. Plasarea nouă nu le poate produce, dar datele vechi da.

## 7. Ce suprapuneri vor fi permise

Regula de mai sus se aplică doar **componentelor** (care stau toate pe stratul de sus). Elementele care urmează vor avea reguli proprii:

- **Trasee**: pot trece unele peste altele dacă sunt pe straturi diferite (top/bottom). Pe același strat se ating doar dacă aparțin aceleiași rețele (net).
- **Via-uri**: leagă straturile. Nu pot fi puse peste un pad SMD sau prea aproape de un alt via.
- **Text (silkscreen)**: poate trece peste trasee, dar nu peste pad-uri.

Secțiunile pentru acestea vor fi adăugate aici odată cu implementarea.

## 8. Limitări cunoscute

- Verificarea se face doar în browser. Serverul validează rotația (multiplu de 15), `instanceId` unic și componente existente, dar **nu** și geometria. Un client modificat ar putea salva componente suprapuse.
- Courtyard-ul e un dreptunghi, deci pentru componente rotunde sau în formă de L e puțin mai mare decât forma reală. Pentru un editor de proiect e o aproximare acceptabilă.
