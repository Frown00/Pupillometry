# Plan modernizacji Pupillometry

## Cel i ograniczenia

Odświeżyć aplikację Electron, TypeScript, React, testy i narzędzia developerskie bez nieuzgodnionych zmian kluczowego zachowania ani wyników analizy. To mały projekt hobbystyczny bez istotnej bazy użytkowników, więc dopuszczamy większą migrację narzędzi.

Każda zmiana zachowania lub wyniku algorytmu wymaga osobnej decyzji. Refaktoryzacje mają być małe, testowane i możliwe do przejrzenia niezależnie.

## Uzgodnione decyzje

- Używać npm jako jedynego menedżera pakietów, z jednym głównym `package-lock.json` i `npm ci` w CI.
- Modernizować zależności grupami, usuwać nieużywane dopiero po sprawdzeniu referencji.
- Podnieść TypeScript i jego integracje przed aktualizacją Electron.
- Zastosować wspólną bazową konfigurację TypeScript oraz osobne konfiguracje dla main, preload, renderera i testów.
- Zachować `strict`, włączyć dodatkowe kontrole typów i naprawiać wynikające z nich błędy w ramach modernizacji.
- Użyć aktualnego ESLint z flat config, typowanymi regułami TS/async oraz regułami React Hooks i accessibility. Formatowanie pozostawić Prettierowi.
- Użyć Vitest zamiast Jest.
- Przyjąć Electron Forge + Vite jako docelowy pipeline; zacząć od proof-of-conceptu, ponieważ plugin Vite Forge jest eksperymentalny.
- Dążyć do wspieranej, stabilnej wersji Electron; przechodzić przez zmiany major i sprawdzać breaking changes.
- Wystawiać przez preload wąskie, typowane API Electron/IPC. Sandbox ma być domyślnie włączony.
- Sprawdzić własny protokół aplikacji dla lokalnego renderera zamiast `file://`.
- Zachować Recoil, jeśli jest zgodny z docelową wersją Reacta. Celować w najnowsze stabilne wersje React/ReactDOM i routera.
- Przepisać istniejące klasowe komponenty React na komponenty funkcyjne. D3 może pozostać wydzielonym, imperatywnym efektem z poprawnym cleanupem.
- Budować ręcznie pobierane, niepodpisywane paczki dla macOS arm64/x64, Windows x64 i Linux x64. Nie wdrażać automatycznych aktualizacji.
- Na push/PR uruchamiać szybkie checki; pełne paczki budować przy wydaniu lub ręcznie.
- Optymalizować wydajność na podstawie pomiarów: najpierw asynchroniczne I/O, workery dopiero, gdy profilowanie wykaże blokowanie CPU.
- Przygotować osobny dokument konwencji developerskich po ustaleniu i wdrożeniu zasad.

## Zadania wykonawcze

Zadania są ułożone zależnościami. Każde zadanie implementacyjne ma własny branch i może zawierać jeden lub kilka małych commitów.

Nazwy branchy naśladują typy Conventional Commits: `<typ>/<id-zadania>`, np. `build/npm-standardization`, `ci/fast-checks`, `test/analysis-fixtures`, `refactor/electron-upgrade` lub `perf/async-filesystem-io`. Commity używają formatu `typ(zakres): opis`, np. `ci(workflows): split fast checks from release builds`. Branch zadania zależnego rozpoczyna się po scaleniu jego zależności. Niezależne zadania mogą być realizowane równolegle wyłącznie w odizolowanych worktree.

### Stan realizacji

Stan sprawdzony 2026-12-03: lokalne `main` i `origin/main` wskazują na `6f6bcaa`; `ci-fast-checks`, `typescript-project-configs`, `eslint-flat-config` i `vitest-migration` zostały scalone.

#### Zadania, zależności i stan

Status: `[DONE]` — scalone z `main`; `[WIP]` — częściowo wykonane; `[TODO]` — do zrobienia.

| ID | Zadanie | Zależności | Kryterium zakończenia |
| --- | --- | --- | --- |
| `baseline-readiness` | [DONE] Ustalenie środowiska i stanu bazowego | — | Node/npm i podstawowe komendy są ustalone; stan repo oraz wyniki bazowe są zachowane. |
| `analysis-fixtures` | [DONE] Przygotowanie fixtures regresyjnych | `baseline-readiness` | Są małe, stabilne dane wejściowe i uzgodnione wyniki referencyjne z tolerancjami numerycznymi. |
| `ingestion-tests` | [DONE] Testy wczytywania i parsowania danych | `analysis-fixtures` | Parser i loadery są pokryte przypadkami typowych i niepoprawnych danych wejściowych. |
| `algorithm-unit-tests` | [DONE] Testy jednostkowe algorytmów | `analysis-fixtures` | Segmentacja, markery, resampling, filtrowanie i statystyki mają regresyjne testy granic i brakujących danych. |
| `repository-integration-tests` | [DONE] Testy przebiegu przetwarzania i repozytoriów | `analysis-fixtures` | Mały przebieg CSV oraz serializacja i ścieżki repozytoriów są testowane bez dużych plików przykładowych. |
| `ipc-lifecycle-tests` | [DONE] Testy cyklu życia kanałów IPC | `analysis-fixtures` | Testowany jest sukces, błąd, postęp i sprzątanie listenerów kanałów IPC. |
| `npm-standardization` | [DONE] Ujednolicenie npm i wersji Node | `baseline-readiness` | Projekt używa npm, jednego głównego lockfile’a i `npm ci`; lokalne środowisko oraz CI używają wspieranej wersji Node/npm. |
| `ci-fast-checks` | [DONE] Odchudzenie CI dla push/PR | `npm-standardization` | Push/PR uruchamia instalację, lint, sprawdzanie typów i testy na jednym systemie, bez budowania paczek; paczki są budowane przy wydaniu lub ręcznie. |
| `typescript-project-configs` | [DONE] Modernizacja TypeScript i konfiguracji procesów | `npm-standardization` | Wspólna baza i osobne konfiguracje main/preload/renderer/test działają; uzgodnione kontrole typów przechodzą. |
| `eslint-flat-config` | [DONE] Migracja ESLint do flat config | `typescript-project-configs` | Typowane reguły TS/async, React Hooks i accessibility działają; formatowanie pozostaje w Prettierze. |
| `vitest-migration` | [DONE] Migracja z Jest do Vitest | `npm-standardization`, `typescript-project-configs` | Istniejące testy przechodzą w Vitest, z osobnymi środowiskami Node i UI. |
| `react-ui-tests` | [WIP] Dodanie testów kluczowych interakcji UI | `vitest-migration` | Testing Library pokrywa ładowanie listy, tworzenie badania (sukces/błąd i domyślna konfiguracja), tworzenie grupy i respondentów z plikami, zapis konfiguracji, testowanie próbek oraz eksport grup zadań; przed zakończeniem oceń szczegółowe widoki danych. |
| `workflow-integration-tests` | [WIP] Testy istotnych przepływów aplikacji | `react-ui-tests`, `repository-integration-tests`, `ipc-lifecycle-tests` | Prawdziwe kanały, repozytoria, procesor i `FileStore` pokrywają konfigurację, import grup/respondentów, odczyt próbek, aktualizację poprawności segmentu oraz eksport; błąd częściowego importu atomowo cofa tylko dane tej operacji. |
| `desktop-smoke-tests` | [TODO] Dodanie smoke i testów integracyjnych aplikacji desktopowej | `react-ui-tests`, `workflow-integration-tests` | Przed migracją pipeline’u testowany jest start Electron, granica renderer-preload-main oraz krytyczny przepływ plików; narzędzie jest dobrane po sprawdzeniu zgodności z aktualnym Electronem. |
| `forge-vite-poc` | [TODO] Zbudowanie proof-of-conceptu Forge + Vite | `typescript-project-configs`, `vitest-migration`, `desktop-smoke-tests` | Main, preload, renderer i testy uruchamiają się; sprawdzone są dev server, bundling i assety. |
| `electron-upgrade` | [TODO] Aktualizacja Electron i narzędzi wydawniczych | `forge-vite-poc`, `ingestion-tests`, `algorithm-unit-tests` | Aplikacja używa wspieranej stabilnej linii Electron; migracja i breaking changes są zweryfikowane testami/buildem. |
| `ipc-security-boundary` | [TODO] Utwardzenie API preloadu i IPC | `electron-upgrade`, `ipc-lifecycle-tests` | Działa sandbox, wąskie typowane API, walidacja nadawcy, obsługa błędów/postępu i allowlista zewnętrznych URL-i. |
| `custom-local-protocol` | [TODO] Wprowadzenie własnego protokołu lokalnego | `electron-upgrade`, `forge-vite-poc` | Renderer i assety działają pod własnym originem; CSP i ograniczenia nawigacji są zweryfikowane. |
| `react-version-upgrade` | [TODO] Aktualizacja Reacta i routera | `react-ui-tests`, `vitest-migration` | React/ReactDOM i router są na wspieranych wersjach, Recoil pozostaje zgodny, a root API jest zmodernizowane. |
| `react-class-conversion` | [TODO] Konwersja komponentów klasowych | `react-version-upgrade`, `react-ui-tests` | Komponenty klasowe są funkcyjne; D3 ma izolowany efekt i cleanup; `StrictMode` przechodzi bez wycieków efektów. |
| `code-simplification` | [TODO] Uproszczenie kodu w małych refaktorach | `ingestion-tests`, `algorithm-unit-tests`, `repository-integration-tests`, `ipc-lifecycle-tests`, `react-class-conversion` | Powtórzenia i zbędna złożoność są ograniczone bez nieuzgodnionych zmian wyników lub przepływów. |
| `performance-baseline` | [TODO] Zmierzenie bazowej wydajności | `analysis-fixtures` | Zapisane są czasy i zużycie pamięci dla typowych/dużych plików oraz kryterium blokowania. |
| `async-filesystem-io` | [TODO] Zastąpienie blokującego I/O asynchronicznym | `performance-baseline`, `repository-integration-tests`, `ipc-lifecycle-tests` | I/O nie blokuje głównego procesu; kolejność, postęp, błędy i wyniki pozostają poprawne. |
| `cpu-worker-evaluation` | [TODO] Ocena potrzeby workerów CPU | `async-filesystem-io` | Po pomiarach albo wdrożony jest ograniczony worker pool z anulowaniem, albo udokumentowano, że nie jest potrzebny. |
| `release-targets` | [TODO] Budowanie paczek dla wybranych platform | `electron-upgrade`, `custom-local-protocol` | Powstają ręcznie pobierane, niepodpisywane paczki macOS arm64/x64, Windows x64 i Linux x64. |
| `ci-release-builds` | [TODO] Oddzielenie budowania paczek od szybkiego CI | `ci-fast-checks`, `release-targets` | Paczki są budowane przy release/tagu albo ręcznie, bez obciążania push/PR. |
| `legacy-tool-cleanup` | [TODO] Usunięcie nieużywanych narzędzi | `release-targets`, `ci-release-builds`, `react-version-upgrade` | Stary updater, builder, pipeline i lockfile’y są usunięte dopiero po potwierdzeniu braku użycia. |
| `development-guidelines` | [TODO] Zapisanie konwencji developerskich | `ci-release-builds`, `legacy-tool-cleanup` | `docs/development-guidelines.md` opisuje architekturę, testy, komendy, paczki i wydania. |

### Aktualne pokrycie testami

Raport wygenerowany 2026-12-03 poleceniem `npm run test:coverage` (148 testów, 36 plików):

| Metryka | Wynik |
| --- | ---: |
| Linie | 81,11% (2088/2574) |
| Instrukcje | 79,71% (2267/2844) |
| Funkcje | 76,36% (407/533) |
| Gałęzie | 63,74% (1018/1597) |

To punkt odniesienia, nie docelowy próg. Nie ustawiono progów coverage: najpierw należy przejrzeć niepokryte, krytyczne ścieżki i dodać testy zachowania. Raport HTML i JSON powstają w ignorowanym katalogu `coverage/`.

Nowe testy UI i integracyjne są uruchomione i przechodzą. Integracja obejmuje prawdziwe kanały IPC, repozytoria, przetwarzanie CSV oraz `FileStore`; sprawdza rollback importu po błędzie przetwarzania, końcowego zapisu metadanych i samego sprzątania. Sprawdza też błąd zapisu eksportu. Testy UI obejmują listowanie badań, formularze tworzenia, błędy uzyskania ścieżki pliku, konfigurację, test próbki, eksport oraz widoki `Study`, `Group` i `Respondent` wraz ze zmianą poprawności segmentu.

Dodano testy jednostkowe markerów, `Segment` i `Pupillometry`: obejmują granice segmentów bez wyliczalnej prędkości, progi i padding gapów, izolowane próbki, mapowanie trendline do oryginalnych timestampów, klasyfikację poprawności, okno baseline oraz różnicę między `test()` i `process()`. Testy dokumentują bieżące oznaczanie brzegów segmentu przez `DilationSpeedMarker`; zachowania algorytmu nie zmieniano.

Rozszerzono też testy warstwy main: repozytoria konfiguracji i badań, store, operacje plikowe oraz ich błędy, loadery, utilsy, menu, preload i cykl życia okna Electron. Testy okna i updatera używają mocków, więc nie uruchamiają natywnego Electron. `preload.js` jest uruchamiany jako rzeczywisty moduł CommonJS z kontrolowanym modułem Electron; pokrycie tego pliku wynosi 92,59% linii. `bootstrap.js` pozostaje cienkim wrapperem startowym bez własnej logiki.

Walidacja bieżącego stanu: `npm run test:coverage` — 36 plików i 148 testów zaliczone; `npm run lint` (w tym wszystkie konfiguracje TypeScript) oraz `git diff --check` przechodzą. `npm run build` przechodził w poprzedniej walidacji, przed dodaniem testów jednostkowych. Smoke test Electron 45.5.0 na macOS 15.6.1 kończy proces natywnym `SIGTRAP` bez błędu JS; tymczasowy harness usunięto, aby nie zostawić crashującego testu. Zmiany pozostają lokalne na `test/react-ui-tests`, bez commita i PR.

`baseline-readiness` jest zakończone: `main` określa wymagane wersje Node/npm, zawiera lockfile i komendy developerskie, a workflow uruchamia build, lint i testy. `ingestion-tests` i `ipc-lifecycle-tests` są już scalone z `main` odpowiednio w PR-ach `#11` i `#12`. Commit `b33d486` na `chore/baseline-readiness` nie jest scalony i zmienia tylko `npm run package` na `npm run build`; nie liczę go jako postępu `ci-fast-checks`.

### Najbliższe działania

1. Ustalić przyczynę natywnego `SIGTRAP` Electron 45.5.0 na macOS 15.6.1 i dopiero potem dodać smoke test startu oraz granicy renderer-preload-main.
2. Przejrzeć zmiany i utworzyć tematyczne commity dla ukończonych testów UI, integracyjnych, algorytmów i warstwy main.
3. Po scaleniu testów UI i integracyjnych przejść do proof-of-conceptu Forge/Vite zgodnie z zależnościami.

### Równoległa realizacja

- Po `baseline-readiness` można równolegle realizować `npm-standardization` i `analysis-fixtures` na osobnych branchach.
- Po `analysis-fixtures` można równolegle realizować `ingestion-tests`, `algorithm-unit-tests`, `repository-integration-tests` i `ipc-lifecycle-tests`; zakresy testów powinny pozostać rozłączne.
- `ci-fast-checks` czeka na `npm-standardization`; `ci-release-builds` czeka dodatkowo na `release-targets`.
- Pozostałe zadania można uruchamiać równolegle tylko wtedy, gdy ich zależności są scalone i nie edytują wspólnych plików. W przeciwnym razie realizować je kolejno.

## Zasady commitowania

- Każdy logicznie zamknięty etap lub niewielka, spójna zmiana trafia do osobnego commita.
- Commity stosują Conventional Commits (`typ(zakres): opis`); branch używa odpowiadającego mu prefiksu typu i ID zadania.
- Nie dodawać do commitów stopki `Co-authored-by: Copilot`.
- Commit nie miesza porządków niezwiązanych ze sobą.
- Przed commitem uruchamiać najwęższe checki obejmujące zmianę; przed zakończeniem etapu również build i odpowiedni zestaw testów.
- Nie dołączać do commitów zmian roboczych użytkownika, które nie należą do danego zadania.
