# ThreadDock 1.0.3 verification

Unraid uses one update channel, `latest`. The table separates observed results from additional tests that are still open. Do not mix the HTTPS template, USB helper or integration with older releases. Use one instance per installation.

| Area | Evidence | Additional testing |
| --- | --- | --- |
| Network views | Browser tests check 3 routers and 20 simulated devices across both views, saved preference, router changes, stale and duplicate identities, details and mobile layout. | Compare several physical sensors during simultaneous route changes. |
| First radio | A local test checks the guide without a radio, the firmware checksum, input conversion, English labels with a Dutch browser and a previous language preference, unavailable controller APIs and the transition to protected login. CI also checks the download inside the image. | Confirm the complete fresh-install flow on a second physical Unraid server. |
| Router monitoring | A two-board Unraid installation retained its dataset. Both roles and signal returned in Home Assistant. Tests cover incomplete observations, a five-minute alert, restart, rename and two recovery events. | Physically confirm notification delivery and distinguish intermittent radio loss from incomplete scans. |
| Access | Isolated browser tests exercise TLS, enrollment, login, revocation, open mode and restart. A migration to HTTPS preserved the active dataset. An unauthenticated PC reached the HTTPS setup page, received HTTP 401 for router and status data and could not reach either controller port. The configured Home Assistant host loaded all four integrations and retained both router devices and their existing sensors. | Test certificate renewal separately. |
| Pairing | Simulated devices exercise phone guidance, manual and QR formats, new node detection, USB safeguards and naming. A real temperature and humidity sensor paired through the Home Assistant app. | Test erase on a spare board. |
| Recovery | A temporary directory and a Docker test double exercise restore confirmation, damaged backups and preservation of old data. | Restore a real paired test system and verify control. |
| Image maintenance | Policy tests cover rejection and improvement. CI starts a TLS dashboard with no physical radio. | Observe scheduled maintenance and a genuine fixable rebuild. Applying a published image is a separate Unraid action. |
| Device names | Automated tests cover name changes, stale submissions, conflicts, server identity, untrusted requests, name reset and restart. A real sensor was renamed from ThreadDock and restored from Home Assistant. The registry device and all 19 entity IDs stayed unchanged. | Test simultaneous edits on two live clients. |
| Network map | Browser tests check the named map, router rename from the map, readings, ambiguous identities and mobile layouts. Separate tests check custom names against the configured Matter controller. A real two-radio installation retained the Thread dataset, Matter sensor and access settings. The sensor appeared by its Home Assistant name under the local router. After another restart the same sensor attached through the extender and new readings reached the controller. | Check multiple sensors under several remote routers. |
| Unraid | One template tracks the published image. The upgrade tested the automatic fallback and a successful retry after correcting the [firewall check](unraid.md#verify). Review the [migration](access.md) before updating. | Check a clean Apps installation, verify restart with non-default paths, and compare with an upgrade. |

## Reporting issues

Do not attach setup codes, logs with secrets, credentials, private firmware, or identifiable network details to public issue reports.
