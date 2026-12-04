[English](ABOUT.md)

# Společné okno O aplikaci

Napojená aplikace používá svůj stávající dialog nebo kartu nastavení. Obsah a oprávnění poskytuje Core. Core nemá vlastní stránku administrace.

Viditelnost About se ukládá v konfiguraci konkrétní aplikace pod klíčem `core_about_visibility`. Hodnota `all` zpřístupní plnou kartu přihlášeným uživatelům. Při `admin` uživatel v již zobrazené kartě uvidí oznámení o omezení a poděkování. Správce má přístup k plné kartě vždy. Aplikace bez vlastního nastavení používají `all`. Původní globální hodnota `about` se od Core 0.20.9 nepoužívá. Samostatné pravidlo `technical` například pro diagnostiku map zůstává v konfiguraci Core.

## Napojení aplikace

Aplikace přidá ovládání do vlastního nastavení a jeho hodnotu ukládá serverovým endpointem s kontrolou správce a CSRF. Zapisuje pouze do svého prostoru, například `$oConfig->setAppValue(Application::APP_ID, 'core_about_visibility', $sVisibility)`, po validaci hodnot `all` a `admin`. Příklad serveru i ovládání je v [referenční aplikaci](../build/examples/empty-app/README.md). Po uložení zavolejte `await oAbout.refreshPolicy('hc_example_app')`, aby se tlačítka a otevřená karta překreslily. Bez registrace lze předat ID přímo do `getPolicy(appId)` nebo jako třetí parametr `bindVisibility(element, 'about', appId)`.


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

Vydavatele i výchozí poděkování poskytuje Core. Vlastní schválené poděkování lze předat jako `testing: { name, iconUrl }`. Core obsahuje `src/img/hacesoft.gif`, `src/img/app.svg` a originál `src/img/logo_kytka.webp`. Výchozí logo testerky je v plné i omezené kartě ve stejném sloupci a se stejnou zobrazovací výškou jako ostatní loga. Vlastní kredit aplikace si ponechá svou ikonu; externí URL obrázků z metadat nejsou přijímány. Originály poskytuje také stejná trasa serveru.

Výchozí oficiální web je `https://hacesoft.cz`. Adresu lze změnit centrálně klíčem `about_website` v konfiguraci Core. Výjimku pro konkrétní aplikaci lze nastavit hodnotou `website` při registraci nebo adresou `website` z metadat aplikace, pokud nemíří na GitHub. Chybějící odkazy a obrázky se vynechají.

## Serverové rozhraní

- `GET /api/v1/about/policy` ponechává kompatibilní čtení technických oprávnění bez ID aplikace.
- `GET /api/v1/about/apps/{appId}` vrací metadata, pokud uživatel smí okno otevřít a má povolenou danou aplikaci HaCeSoft.
- `GET /api/v1/about/apps/{appId}/policy` vrací pravidlo pouze pro zadanou povolenou aplikaci. Nastavení se zapisuje přes vlastní rozhraní aplikace.

Dřívější volání `about.register()`, `about.mount()` a `refresh()` zůstávají použitelná. Původní `updates.check()` a `/api/v1/release` vracejí neaktivní výsledek bez externího požadavku. Pokud si aplikace položku nabídky nebo tlačítko kontroly aktualizací vykresluje sama, musí ve svém kódu napojit viditelnost a odstranit vlastní tlačítko kontroly.

## Akceptace na NC35

Na testovacím Nextcloudu 35 omezte jednu aplikaci a druhou ponechte otevřenou. Ověřte viditelnost karty a obou odkazů pod správcem a běžným uživatelem. Ověřte odmítnutí neoprávněného zápisu a zápisu správce bez CSRF na rozhraní aplikace.

V plné i omezené kartě vede jméno vydavatele na repozitáře HaCeSOFT a logo otevře web HaCeSOFT.
