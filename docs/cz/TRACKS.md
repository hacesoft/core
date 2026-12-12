# GPX — společné API Core 0.31.0

[English version](../en/TRACKS.md)

`window.HcSharedAppCore.tracks` rozšiřuje API v1 bez změny jeho existujících členů. Jde o nezávislou implementaci HaCeSOFT s využitím standardního DOMParser a sférického výpočtu vzdálenosti.

- `parse(sXml)` → pole tras `{name, segments}`; segment je pole bodů `{lat, lon, ele, time}`; souřadnice jsou stupně, výška metry, čas milisekundy UTC. Neznámé údaje jsou `null`. Podporuje `trk/trkseg/trkpt` a `rte/rtept`, GPX 1.0/1.1 a soubory bez namespace. Waypointy nejsou trasami.
- `distance(oA,oB)` → metry; sférická aproximace WGS84.
- `analyze(oTrack)` → vzdálenost, součet kladných a záporných výškových rozdílů, minimum, maximum, trvání v sekundách, počet bodů a profil s kumulativní vzdáleností. Mezery mezi segmenty se nepřemosťují. Výškové rozdíly nejsou filtrovány proti šumu GPS. Doba trvání je součet dostupných nezáporných časových intervalů, nikoli doba pohybu; při neúplných datech jde o dílčí statistiku.
- `sample(aPoints,nLimit)` → rovnoměrný vzorek s krajními body, bez úpravy původního pole. Není zárukou geometrické chyby.
- `maxBytes` = 8 MiB, `maxPoints` = 100 000 na soubor. Chyby: `GPX_INVALID`, `GPX_EMPTY`, `GPX_LIMIT`. DTD a deklarace entit se odmítají. Žádné síťové volání, ukládání ani DB.

Příklad: `const aTracks = window.HcSharedAppCore.tracks.parse(sXml); const oStats = window.HcSharedAppCore.tracks.analyze(aTracks[0]);`

## FIT (0.31.1)

`parseFit(oBuffer)` a `parseFile(oFile,sName)` podporují FIT i GPX. FIT: jedna datová část, CRC, obě endian varianty, komprimovaný čas; neznámá a vývojářská pole se přeskakují. GPS body mohou obsahovat speed (m/s), heartRate, cadence, power (W), temperature (°C), recordedDistance (m); chybějící údaje null. Souhrny session/lap a aktivity bez GPS nejsou zatím podporovány. Specifikace: https://developer.garmin.com/fit/protocol/ .


### Obnova nedokončeného FIT
Pouze 14b hlavička s délkou 0xfffffff0 a odpovídajícím CRC, první datová zpráva File ID Activity, úplné záznamy až do konce a nejméně dva GPS body. Bez závěrečného CRC není integrita ani úplnost dat ověřena. Originál se nemění. Ostatní neplatné soubory jsou odmítnuty.


`tracks.archiveFiles(blob)` je asynchronní iterátor položek `{name, file}` nebo `{name, error}` pro ZIP s GPX/FIT. Kontroluje centrální a lokální hlavičky, hranice, CRC32 a bezpečné cesty. Limity: 32 MiB archivu, 512 členů, 64 podporovaných souborů, 24 MiB rozbalených dat a 8 MiB na člena. Vnořené ZIP, ZIP64 a šifrované GPX/FIT nejsou podporovány. Bez síťových požadavků.


### FIT souhrn (0.31.4)
`Track.summary` je volitelný objekt pro validní FIT obsahující přesně jednu zprávu session (18). `start` UTC ms, `duration` doba časovače v s, `elapsed` uplynulý čas v s, `distance` v m, `gain` a `loss` v m, `calories` kcal. Chybějící nebo neplatné pole je null. Obnovený FIT a více session souhrn nemají; původní `tracks.analyze` je beze změny. Vychází z veřejné specifikace Garmin FIT: https://developer.garmin.com/fit/file-types/activity/ .


### Přerušení záznamu (Core 0.31.5 / Navigation 1.1.10)
FIT vzorky mají volitelnou příznakovou hodnotu `timerBreakBefore` na hranicích zaznamenané pauzy časovače. Výchozí graf FIT spojuje skutečné sousední vzorky; chybějící měření zůstávají mezerou. Volba Zobrazit přerušení záznamu zvýrazní hranice pauzy, změny dostupnosti GPS polohy, segmentů a odhadnuté časové mezery (více než 15 s a více než pětinásobek mediánu kladných rozestupů vzorků). Nejde o důkaz zastavení či ztráty signálu. Grafy ani výpočty nemění originál, trasu nebo souhrn přístroje.


### Korekce výšky
Výchozí stav je vypnuto. V detailu trasy lze aktivovat výškový model Mapy.com (přenos GPS souřadnic a spotřeba kreditů). Core používá serverový klíč, autentizovaný POST `/api/v1/maps/elevation`, dávky do 128 bodů, limit 8192 různých souřadnic na trasu a sdílený Redis limiter. Korekce je pouze v paměti stránky, bez trvalé cache, změny originálu a dalších metrik. Výška bez GPS je neznámá; při neúplném modelu korekce selže celá. Převýšení je součet rozdílů uvnitř GPS segmentů, bez dodatečného vyhlazení. Výška terénu nemusí odpovídat mostům a tunelům. Zdroj: https://developer.mapy.com/rest-api-mapy-cz/function/elevation-api/ .
