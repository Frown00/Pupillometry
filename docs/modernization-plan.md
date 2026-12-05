# Pupillometry Modernization Plan

## Release targets

Status: implemented

- Manual GitHub Actions workflow dispatch.
- Builds four release targets:
  - macOS arm64
  - macOS x64
  - Windows x64
  - Linux x64
- Each target uploads a ZIP artifact to the workflow run.
- Tag pushes and GitHub publication are disabled.
- Electron Forge no longer defines a GitHub publisher.

### Jak ręcznie przygotować wydanie

1. Zatwierdź i opublikuj na GitHub zmiany przeznaczone do wydania.
2. Otwórz repozytorium w GitHub, przejdź do **Actions** i wybierz workflow **Manual release builds**.
3. Kliknij **Run workflow**, wybierz właściwą gałąź i uruchom workflow. Workflow uruchamia cztery niezależne zadania: macOS arm64, macOS x64, Windows x64 i Linux x64.
4. Poczekaj na zakończenie wszystkich zadań. Niepoprawny wynik jednego celu nie zatrzymuje pozostałych.
5. W szczegółach przebiegu pobierz odpowiednie artefakty:
   - `pupillometry-darwin-arm64`
   - `pupillometry-darwin-x64`
   - `pupillometry-win32-x64`
   - `pupillometry-linux-x64`
6. Każdy artefakt zawiera ZIP aplikacji utworzony przez Electron Forge. Po pobraniu sprawdź nazwę i architekturę pliku przed udostępnieniem.
7. Opcjonalnie utwórz na GitHub **Release** ręcznie, dodając pobrane ZIP-y i opis zmian. Workflow samodzielnie nie tworzy ani nie publikuje release'u.

Ten proces nie używa mechanizmu automatycznych aktualizacji: aplikacja nie sprawdza wydania ani nie pobiera aktualizacji w tle.

Validation:
- `npm run test:release-config`
- `npm run lint`
- `npm test`
- Native and cross-platform ZIP builds completed locally:
  - macOS arm64
  - macOS x64
  - Windows x64
  - Linux x64
- Native platform builds should be run from the matching GitHub Actions runner.

Environment limitations:
- The local macOS shell initially had no `node` on `PATH`; validation used the repository-compatible Node 26 installation.
- `npm ci` could not run the Husky prepare hook because the sandbox blocked `.husky/_`; dependencies were installed with `npm ci --ignore-scripts`.
