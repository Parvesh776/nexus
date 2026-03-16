# Contributing to Nexus

Thank you for your interest in contributing to Nexus! This guide will help you get started.

## Code of Conduct

Please be respectful and constructive in all interactions. We're building something together.

## Getting Started

### Prerequisites

- Node.js 20+
- Rust 1.77+
- npm 10+
- Python 3.10+ (for NexusBridge development)

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR-USERNAME/nexus.git
   cd nexus
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Create a branch for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```

5. Run in development mode:
   ```bash
   npm run tauri:dev
   ```

## Development Workflow

### Frontend (React + TypeScript)

Source files are in `src/`:
- `src/components/` — React components
- `src/store/` — Zustand stores
- `src/lib/` — Utilities and adapters
- `src/types/` — TypeScript interfaces

Run typecheck:
```bash
npm run typecheck
```

### Backend (Rust)

Source files are in `src-tauri/src/`:
- `lib.rs` — Plugin registration
- `commands/` — Tauri commands

Check Rust code:
```bash
cd src-tauri && cargo check
```

### NexusBridge (Python)

Source files are in `nexus-bridge/bridge/`:

Install in dev mode:
```bash
cd nexus-bridge
pip install -e .
```

Run:
```bash
nexus-bridge --config nexus-bridge.json
```

## Pull Request Guidelines

1. **Keep PRs focused** — One feature or fix per PR
2. **Update types** — Add TypeScript types for new code
3. **Test your changes** — Make sure the app builds and runs
4. **Follow existing patterns** — Match the code style of surrounding code
5. **Write clear commit messages** — Use conventional commits if possible

### Commit Message Format

```
feat: add new feature
fix: resolve bug in chat streaming
docs: update README installation section
refactor: simplify message parsing logic
```

## Reporting Issues

When reporting bugs, please include:
1. OS and version
2. Steps to reproduce
3. Expected behavior
4. Actual behavior
5. Screenshots if applicable

## Feature Requests

Feature requests are welcome! Please:
1. Check if the feature already exists
2. Search existing issues for duplicates
3. Describe the use case clearly

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
