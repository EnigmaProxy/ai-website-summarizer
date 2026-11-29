# Contributing

EnigmaProxy Research welcomes fixes, integration examples, accessibility improvements, and extraction improvements backed by reproducible fixtures.

1. Use Node.js 20.19+ (22 recommended) and run `npm run setup` from the repository root.
2. Start the dashboard with `npm start`. No credentials are needed for the sample workspace or extraction mode.
3. Run `npm run check` and `npm test` before opening a pull request.
4. For Python CLI changes, install `python/requirements.txt` and run `python -m unittest discover -s python` from the root.

The dashboard and queue are Node.js features. Preserve the existing Node.js and Python command-line interfaces. Keep shared extraction and summary behavior consistent when modifying either implementation.

Do not add tracking scripts, commit real credentials or research history, or use third-party websites for automated tests. Use fixtures and injected runners. Identify illustrative sample data clearly. Describe user-facing behavior and validation in your pull request.

For vulnerabilities, see [SECURITY.md](SECURITY.md).
