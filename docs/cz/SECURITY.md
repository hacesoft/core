**Česky** · [English](../en/SECURITY.md)

# Bezpečnost a oprávnění

## Core a navazující aplikace

Core odvozuje osobní nastavení, oblíbená místa a oprávnění z přihlášeného účtu Nextcloudu. Seznamy jsou oddělené podle jmenného prostoru a vlastníka. Přístup získává vlastník nebo příjemce sdílení, ať už jako uživatel, nebo člen skupiny. Sdílení seznamu se může dědit do podseznamů stejného vlastníka. Samostatné nasdílení místa zpřístupní právě toto místo. Soukromý seznam a ostatní místa si zachovávají vlastní pravidla přístupu. Sdílení spravuje vlastník. Jmenný prostor označuje data konkrétní služby. Navazující aplikace musí přístup ke svým datům kontrolovat ve vlastním API.

Core používá vyhledávání spolupracovníků přímo z Nextcloudu a respektuje jeho nastavení viditelnosti adresáře. Při vytvoření či změně sdílení ověřuje pravidla serveru. Stávající sdílení platí, dokud je vlastník neodebere. Správci Nextcloudu mohou měnit globální viditelnost About a konfiguraci map. Základní informace About a necitlivá diagnostika mají samostatné nastavení viditelnosti. Zápis nastavení a ostatní změnové požadavky využívají ochranu CSRF v Nextcloudu.

## Limity a externí spojení

- Nastavení Core přijímá nejvýše 256 jednoduchých hodnot a 256 KiB serializovaných dat.
- Mapové obrázky mohou mít nejvýše 4 MiB a 1024 pixelů na stranu. Odpovědi Core čte po částech s pevným limitem, zakazuje přesměrování a používá pevně určené poskytovatele přes HTTPS. Na účet platí limit 600 stažení dlaždic od poskytovatele za minutu vedle společných limitů. Dlaždice v mezipaměti lze dál načítat.
- Klíče mapových služeb jsou v konfiguraci serveru šifrované. Podrobné chyby poskytovatele jsou vyhrazené správci.
- Navazující aplikace zajišťují vlastní oprávnění k souborům a limity požadavků. Nastavení limitu HTTP požadavků a bezpečnostní aktualizace Nextcloudu, PHP, Redisu a databáze spravuje provozovatel Nextcloudu.

## Hlášení bezpečnostní chyby

Kontaktujte HaCeSoft prostřednictvím [oficiálních stránek](https://hacesoft.cz). Soukromě uveďte verzi Core a Nextcloudu, dotčenou část, dopad a případnou anonymizovanou diagnostiku. Přístupové tokeny, klíče, údaje účtů a funkční postup zneužití do veřejného issue nepatří.

[Bezpečnostní pokyny Nextcloudu pro aplikace](https://docs.nextcloud.com/server/stable/developer_manual/prologue/security.html)

### Kontrola závislostí před vydáním

Od Core 0.30.1 vydávací skript provádí `npm ci --no-audit` a následně `npm audit --audit-level=high`. Nález HIGH nebo CRITICAL či nedostupnost auditního rozhraní zastaví sestavení. Nepoužívejte `npm audit fix --force` jako automatický vydávací krok. Nálezy posuďte a cíleně aktualizujte lockfile. Vývojová závislost `ws` je v lockfile nastavena na 8.23.1 kvůli [CVE-2026-140009](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).
