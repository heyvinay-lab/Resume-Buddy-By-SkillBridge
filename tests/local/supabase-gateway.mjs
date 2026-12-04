import { createServer, request } from "node:http";

const port = Number(process.env.RB_GATEWAY_PORT || "55430");
const upstream = Number(process.env.RB_POSTGREST_PORT || "55431");

createServer((incoming, outgoing) => {
  if (!incoming.url?.startsWith("/rest/v1/")) {
    outgoing.writeHead(404).end();
    return;
  }

  const proxy = request({
    hostname: "127.0.0.1",
    port: upstream,
    method: incoming.method,
    path: incoming.url.slice("/rest/v1".length),
    headers: incoming.headers,
  }, (response) => {
    outgoing.writeHead(response.statusCode ?? 502, response.headers);
    response.pipe(outgoing);
  });
  proxy.on("error", () => outgoing.writeHead(502).end());
  incoming.pipe(proxy);
}).listen(port, "127.0.0.1");
