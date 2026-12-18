# Historie změn

## 0.31.7 (2026-12-16)

- Autentizované plánování trasy přes Mapy.com se stávajícím serverovým klíčem a limity požadavků.

## 0.31.6 (2026-12-06)

- Volitelná korekce výšky modelem Mapy.com; výslovný souhlas, původní data zachována, omezené dávky a bezpečný návrat při chybě.

- Opravena kontrola identity sestaveného Core a startu konzumenta; očekávaná verze z NPM metadat ověřených proti info.xml, regresní test identity a kontrola API korekce výšky (2026-12-12).

- Doplněna kontrola dvojjazyčné dokumentace Tracks a odkazy mezi překlady.

## 0.31.5 (2026-12-06)

- Samostatná časová řada FIT, nativní statistiky snímačů a příznaky hranic pauz časovače.

## 0.31.4 (2026-12-06)

- Nativní souhrn jedné validní FIT session: datum, doba časovače, vzdálenost, převýšení a kalorie. Původní GPS statistiky a API beze změny.

## 0.31.3 (2026-12-06)

- Omezený lokální ZIP import GPX/FIT přes `tracks.archiveFiles(blob)`, kontrola CRC32, bez zápisu na disk.

## 0.31.2 (2026-12-06)

- Omezená obnova nedokončeného FIT s platným CRC hlavičky, bez ověření datového CRC; originál zachován.


## 0.31.1 (2026-12-06)

- Vlastní FIT dekodér a automatický výběr GPX/FIT podle přípony; dostupné údaje ze snímačů. Dosavadní GPX API zachováno.

## 0.31.0 (2026-12-06)

- Přidáno vlastní zpracování GPX a analýza po segmentech jako doplňkové API `Core.tracks`. Bez nových závislostí a změny DB.


## 0.30.2

- Přidat původní logo testerky Kytky do plné i omezené karty O aplikaci se společným stylem log. Zachovat vlastní kredity aplikací a API v1.

## 0.30.1

- Sjednotit odkazy na katalogový obrázek v obou README s metadaty App Store; zachovat publikovaný náhled i grafiku.
- Aktualizovat vývojovou závislost `ws` na 8.23.1 (CVE-2026-140009) a vyžadovat explicitní npm audit před vydáním.
- Zachovat Core API v1 a existující data.

## 0.30.0

- Lokalizace mapových ovládacích prvků, nastavení cache, statistik a chyb map a polohy ve všech jedenácti jazycích.
- Oprava prohozených lokalizovaných textů nadpisu About a omezené karty; překlad výchozích tlačítek dialogů.
- Zachování API Core v1 a stávajících dat.

## 0.20.10

- Zpřehledněny společné formuláře a nastavení mapové cache, včetně úzkých pracovních ploch a skrytých akcí správce. Doplněny volitelné tematické sekce nastavení.
- Doplněna metadata App Store ve všech jedenácti podporovaných jazycích. Zachováno rozhraní About a veřejné vývojářské podklady.

## 0.20.9

- Ovládání viditelnosti zmizelo z karty O aplikaci. Každá aplikace může nastavit a obnovit své vlastní pravidlo.

## 0.20.8

- Z karty O aplikaci odstraněna volba viditelnosti konfiguračních informací. Uložení a obnovení výchozí hodnoty mění jen viditelnost karty.

## 0.20.7

- Jméno vydavatele odkazuje na repozitáře HaCeSOFT a logo na hacesoft.cz v plné i omezené kartě. Přejmenován popisek viditelnosti konfiguračních informací.

## 0.20.6

- Loga v kartě O aplikaci mají vlastní třetí sloupec tabulky.

## 0.20.5

- Instalátor vypisuje kroky průběžně a na konci zobrazí verzi, velikost a dobu instalace. Ruční instalace nasazuje a ověřuje také přibalená loga.
- Loga v kartě O aplikaci jsou zarovnaná ve stejném sloupci a na výšku uprostřed řádku.

## 0.20.4

- Loga vydavatele a Core jsou součástí skriptu karty O aplikaci. Loga v informačních řádcích se zobrazují za textem.

## 0.20.3

- V otevřené kartě O aplikaci omezené správcem se zobrazují jen vydavatel a výchozí poděkování za testování. Ve starších Žlutých lístečcích je skryté původní tlačítko kontroly aktualizací.

## 0.20.2

- Zobrazení obou přibalených log v okně O aplikaci přes směrování Nextcloudu, lepší kontrast ikony aplikace a sjednocení názvu na HaCeSOFT.

## 0.20.1

- Sdílený vizuální editor může použít ovládání pro Markdown, ověřit obsah před přijetím změny a zobrazit obrázek z adresy dodané aplikací.

## 0.20.0

- Přidán volitelný vizuální editor s vizuálním režimem, HTML zdrojem a náhledem.
- Doplněno formátování, zarovnání, odkazy, upravitelné tabulky, úkoly a režim bohatého titulku.
- Sjednocen výběr emoji pro Markdown a vizuální editor, včetně nedávných voleb.
- Zachováno rozhraní Markdown editoru používané Home Wiki. Vizuální editor načítá samostatný soubor až na vyžádání.

## 0.19.1

- Vyhledávání a změny sdílení respektují pravidla Nextcloudu. Výpisy seznamů a míst vycházejí z příslušných oprávnění a zápisy při souběhu používají společný zámek vlastníka.
- Požadavky nastavení zůstávají na serveru Nextcloudu a uložené hodnoty mají omezenou velikost.
- Omezeny velikosti a rozměry mapových odpovědí, počty stažení na účet i počet souborových zámků mezipaměti.
- Zabezpečeny dočasné cesty instalátoru a aktualizován Vite.
- Sjednocena dvojjazyčná dokumentace GitHubu a přidána příručka bezpečnosti.

## 0.19.0

- Sjednoceno okno O aplikaci se skutečnými verzemi z Nextcloudu, původními ikonami aplikace a Core, vydavatelem HaCeSoft a poděkováním Kytka.
- Přidáno globální nastavení viditelnosti okna a technických informací pro správce, se serverovou autorizací, ochranou CSRF a nezávislými výchozími hodnotami.
- Odstraněna githubová kontrola verzí a zachovány kompatibilní odpovědi pro aplikace používající kontrakt v1.
- Doplněno jedenáct jazyků, přibalené logo HaCeSoft a podpora volitelného loga testování a dvojjazyčná dokumentace k napojení.

## 0.18.8

### Změněno
- Doplněn dvojjazyčný seznam existujících aplikací Hacesoft využívajících Core, s odkazy na GitHub GridSight a Žlutých lístečků a samostatným odkazem na Playground.
- Upřesněno, že tyto aplikace zatím nejsou v Nextcloud App Store a budou přibývat postupně.
- U velkého náhledu katalogu použit již zveřejněný obrázek funkční na kartě aplikace.
- Aktualizována verze a vývojářská dokumentace.
- Bez změny veřejného API, databáze nebo chování aplikace.

## 0.18.7

### Přidáno
- Veřejný náhledový obrázek a menší náhled pro kartu v Nextcloud App Store.
- Metadata obrázku (`screenshot` a `small-thumbnail`).

### Změněno
- Žádné změny veřejného API, databáze, ukládání dat ani běhového chování.
- Původní ikona nainstalované aplikace zůstává beze změny.

## 0.18.6

### Přidáno
- Vlastní ikona aplikace HC Shared App Core ve formátu SVG.
- Český a anglický popis pro App Store, odkazy na dokumentaci a metadata projektu.
- Veřejné poznámky k vydání v instalačním archivu.

### Změněno
- Sjednocena veřejná dokumentace a balení nové prezentace.
- Bez změny veřejného API, databázového schématu a uživatelských dat.

## 0.18.5 – 2026-10-18

### Změněno
- První veřejné vydání stávajícího sdíleného jádra aplikací.
