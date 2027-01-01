# Umbra

Vesmírna strieľačka zhora v duchu Tyrianu: kampaň s obchodom, nálezy s náhodnými vlastnosťami, sto úrovní pilota
a strom schopností ako masteries v RAID. Low-poly 3D ako Twelve Below (`../90-south`), len nočné a temnejšie.

- `src/game/` je čistý a deterministický: žiadny React, DOM, Three.js, `Math.random` ani systémový čas (stráži ESLint).
  Let ide v pevných krokoch `STEP`; čo sa stalo, hlási cez `events`, ktoré obraz a zvuk po prečítaní vyprázdnia.
- `flight.ts` je let, `pilot.ts` postup a obchod, `campaign.ts` misie (vlny písané ručne), `enemies.ts`, `items.ts`,
  `masteries.ts`. Čísla schopností sú v `PERK` (`stats.ts`), texty si ich odtiaľ berú, neprepisuj ich ručne.
- Úroveň nepriateľov (`threat`) ide od 1 po 99 cez 9 misií × 4 obťažnosti. Odmeny aj potrebné skúsenosti rastú rovnako
  rýchlo (`xpGrowth`), preto sa úroveň 100 dosiahne približne na konci poslednej obťažnosti. Po zmene čísel spusti
  `npm run balance` (rýchlejšie po jednom naraz cez `BOT=novice`; štyria boti rôznej šikovnosti); nikto sa nesmie zaseknúť a nešikovný má občas prehrať.
- Schopnosti: 21 bodov, najviac dve vetvy, jedna z posledného radu, rozdelenie znova je zadarmo.
- Po prehre ostávajú skúsenosti, kredity aj nálezy. Legendárne kusy sa nedajú kúpiť.
- Každá misia má v `scenes.ts` vlastnú krajinu (`LOOKS`: tvar, farby, počasie, stavby) a väčšinou vlastnú prekážku
  (`hazard` v `campaign.ts`: vietor, výbuchy, brány). Dve misie nesmú vyzerať rovnako (želanie autora).
- Vzhľad má byť temný a nie detský (želanie autora): stroje sú z tlmeného kovu, trupy z rezov (`Kit.loft`, `Kit.wing`),
  svetlá sú tenké štrbiny, žiadne guľaté oči ani sýte farby. Stroje trochu svietia samy, krajina pod nimi je vždy tmavšia.
- Lieta sa klávesmi, na telefóne prstom. Myš ovláda len ponuky, loď ani novu nie (želanie autora).
- `src/world/` len kreslí stav. Modely sú z tvarov v kóde (`models.ts`, `Kit`), žiadne súbory s grafikou.
  Nepriateľské strely sú vždy červené alebo oranžové s bielym stredom, hráčove modré, zelené a žlté; čitateľnosť má prednosť.
- Texty sú po slovensky v `src/ui/texts.ts` a v komponentoch, vždy ako `` t`…` `` z `src/ui/lang.ts`. Slovenský text je kľúč do
  `src/ui/translations.json` s angličtinou; kto text zmení, doplní preklad (stráži `tests/unit/lang.test.ts`).
  Anglické snímky: `LOCALE=en-US node tests/e2e/shots.mjs`.
- Zmena tvaru `Pilot`: zvýš `version` a doplň prevod v `save.ts`, inak hráč príde o postup.
- Ukladá sa vždy celý `Pilot`, preto každá jeho zmena v `game.ts` musí najprv zavolať `sync()`: hra môže byť otvorená vo viacerých kartách
  a staršia by prepísala novšiu. Novú hru spoznáš len podľa `career`, čerstvé hry majú inak všetko rovnaké. Stráži `node tests/e2e/tabs.mjs`.
- Overenie: `npm run typecheck && npm run lint && npm test`; pri zmene vzhľadu spusti `npm run build && npm run preview -- --port 4191`,
  potom `node tests/e2e/controls.mjs` (ovládanie, uloženie) a `node tests/e2e/shots.mjs` a pozri `test-results/`.
- Bot, ktorý „prehráva“, mohol len vyčerpať 400 s limit: over `state`, kým zmeníš obťažnosť.
- Verejné repo `darangonaut/umbra`, hra beží na https://darangonaut.github.io/umbra/ (`npm run deploy:pages`).
  Živú verziu over cez `URL=https://darangonaut.github.io/umbra/ node tests/e2e/controls.mjs`.
- Hranie na skúšku: `node tests/e2e/play.mjs serve` a potom `node tests/e2e/play.mjs help`. Hra stojí medzi príkazmi, takže ju môže
  hrať aj agent; let sa odohrá zrýchlene. Rýchlosť sa dá meniť aj v prehliadači: `umbra.tempo = 4` v konzole.
- Každá obťažnosť musí byť iná, nie len silnejšia: `harder` v misii pridáva vlny, `harder` pri bossovi útoky (testeri si pýtali).
- `rating()` (na karte „Skóre kusu“) zámerne neráta základné číslo typu, preto sa nesmie volať sila; tú ukazuje poškodenie pod ním.
  Pri novej zbrani alebo zmene paľby uprav aj `HANDLING` v `texts.ts` (ako mieri a čo zasiahne).
- Zelená šípka (`advice`) smie radiť len rovnaký druh zbrane s vyšším hlavným číslom. Iný druh dostane značku ◆, mýtický kus so slabším skóre, ktorý sa vylepšením dostane pred namontovaný, ∞ (`outgrow`) a kus lepší len bez vylepšení △. Čo má značku, to „Predať slabšie“ ani plný sklad nepredá (`junk`); sklad preto môže o pár kusov pretiecť cez `BAG`.
  Značku dostanú v sklade len dva najlepšie kusy z druhu, inak sa ich za pár nekonečných letov nahromadilo vyše 300.
- Opakovaná misia dáva menej kreditov (`REPLAY`), privolané stroje (`bred`) nič a slabí nepriatelia málo skúseností.
- Farby majú význam: červená je nebezpečenstvo (strely, kruhy, brány), žltá kredity, modrá a zelená vlastné strely.
- Na výšku (telefón) vidno len časť šírky poľa a kamera ide za loďou (`NARROW` vo `World.ts`).
- Krajina vie, v ktorej časti misie loď je (`stage`): začiatok a koniec sa majú líšiť. Každá misia má aspoň dva veľké orientačné
  body (`sights` v `scenes.ts`), nesmú siahať do výšky letu (stráži `tests/unit/scenes.test.ts`). Na kopcoch ležia len nízke `rubble`.
- Nepriateľské strely majú druhy (`BulletKind`) a každý vlastný obrys (`BULLET` vo `World.ts`), nie len farbu (želanie autora).
  Výbuch do plochy vždy vopred ukáže kruh rovnakej veľkosti (`BLAST`, `landing`) a dá čas ujsť (`LOB`). Nový druh doplň aj botovi.
- Ciele na zemi (`ground` v misii, `at` je časť misie ako pri `sights`): strely ich zasiahnu a letia ďalej. Spoznať ich podľa
  svetlých rohov, tie nesmie mať nič iné. Model stojí na krajine cez `seat` vo `World.ts`; ak sa zmení `SCROLL` alebo kamera, uprav `GROUND`.
  Poklop (`hatch`) svetlé rohy nemá, len bliká fialovo. Obsadené miesta stráži `tests/unit/scenes.test.ts`.
- Misie sa majú líšiť aj tým, čo v nich hráč robí, nielen vzhľadom (želanie autora, vzor Raptor). Elektráreň (`plant`) napája laserový plot (`FENCE`)
  kúsok za sebou a po zničení zhasne; plot má vždy medzeru na opačnej strane, aby sa dal preletieť aj bez zbraní. Delo (`gun`) páli, kým stojí a loď ho neminula.
  Mína sa pri lodi rozbliká a vybuchne do `BLAST` (`MINE`), zapáli susedné a zraní aj stroje; mínové pole skladá `field` v `campaign.ts`.
  Prvé míny v hre (ice-2 na Normálnej) majú ostať riedke: plné pole zdvihlo začiatočníkovi prehry v druhej misii takmer trojnásobne, bez ohľadu na silu výbuchu.
- Snímka, ktorá posunie `road`, musí rovnako posunúť aj `terrain.distance`, inak ciele na zemi na obrázku chýbajú.
- Tajné misie sú v `SECRETS`, ich index pokračuje za `MISSIONS`; na čítanie misie podľa indexu použi `ALL`. Každá má vlastné pravidlo (`Rule`),
  kampaň ani otvorenie obťažnosti neposúva. `npm run balance` ukáže, na koľký pokus ju bot prešiel (×0 = ani na piaty).
- Trvalé odmeny za tajné misie (`BOON` v `pilot.ts`) sa počítajú z `pilot.secrets`, nič ďalšie sa neukladá. Po všetkých troch (`enlightened`)
  má loď fialový náter a po Matke sa ukáže `TRUTH`. Poslednú misiu na Priepasti meraj na viacerých semienkach: dve kampane jej zaseknutie neukázali.
- V kampani je bossov šesť, v druhej misii sveta menší (`minor`), v tretej veľký. Každý sa má správať inak, nielen inak strieľať: `move` v `enemies.ts`
  (`dive` ukáže dráhu a vrhne sa, `snake` ťahá vagóny, okolo `orbit` krúžia pláty). Nový boss potrebuje aj radu `BOSS_HINT` a bot musí poznať jeho útok.
- Ďalších desať bossov (`src/game/bosses.ts`, `move: 'script'`) je len v nekonečnom lete (želanie autora) a relikt nemajú, preto trofej dávajú len `RELIC_IDS`.
  Každý chce od hráča niečo iné a sám si riadi časti cez `guarded` (chránený), `hidden` (nedá sa trafiť) a `quiet` (nestrieľa). `rays`, `wall`, `pull` a `magnet`
  sa skladajú každý krok nanovo. Laser vždy najprv prebliká, zastavená strela Bezčasu je bledofialová. Modely a ich pohyb sú vo `src/world/bosses.ts`.
  Po zmene zmeraj súboj každého zvlášť: 30. 12. 2026 trvali 20 až 53 s ako pôvodní (14 až 41 s). Hlbinár, ktorý sa vynáral priamo pri lodi, sa nedal trafiť a boj trval 142 s.
- Nekonečný let sa otvára až po kampani na všetkých štyroch obťažnostiach (`endlessOpen`, želanie autora); kto má starší rekord, lieta ďalej.
  Každý úsek dostane navyše jednu prekážku, ktorú jeho krajina nemá (`Extra`: ploty, delá alebo mínové polia, želanie autora); novú prekážku z kampane pridaj aj tam.
  Po dohraní je v hangári predvybraný (`campaignDone`, želanie autora).
- Nekonečný let (`endless.ts`): úsek je bežný let cez `takeOff` s vlnami požičanými z kampane, zmeny pravidiel idú cez `Rules`
  (v kampani `PLAIN`), čísla úprav sú v `MOD`. Odmeny a výdrž rastú pomaly (`STEEP`), poškodenie rýchlo (`DANGER`), od šiesteho úseku miernejšie; keď rástlo všetko rovnako,
  jeden let preskočil 50 úrovní a boss trval deväť minút. Po zmene spusti `npm run balance:endless` (`BOT=`, predvolene po Priepasti, `FROM=1` po Normálnej).
  Boss vydrží za každý úsek o štvrtinu viac (`BOSS_HP`). Meraj aspoň desať letov za sebou s tým istým pilotom: výbava medzi letmi silnie a jediný let to neukáže.
  Bez toho ukončili bossovia 7 % letov a od 10. úseku zabil plnú loď jeden zásah (30. 12. 2026); po zmene končí pri bossovi asi tretina letov a súboj trvá okolo 28 s namiesto 16.
- Mýtické kusy (`MYTHIC`) padajú len v nekonečnom lete (`mythicChance`, želanie autora), nikdy v kampani ani v obchode. Vždy patria do sady,
  legendárne tiež a epický sa do nej dá zaradiť v Prekovaní (`reset`), inak sa sada za kampaň nedala zložiť. Sady sú v `SETS` (`stats.ts`): dva kusy dajú číslo, štyri správanie. Sady majú byť podobne silné,
  zmeraj ich na rovnakej výbave; obranná bez oddychu (`crustEvery`) kedysi doletela dvakrát ďalej než ostatné.
- Relikty (`relics.ts`) sú schopnosť na tlačidlo (Shift alebo E, na telefóne nad novou), každý od jedného bossa a nasadený vždy len jeden. Stupeň sa počíta
  z `pilot.done` a `pilot.trophies` (nekonečný let od `TROPHY_FROM`). Spojenci sú vždy modrí (`friendly`). Botovi pridajú asi pol až jeden úsek
  nekonečného letu; ak niektorý vyčnieva, uprav `RELIC`. Tlačidlá v lete idú cez `tapped`, inak sa krátke ťuknutie stratí.
- Mýtické kusy sa vylepšujú bez konca (želanie autora, aby kredity mali zmysel po kampani), od +15 brzdí `BEYOND`: malý prínos, cena ×1,3 za stupeň.
  Čo závisí od `power` priamo (počet striel v salve), musí mať strop.
- Prekovanie (`reforge`, `reset`) je hlavné využitie kreditov popri vylepšovaní. Odmeny za prehry ani za nekonečný let zámerne neklesajú.
- Pomoc po prehrách (`HELP`) rastie od tretej prehry v tej istej misii (`Pilot.losses`) a dá sa vypnúť. Meraj ju botom `beginner`,
  ktorý sa nevyhýba: bez nej mal na jednu misiu až 64 pokusov, s ňou najviac 8. `HELP=0`, `STYLE=` a `SEEDS=` sú pri `npm run balance`.
- Boss po dvoch minútach slabne (`WORN`), aby slabo vyzbrojený pilot, ktorý neumiera, nebojoval donekonečna; pomoc po prehrách sa mu nezapne.
  Meraj botom `cautious` so `STYLE=thrifty`; podobný bot s reakciou 0,3 s mal bez toho najdlhší boj 194 s.
- Silu zbraní, trupov a úprav (`MOD`) neposudzuj podľa toho, čo si bot namontuje, ani podľa poškodenia na papieri. Vymeň jeden kus na tej istej lodi
  a zmeraj výhry: 29. 12. 2026 boli všetky typy medzi 63 a 79 %, hoci sa plazma a oblúk zdali mŕtve.
  Rozhodujú celé kampane s jedinou prednou zbraňou (`FRONT=arc BOT=beginner SEEDS=… npm run balance`, aspoň 24 semienok, menej je šum): po vyrovnaní
  mal `beginner` so všetkými 42 až 49 prehier. Jedna výmena kusu neukázala, že blesk pálil naprázdno mimo dosahu; samonavádzané zbrane preto majú `REACH`.
  Zadné zbrane a moduly sa merajú rovnako a vždy aj proti prázdnemu miestu (`FRONT=flank`, `FRONT=pod`, `FRONT=norear`): Chvostovka strieľajúca len dozadu dala 0,5 % poškodenia,
  teda to isté ako nič. Preto bez cieľa za loďou páli dopredu (`TAIL_AHEAD`).
  Úpravy nekonečného letu tiež: jedna vynútená od začiatku dala za 20 letov 158 až 174 úsekov, bez úpravy 169.
- Neškodné výbuchy majú sivý tenký kruh; červená a oranžová plocha znamená, že niečo zraní. Hlavné tlačidlá sú svetlé,
  červené je len odchod a mazanie. Po zásahu trupu sa štít nekreslí.
- Hudba (`src/audio/songs.ts`) je zápis v stupňoch stupnice, hrá ho `sound.ts`. Každá misia má vlastnú skladbu, svet spoločné nástroje (želanie autora).
  Počet nástrojov ide podľa hustoty nepriateľov (`crowd`, `settleMood`), tempo sa zrýchli len trochu a len pri bossovi (`BOSS_PACE`, želanie autora). Hustota sa meria vždy oproti tomu, čo je v danom lete bežné.
  V pauze hrá len tichý podklad (`Sound.pause`) a koniec letu vypne aj hudbu bossa.
  Podiel pokoja a boja vypíše `HEAT=1 npx vitest run --silent=false tests/unit/songs.test.ts`. Vypočuť v konzole:
  `umbra.sound.play('lava-2')`, potom `umbra.sound.feel(Infinity)` pre boj a `feel(0)` pre pokoj.
- Výbava a Obchod (`Gear.tsx`): miesta na lodi, kusy pre zvolené miesto a karta kusu vedľa seba, každý stĺpec sa posúva sám; na telefóne sa karta
  otvára v zozname. Relikt a náter sú tiež „miesta“. Prezeraný kus hneď ukáže loď (`tryOn`) aj zmenu jej čísel (`Ship`).
- Obrázky výbavy sú modely z `src/world/gear.ts`, relikty z `relic.ts`, vykreslí ich raz `portrait.ts` (vlastný malý renderer), žiadne súbory. Nový druh výbavy potrebuje
  model spoznateľný podľa obrysu aj pri 40 bodoch. Legendárne majú zlatý kov, mýtické fialový. Plochá značka (`baseGlyph`, `RELIC_GLYPH`) je len záloha.
- Výbava aj Obchod (`Loadout.tsx`): loď zhora (`shipPortrait`) s miestami okolo a celý sklad sú vždy na obrazovke, karta kusu ich nesmie vytlačiť (sto políčok, na počítači 10 × 10 bez posúvania); pod 1100 bodov sa vysúva cez sklad.
- V sklade sa dá predávať hromadne (želanie autora): Shift označí rad od posledného kliknutého kusu, Ctrl alebo ⌘ jeden, na telefóne tlačidlo Označiť. Zamknuté sa neoznačia, pri legendárnych a mýtických sa predaj pýta druhý raz.
- Panely majú farbu sveta (`data-world` na `<html>`) a zrezané rohy; farby ber z premenných v `styles.css`.
- Poškodenie vidno: `wear` (dym a iskry), pahýľ po časti bossa (`stumpModel`), boss sa pred výbuchom rozpadá (`COLLAPSE`).
