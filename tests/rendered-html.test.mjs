import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

async function fetchBuilt(path = "/", accept = "text/html", origin = "http://localhost") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${path}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(new URL(path, origin), {
      headers: { accept },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the finished Basement Boys homepage", async () => {
  const response = await fetchBuilt();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Basement Boys — Open Source for Fun<\/title>/i);
  assert.match(html, /Then we open the source\./);
  assert.match(html, /A dev group with the source open\./);
  assert.match(html, /Repo pile/);
  assert.match(html, /Robotics Sandbox/);
  assert.match(html, /Drip Council/);
  assert.match(html, /CodexVault/);
  assert.match(html, /Pjario Staltman/);
  assert.match(html, /Sleeper Draft Command Center/);
  assert.match(html, /05 featured repos/);
  assert.match(html, /License it clearly\./);
  assert.match(html, /github\.com\/ChristFollower873461\/robotics-sandbox-spec/);
  assert.match(html, /https:\/\/robotics\.basementboys\.org/);
  assert.match(html, /source-backed robot decision workbench/i);
  assert.match(html, /github\.com\/ChristFollower873461\/dripcouncil/);
  assert.match(
    html,
    /href="https:\/\/dripcouncil\.org"[^>]*aria-label="Try a case: Drip Council \(opens in a new tab\)"/,
  );
  assert.match(html, /github\.com\/ChristFollower873461\/codexvault/);
  assert.match(
    html,
    /href="https:\/\/vault\.basementboys\.org"[^>]*aria-label="View walkthrough: CodexVault \(opens in a new tab\)"/,
  );
  assert.match(html, /safe browser walkthrough/i);
  assert.match(html, /github\.com\/ChristFollower873461\/pjario-staltman/);
  assert.match(html, /compact operating system for agent-built software/i);
  assert.match(html, /Quiet Aggregate/);
  assert.match(html, /independently repeated, verified findings/i);
  assert.doesNotMatch(html, /class="project-source project-live"[^>]*aria-label="[^"]*Pjario Staltman/);
  assert.doesNotMatch(html, /aria-label="Open the live /);
  assert.match(
    html,
    /github\.com\/ChristFollower873461\/sleeper-draft-command-center/,
  );
  assert.match(html, /Chrome MV3 \/ JavaScript/);
  assert.match(html, /read-only live and manual Sleeper draft rooms/i);
  assert.match(
    html,
    /aria-label="Explore \+ install: Sleeper Draft Command Center"/,
  );
  assert.match(html, /Explore \+ install/);
  const localProjectLink = html.match(/<a[^>]*href="\/sleeper-draft-command-center"[^>]*>/)?.[0];
  assert.ok(localProjectLink, "homepage exposes the local project journey");
  assert.doesNotMatch(localProjectLink, /target="_blank"/, "local navigation keeps browser history in this tab");
  assert.match(html, /\/bb-mark\.svg/);
  assert.doesNotMatch(html, /src="\/logo\.svg"/);
  assert.match(html, /data-agent="site-summary"/);
  assert.match(html, /\/\.well-known\/agent\.json/);
  assert.doesNotMatch(html, /pitch deck/i);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
  assert.doesNotMatch(html, /href="http:\/\//i);
  assert.doesNotMatch(html, /\/_vinext\/image/);
});

test("puts the project index within reach and keeps every destination", async () => {
  const response = await fetchBuilt();
  assert.equal(response.status, 200);
  const html = await response.text();
  // Visible text of a rendered fragment: drop markup (comments included) until none is left.
  const text = (fragment) => {
    let value = fragment;
    let previous;
    do {
      previous = value;
      value = value.replace(/<[^>]+>/g, "");
    } while (value !== previous);
    return value.replace(/\s+/g, " ").trim();
  };
  const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

  // Section order: poster, then the index, then About, then the machine routes.
  const order = ['id="top"', 'id="projects"', 'aria-label="Basement Boys statistics"', 'id="about"', 'id="machine"']
    .map((marker) => html.indexOf(marker));
  assert.ok(order.every((index) => index > 0), "every section marker is rendered");
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "hero, projects, stats, about, machine in that order");

  // Projects leads the header nav (the phone header shows only the first nav link).
  const nav = html.match(/<nav aria-label="Primary navigation">([\s\S]*?)<\/nav>/)?.[1] ?? "";
  assert.deepEqual(
    [...nav.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((link) => [link[1], link[2]]),
    [["#projects", "Projects"], ["#about", "About"], ["#machine", "Machine stuff"]],
  );
  assert.match(html, /<a href="#projects"[^>]*>Browse open source/);

  // Anchors, skip link and agent hooks stay where machines and people expect them.
  assert.match(html, /<a class="skip-link" href="#main">/);
  for (const id of ["top", "main", "projects", "about", "machine"]) {
    assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id} anchor`);
  }
  for (const hook of ["navigation", "site-summary", "name", "about", "topics"]) {
    assert.match(html, new RegExp(`data-agent="${hook}"`));
  }

  const rows = html.match(/<article class="project-row">[\s\S]*?<\/article>/g) ?? [];
  const expected = [
    ["OSS-001", "Robotics Sandbox", "robotics-sandbox-spec", "https://robotics.basementboys.org", "Open the workbench"],
    ["OSS-002", "Drip Council", "dripcouncil", "https://dripcouncil.org", "Try a case"],
    ["OSS-003", "CodexVault", "codexvault", "https://vault.basementboys.org", "View walkthrough"],
    ["OSS-004", "Pjario Staltman", "pjario-staltman", null, null],
    ["OSS-005", "Sleeper Draft Command Center", "sleeper-draft-command-center", "/sleeper-draft-command-center", "Explore + install"],
  ];
  assert.equal(rows.length, expected.length);

  let externalDemos = 0;
  let sameTabJourneys = 0;
  rows.forEach((row, index) => {
    const [id, title, repo, demoHref, demoLabel] = expected[index];
    assert.equal(text(row.match(/<span class="project-id">[\s\S]*?<\/span>/)[0]), id, "numbered rows stay numbered");
    assert.equal(text(row.match(/<h3>[\s\S]*?<\/h3>/)[0]), title);

    // A short task leads, the technical detail follows.
    const task = row.indexOf('<p class="project-task">');
    const detail = row.indexOf('<p class="project-detail">');
    assert.ok(task > 0 && detail > task, `${title} leads with a task, then the detail`);
    const taskText = text(row.match(/<p class="project-task">[\s\S]*?<\/p>/)[0]);
    const detailText = text(row.match(/<p class="project-detail">[\s\S]*?<\/p>/)[0]);
    assert.ok(taskText.length > 0 && taskText.length < detailText.length, `${title} task is the short line`);

    const links = [...row.matchAll(/<a\s[^>]*>[\s\S]*?<\/a>/g)].map((match) => {
      const tag = match[0].match(/<a\s[^>]*>/)[0];
      return {
        tag,
        href: attr(tag, "href"),
        name: attr(tag, "aria-label"),
        label: text(match[0]).replace(/\s*[↗→]$/, ""),
      };
    });
    assert.equal(links.length, demoHref ? 2 : 1, `${title} link count`);

    const source = links.at(-1);
    assert.equal(source.href, `https://github.com/ChristFollower873461/${repo}`);
    assert.equal(source.label, "MIT / GitHub");
    assert.match(source.tag, /target="_blank"/);
    assert.match(source.tag, /rel="noreferrer"/);
    assert.doesNotMatch(source.tag, /project-live/, "source link stays visually distinct from the action");

    if (demoHref) {
      const demo = links[0];
      assert.equal(demo.href, demoHref);
      assert.equal(demo.label, demoLabel);
      assert.match(demo.tag, /project-live/);
      if (demoHref.startsWith("/")) {
        sameTabJourneys += 1;
        assert.doesNotMatch(demo.tag, /target=|rel=/);
      } else {
        externalDemos += 1;
        assert.match(demo.tag, /target="_blank"/);
        assert.match(demo.tag, /rel="noreferrer"/);
      }
    }

    // Accessible names start with the visible label and name the project.
    for (const link of links) {
      assert.ok(link.name.startsWith(link.label), `"${link.name}" starts with visible label "${link.label}"`);
      assert.ok(link.name.includes(title), `"${link.name}" names ${title}`);
      assert.equal(
        link.name.endsWith(" (opens in a new tab)"),
        link.tag.includes('target="_blank"'),
        `"${link.name}" says it opens a new tab only when it does`,
      );
    }
  });
  assert.equal(externalDemos, 3, "three external demos");
  assert.equal(sameTabJourneys, 1, "one same-tab Sleeper journey");
});

test("publishes a searchable Sleeper Draft Command Center project page", async () => {
  const response = await fetchBuilt(
    "/sleeper-draft-command-center",
    "text/html",
    "https://basementboys.org",
  );
  assert.equal(response.status, 200);
  const html = await response.text();

  assert.match(html, /<title>Sleeper Draft Command Center — Basement Boys<\/title>/i);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/basementboys\.org\/sleeper-draft-command-center"\s*\/?>/i,
  );
  assert.match(html, /Your rankings, live room context, and an offline board/i);
  assert.match(html, /300 ms/);
  assert.match(html, /never submits a pick/i);
  assert.match(html, /future keepers/i);
  assert.match(html, /traded picks/i);
  assert.match(html, /v0\.3\.0-beta\.1/);
  assert.match(html, /application\/ld\+json/);
  const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(jsonLd);
  const application = JSON.parse(jsonLd);
  assert.equal(application["@type"], "SoftwareApplication");
  assert.equal(new URL(application.downloadUrl).pathname.split("/").at(-1), `v${application.softwareVersion}`);
  assert.equal(application.softwareVersion, "0.3.0-beta.1");
  assert.match(html, /src="\/sleeper-draft-command-center\.png"/);
  assert.doesNotMatch(html, /href="http:\/\//i);
});

test("does not expose the unused image optimization endpoint", async () => {
  const response = await fetchBuilt(
    "/_vinext/image?url=%2Fbb-mark.svg&w=64&q=75",
    "image/avif",
    "https://basementboys.org",
  );
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("location"), null);
});

test("redirects production traffic to the canonical HTTPS origin", async () => {
  const insecure = await fetchBuilt("/projects?from=test", "text/html", "http://basementboys.org");
  assert.equal(insecure.status, 308);
  assert.equal(
    insecure.headers.get("location"),
    "https://basementboys.org/projects?from=test",
  );

  const www = await fetchBuilt("/", "text/html", "https://www.basementboys.org");
  assert.equal(www.status, 308);
  assert.equal(www.headers.get("location"), "https://basementboys.org/");
});

test("sets browser safety headers on public responses", async () => {
  const response = await fetchBuilt("/", "text/html", "https://basementboys.org");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(
    response.headers.get("strict-transport-security"),
    "max-age=31536000",
  );
  assert.match(response.headers.get("permissions-policy") ?? "", /payment=\(\)/);

  const csp = response.headers.get("content-security-policy") ?? "";
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /upgrade-insecure-requests/);
});

test("publishes complete social preview and icon metadata", async () => {
  const response = await fetchBuilt();
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/basementboys\.org\/"\s*\/?>/i,
  );
  assert.match(
    html,
    /<meta property="og:image" content="https:\/\/basementboys\.org\/basement-boys-social\.png"\s*\/?>/i,
  );
  assert.match(html, /<meta property="og:image:width" content="1200"\s*\/?>/i);
  assert.match(html, /<meta property="og:image:height" content="630"\s*\/?>/i);
  assert.match(html, /<meta property="og:image:type" content="image\/png"\s*\/?>/i);
  assert.match(
    html,
    /<meta property="og:image:alt" content="Basement Boys — open-source tools, experiments, and reference projects\."\s*\/?>/i,
  );
  assert.match(
    html,
    /<meta name="twitter:card" content="summary_large_image"\s*\/?>/i,
  );
  assert.match(
    html,
    /<meta name="twitter:image" content="https:\/\/basementboys\.org\/basement-boys-social\.png"\s*\/?>/i,
  );
  assert.match(
    html,
    /<meta name="twitter:image:alt" content="Basement Boys — open-source tools, experiments, and reference projects\."\s*\/?>/i,
  );
  assert.match(
    html,
    /<link rel="icon" href="https:\/\/basementboys\.org\/favicon-32\.png" sizes="32x32" type="image\/png"\s*\/?>/i,
  );
  assert.match(
    html,
    /<link rel="icon" href="https:\/\/basementboys\.org\/favicon-16\.png" sizes="16x16" type="image\/png"\s*\/?>/i,
  );
  assert.match(
    html,
    /<link rel="apple-touch-icon" href="https:\/\/basementboys\.org\/apple-touch-icon\.png" sizes="180x180" type="image\/png"\s*\/?>/i,
  );
});

test("keeps the social image inside the common preview-service budget", async () => {
  const imageUrl = new URL("../public/basement-boys-social.png", import.meta.url);
  const [png, imageStat] = await Promise.all([readFile(imageUrl), stat(imageUrl)]);

  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(imageStat.size < 1_000_000, `expected social image below 1 MB; got ${imageStat.size} bytes`);
});

test("sitemap exposes the Sleeper Draft Command Center page", async () => {
  const sitemap = await readFile(
    new URL("../dist/client/sitemap.xml", import.meta.url),
    "utf8",
  );
  assert.match(
    sitemap,
    /<loc>https:\/\/basementboys\.org\/sleeper-draft-command-center<\/loc>/,
  );
  assert.match(sitemap, /<lastmod>2026-09-02<\/lastmod>/);
});

test("publishes the public agent card", async () => {
  const file = await readFile(
    new URL("../dist/client/.well-known/agent.json", import.meta.url),
    "utf8",
  );
  const payload = JSON.parse(file);
  assert.equal(payload.name, "Basement Boys");
  assert.equal(payload.safety.authentication, false);
  assert.equal(payload.safety.payments, false);
  assert.equal(payload.safety.automated_write_endpoint, false);
  assert.deepEqual(payload.public_routes, [
    "/",
    "/sleeper-draft-command-center",
    "/robots.txt",
    "/sitemap.xml",
    "/.well-known/agent.json",
  ]);
  assert.equal(payload.featured_projects[0].name, "Sleeper Draft Command Center");
  assert.equal(payload.featured_projects[0].safety.read_only, true);
  assert.equal(payload.featured_projects[0].safety.project_backend, false);
});
