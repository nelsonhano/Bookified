# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Automated three tier test suite with sixty nine tests across eleven suites covering unit, integration, and end to end workflows.
- Dedicated test runner script utilizing native Node test runner and jiti for TypeScript execution and path alias mapping.
- Resilient custom pricing section component with React error boundary and fallback cards when Clerk billing is disabled.
- Full system architecture, sequence diagrams, and actor explanations in project documentation.

### Changed
- Configured Turbopack root in Next configuration to lock compilation to project root directory.
- Enabled token fallback in upload route to support both standard blob read write token and bookified read write token.
- Enhanced search book segments with valid MongoDB object ID checks and keyword fallback logic.
- Protected server actions revalidation and authentication calls with try catch blocks to allow safe execution in test and offline environments.
- Updated default voice selection in book upload form to preselect Rachel.

### Fixed
- Resolved TypeScript compilation errors in subscription hook caused by unlisted product parameter on Clerk authorization types.
- Fixed PDF rendering type error by passing required canvas element parameter to PDF.js version five render method.
- Corrected database connection module by moving environment variable check inside connection function to prevent top level import crashes.
- Fixed broken image placeholder links pointing to non existent image paths by referencing local SVG assets.
- Resolved Clerk pricing table runtime crash by catching billing disabled errors and displaying styled plan limit cards.
