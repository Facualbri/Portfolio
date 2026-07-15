const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = 3000;

function sendJSON(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  if (req.method === "POST" && req.url === "/api/generate") {
    try {
      const body = JSON.parse(await readBody(req));
      const apiKey = body.apiKey;
      if (!apiKey) {
        sendJSON(res, 400, { error: "Falta la API key." });
        return;
      }

      const payload = JSON.stringify({
        model: body.model || "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: body.system,
        messages: body.messages,
      });

      const apiRes = await new Promise((resolve, reject) => {
        const r = https.request(
          "https://api.anthropic.com/v1/messages",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-api-key": apiKey,
              "anthropic-version": "2023-06-01",
            },
          },
          (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
              resolve({ status: r.statusCode, body: Buffer.concat(chunks).toString() });
            });
          }
        );
        r.on("error", reject);
        r.write(payload);
        r.end();
      });

      res.writeHead(apiRes.status, { "Content-Type": "application/json" });
      res.end(apiRes.body);
    } catch (err) {
      console.error(err);
      sendJSON(res, 500, { error: "Error interno del servidor." });
    }
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`\n  Postulador IA corriendo en http://localhost:${PORT}\n`);
});
