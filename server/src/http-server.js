// Keep pooled connections available longer than the proxy idle timeout (issue #114).
export function configureProxyKeepAlive(server) {
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  return server;
}
