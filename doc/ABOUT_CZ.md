[English](ABOUT.md)

# Společné okno O aplikaci

Napojená aplikace používá svůj stávající dialog nebo kartu nastavení. Obsah a oprávnění poskytuje Core. Core nemá vlastní stránku administrace.

| Nastavení | Výchozí hodnota | Chování |
| --- | --- | --- |
| Viditelnost okna O aplikaci | `all` | Při hodnotě `admin` mohou okno otevřít pouze správci Nextcloudu. |
| Viditelnost technických informací | `admin` | Při hodnotě `all` mohou přihlášení uživatelé vidět necitlivé údaje, například statistiky mapové cache. |

Nastavení jsou nezávislá. Správce Nextcloudu může okno vždy otevřít a v libovolné napojené aplikaci obě hodnoty změnit nebo obnovit výchozí nastavení. Pravidla jsou uložená společně v konfiguraci Nextcloudu pro `hc_shared_app_core` pod klíčem `about_visibility`. Aktualizace Core ani účastnické aplikace je nepřepíše. Pokud aplikace kartu otevře ve vlastním nastavení, zamčená karta ukáže sdělení, vydavatele a výchozí poděkování. Server při tom přidá k odpovědi HTTP 403 pouze oprávnění a společné poděkování s vydavatelem. Samostatná položka napojená na viditelnost About se dál řídí nastavením správce.

## Napojení aplikace

Použijte stávající skript a styl Core. Pro nové napojení vyžadujte Core 0.19.0. Core použije lokalizovaný název z `appinfo/info.xml` a v případě jeho absence název předaný aplikací. Ikona se načítá z původního `img/app.svg`. Verze obou komponent čte Core z hodnoty `installed_version` v Nextcloudu. Odkaz na zdrojový kód čte z `info.xml` nebo z předané hodnoty `repository`.

```js
const oAbout = window.HcSharedAppCore.about
oAbout.register({ id: 'hc_example_app' })

const fnUnbind = oAbout.bindVisibility(oAboutButton)
oAboutButton.addEventListener('click', async () => {
  if (!(await oAbout.getPolicy().catch(() => null))?.canViewAbout) return
  const oMount = oAbout.mount(oAboutHost)
  // Zobrazte stávající dialog aplikace a při zavření zavolejte oMount.destroy().
})
// Při odstranění položky nabídky zavolejte fnUnbind().
```

Napojte všechny vstupy včetně karet nastavení a položek v dalších nabídkách. Pokud aktivní karta přestane být dostupná, přepněte v aplikaci na dostupnou kartu. Pro technické položky použijte `bindVisibility(oElement, 'technical')`. Serverové endpointy s necitlivými údaji mohou ověřit oprávnění přes `AboutPolicy::permissions()`. Citlivé údaje vyžadují samostatnou kontrolu oprávnění správce na serveru a do okna O aplikaci nepatří. Běžná uživatelská nastavení ponechte mimo toto pravidlo.

Vydavatele i výchozí poděkování poskytuje Core. Vlastní schválené poděkování lze předat jako `testing: { name, iconUrl }`. Core umí načíst přibalené logo `src/img/hacesoft.svg`, `.png` nebo `.gif` a volitelně `src/img/kytka.svg`, `.png` nebo `.gif`. Logo Core zůstává v `src/img/app.svg`. Ikony se načítají pouze ze stejného serveru.

Výchozí oficiální web je `https://hacesoft.cz`. Adresu lze změnit centrálně klíčem `about_website` v konfiguraci Core. Výjimku pro konkrétní aplikaci lze nastavit hodnotou `website` při registraci nebo adresou `website` z metadat aplikace, pokud nemíří na GitHub. Chybějící odkazy a obrázky se vynechají.

## Serverové rozhraní

- `GET /api/v1/about/policy` vrací oprávnění přihlášeného uživatele. Správci vrátí také obě uložené hodnoty.
- `GET /api/v1/about/apps/{appId}` vrací metadata, pokud uživatel smí okno otevřít a má povolenou danou aplikaci HaCeSoft.
- `PUT /api/v1/about/policy` vyžaduje oprávnění správce Nextcloudu a kontrolu CSRF. Přijímá `about` a `technical` s hodnotou `all` nebo `admin`. Výchozí stav se obnoví uložením hodnot z tabulky.

Dřívější volání `about.register()`, `about.mount()` a `refresh()` zůstávají použitelná. Původní `updates.check()` a `/api/v1/release` vracejí neaktivní výsledek bez externího požadavku. Pokud si aplikace položku nabídky nebo tlačítko kontroly aktualizací vykresluje sama, musí ve svém kódu napojit viditelnost a odstranit vlastní tlačítko kontroly.

## Akceptace na NC35

Na testovacím Nextcloudu 35 otevřete okno ve dvou napojených aplikacích jako správce a běžný uživatel. Ověřte obě výchozí hodnoty, měňte přepínače nezávisle, znovu načtěte druhou aplikaci a po restartu či aktualizaci Core ověřte zachování nastavení. Zkontrolujte odmítnutí neoprávněného PUT, požadavku správce bez CSRF a omezených GET požadavků. Porovnejte obě verze s nainstalovaným stavem. Ověřte světlý i tmavý režim na telefonu a tabletu, lokalizované popisky, schválená loga a síťový provoz. Před vydáním zaznamenejte testované verze aplikací a výsledky.
