FROM ghcr.io/matter-js/matterjs-server@sha256:b7c58f3b8195b81a4ed344acb4f7faa584b7f62b1a29f6c3fd613ee528a6e6b4 AS matter
FROM ghcr.io/ownbee/hass-otbr-docker@sha256:72f10a8cc32a269dfb7f2f994ef22b6d1f381eb07992fd66a725e6d39e60963b
# The upstream HA template renderer is unused by ThreadDock or the OTBR services.
RUN rm -f /usr/bin/tempio
ARG SECURITY_UPDATES=0
RUN if [ "$SECURITY_UPDATES" = 1 ]; then apt-get update && DEBIAN_FRONTEND=noninteractive apt-get -y --no-install-recommends upgrade && apt-get clean && rm -rf /var/lib/apt/lists/*; fi
COPY --from=matter /usr/local/bin/node /usr/local/bin/node
COPY --from=matter /app /app
COPY root/ /
COPY web/ /dock/
COPY firmware/ /firmware/
RUN chmod 755 /start /etc/s6-overlay/s6-rc.d/td-mesh/run /etc/s6-overlay/s6-rc.d/td-matter/run /etc/s6-overlay/s6-rc.d/threaddock/run && node --check /dock/server.mjs && node --check /dock/actions.mjs && node --check /dock/setup.js && node --check /dock/probe.mjs && node --check /dock/network.js
LABEL org.opencontainers.image.title="ThreadDock" org.opencontainers.image.version="0.8.0"
HEALTHCHECK --interval=30s --timeout=10s --start-period=100s --retries=3 CMD curl --cacert /dashboard/server.crt --noproxy '*' -fsS --max-time 7 "https://${LAN_IP}:8585/health"
ENTRYPOINT ["/start"]
