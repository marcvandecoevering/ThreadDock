# Development verification

The single update channel follows the tested image on latest. Version 1.0 requires the checks below. Do not mix the HTTPS template, USB helper or integration with older releases. Use one instance per installation.

| Area | Evidence | Still required |
| --- | --- | --- |
| 0.4.1 and 0.4.2 | A two-board Unraid installation retained its dataset. Both roles and signal returned in Home Assistant. Tests cover incomplete observations, a five-minute alert, restart, rename and two recovery events. | Physically confirm notification delivery and distinguish intermittent radio loss from incomplete scans. |
| 0.5 | Isolated browser tests exercise TLS, enrollment, login, revocation, open mode and restart. A real 0.4.2 → 0.9.0 upgrade preserved the active dataset. An unauthenticated PC reached the HTTPS setup page, received HTTP 401 for router and status data and could not reach either controller port. The configured Home Assistant host loaded all four integrations and retained both router devices and their existing sensors. | Test certificate renewal separately. |
| 0.6 | Simulated devices exercise phone guidance, manual and QR formats, new node detection, USB safeguards and naming. A real temperature and humidity sensor paired through the Home Assistant app. | Check it after restart, prove its route through the extender, and test erase on a spare board. |
| 0.7 | A temporary directory and a Docker test double exercise restore confirmation, damaged backups and preservation of old data. | Restore a real paired test system and verify control. |
| 0.8 | Policy tests cover rejection and improvement. CI starts a TLS dashboard with no physical radio. | Observe scheduled maintenance and a genuine fixable rebuild. Applying a published image is a separate Unraid action. |
| 0.9.2 | Automated tests cover name changes, stale submissions, conflicts, server identity, untrusted requests, name reset and restart. A real sensor was renamed from ThreadDock and restored from Home Assistant. The registry device and all 19 entity IDs stayed unchanged. | Test simultaneous edits on two live clients. |
| 0.9.1 | Browser tests check the named map, router rename from the map, readings, ambiguous identities and mobile layouts. Separate tests check custom names against the configured Matter controller. A real two-radio installation retained the Thread dataset, Matter sensor and access settings. The sensor appeared by its Home Assistant name under the local router. After another restart the same sensor attached through the extender and new readings reached the controller. | Check multiple sensors under several remote routers. |
| 0.9 | One template tracks the published image. The upgrade tested the automatic fallback and a successful retry after correcting the [firewall check](unraid.md#verify). Review the [migration](access.md) before updating. | Check a clean Apps installation, verify restart with non-default paths, and compare with an upgrade. |

## Release decision

Wait to label the release 1.0 until the hardware checks pass and repeat unexplained losses affecting control are resolved. No minimum waiting period applies. Publish the exact tested image with aligned source, helper, integration and template. Review migration links and version-specific instructions before moving the release channel.

Do not attach setup codes, logs with secrets, credentials, private firmware, or identifiable network details to public issue reports.
