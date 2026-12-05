# Pupillometry

Pupillometry is a desktop application for preprocessing, visualizing, and analyzing pupillometry data exported from iMotions and compatible CSV sources.

The application is built for researchers and supports study, group, and respondent management, configurable preprocessing, sample and metric visualization, and Excel export.

![Pupillometry application interface](assets/hero.png)

## Downloads

Prebuilt packages are available on the [GitHub Releases page](https://github.com/Frown00/Pupillometry/releases).

Packages are built for:

- macOS on Apple silicon (arm64)
- macOS on Intel (x64)
- Windows (x64)
- Linux (x64)

The application does not include an automatic update mechanism.

## Features

- Import and preprocess pupil-size data
- Remove artifacts and detect invalid segments
- Resample and smooth measurements
- Calculate baseline, Z-score, relative, ERPD/PCPD, and other metrics
- Visualize left eye, right eye, and combined pupil measurements
- Divide trials into scenes or time windows
- Manage studies, groups, and respondents
- Export metrics and charts to Excel and PNG files
- Customize preprocessing, marker, validity, resampling, and smoothing settings

## Documentation

Detailed guides are available in English and Polish:

- [Pupillometry_EN.pdf](docs/Pupillometry_EN.pdf)
- [Pupillometry_PL.pdf](docs/Pupillometry_PL.pdf)
- [Manual Release Procedure](docs/manual-release.md)

## Getting Started

### Run a packaged release

1. Open the [GitHub Releases page](https://github.com/Frown00/Pupillometry/releases).
2. Download the archive for your operating system and CPU architecture.
3. Extract the archive and run the packaged application.

Windows may show a SmartScreen warning for an unsigned application. macOS may require approval for a downloaded application depending on local security settings.

### Run from source

Requirements:

- Node.js 26
- npm 11 or newer

```bash
git clone https://github.com/Frown00/Pupillometry.git
cd Pupillometry
npm ci
npm start
```

The development command starts Electron through the Electron Forge Vite plugin.

## Development

Common commands:

```bash
npm start                 # Start the app in development mode
npm run lint              # Run type checks and ESLint
npm test                  # Run the Vitest suite
npm run test:release-config
npm run build             # Package the app
npm run make              # Create platform-specific distributables
npm run test:coverage     # Run tests with coverage
```

The repository requires a `data` directory at the project root for packaged resources. An empty `data/.gitkeep` file is tracked for new checkouts.

Electron 45 is used for desktop packaging. The packaged application uses the secure `pupillometry://app` origin; development mode continues to use the Forge Vite server.

## Technology

- Electron and Electron Forge
- Vite
- TypeScript
- React
- D3.js
- Vitest
- ESLint

## License

MIT. See [package.json](package.json).
