import type { BrowserContext } from "@playwright/test";

type Row = Record<string, unknown> & { id: string; updated_at: string };

/** Faux Supabase en mémoire, partagé entre plusieurs « appareils » : mêmes règles que la migration. */
export class FakeServer {
  tables = new Map<string, Map<string, Row>>();
  files = new Map<string, { body: Buffer; type: string }>();
  private clock = Date.parse("2026-01-01T00:00:00Z");

  async attach(context: BrowserContext): Promise<void> {
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "*",
    };
    await context.route("https://faux.supabase.co/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, headers: cors, contentType: "application/json", json: body });
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });

      if (url.pathname === "/auth/v1/token") {
        const { password } = req.postDataJSON() as { password: string };
        const renewal = url.searchParams.get("grant_type") === "refresh_token";
        if (!renewal && password !== "bon-mot-de-passe")
          return json({ code: "invalid_credentials", message: "Invalid login credentials" }, 400);
        const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
        const exp = Math.floor(Date.now() / 1000) + 36000;
        return json({
          access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", exp })}.x`,
          token_type: "bearer",
          expires_in: 36000,
          expires_at: exp,
          refresh_token: "r",
          user: { id: "u1", email: "test@exemple.fr", aud: "authenticated" },
        });
      }

      const rest = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
      if (rest) {
        const table = this.tables.get(rest[1]!) ?? new Map<string, Row>();
        this.tables.set(rest[1]!, table);
        if (req.method() === "POST") {
          for (const row of req.postDataJSON() as Row[]) {
            const old = table.get(row.id);
            if (old && Date.parse(row.updated_at) < Date.parse(old.updated_at)) continue;
            this.clock += 1000;
            table.set(row.id, {
              ...old,
              ...row,
              user_id: "u1",
              server_at: new Date(this.clock).toISOString(),
            });
          }
          return route.fulfill({ status: 201, headers: cors });
        }
        const since = Date.parse(url.searchParams.get("server_at")!.replace("gt.", ""));
        const rows = [...table.values()]
          .filter((r) => Date.parse(r.server_at as string) > since)
          .sort((a, b) => String(a.server_at).localeCompare(String(b.server_at)));
        return json(rows);
      }

      const path = decodeURIComponent(url.pathname);
      if (path === "/storage/v1/object/list/manga") {
        const { prefix } = req.postDataJSON() as { prefix: string };
        const base = `${prefix.replace(/\/$/, "")}/`;
        return json(
          [...this.files.keys()]
            .filter((k) => k.startsWith(base))
            .slice(0, 100)
            .map((k) => ({ name: k.slice(base.length), id: k })),
        );
      }
      const file = /^\/storage\/v1\/object\/(?:authenticated\/)?manga\/(.+)$/.exec(path)?.[1];
      if (file && req.method() === "POST") {
        this.files.set(file, {
          body: req.postDataBuffer()!,
          type: req.headers()["content-type"] ?? "",
        });
        return json({ Key: `manga/${file}`, Id: file });
      }
      if (file && req.method() === "GET") {
        const f = this.files.get(file);
        return f
          ? route.fulfill({ headers: cors, contentType: f.type, body: f.body })
          : json({ message: "Object not found" }, 404);
      }
      if (path === "/storage/v1/object/manga" && req.method() === "DELETE") {
        const { prefixes } = req.postDataJSON() as { prefixes: string[] };
        const gone = prefixes.filter((p) => this.files.delete(p));
        return json(gone.map((name) => ({ name })));
      }
      return json({ message: `non simulé : ${req.method()} ${path}` }, 501);
    });
  }
}
