[ThreadDock](../README.md) / Maintenance

# Image security maintenance

[GitHub Actions](https://github.com/marcvandecoevering/ThreadDock/actions/workflows/image.yml) checks the published Linux AMD64 image every Monday at 06:17 UTC. A maintainer can run the same check manually on main. The job starts with the latest published image, saves it locally on the runner and scans the archive with a pinned Trivy release. The scanner has no Docker socket access.

- A scheduled run with no available fixes skips the rebuild.
- When fixes exist, the workflow rebuilds from source with the pinned upstream images and upgrades Debian packages. It runs checks on the application and image, then scans the candidate against the same vulnerability database.
- Automatic security updates require a real improvement, resolution of targeted findings and no new vulnerability IDs for the affected packages. Missing inventory or a failed scan stops publication.
- Source changes to the image trigger a release build. A release must pass the functional checks and cannot introduce new findings or retain fixable high or critical findings.
- Only a passing image from the current main revision can replace the latest tag. A failed job opens one tracking issue if none is already open. Review the failing workflow before closing it.

The scanner can report vulnerabilities without an available fix. A passing build is not a guarantee of zero vulnerabilities. Some fixes require a new upstream Matter or OpenThread version. Review protocol compatibility, migrations and hardware behavior before changing pinned versions. The workflow never modifies firmware, private data, a running Unraid container or Home Assistant. Use Docker on Unraid to apply published updates after a backup.

For a security report, omit private configuration, logs containing keys, home network addresses and device QR codes. Use GitHub private vulnerability reporting when available. Keep public issues limited to non-sensitive details.
