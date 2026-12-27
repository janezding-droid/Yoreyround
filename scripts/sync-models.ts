import { manifest } from "../src/data/assetManifest";
import { execFileSync } from "node:child_process";
import { join, basename, extname } from "node:path";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  cpSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
const repo =
  process.env.MODELS_REPO_URL || "https://github.com/janezding-droid/-";
const tmp = mkdtempSync(join(tmpdir(), "orbit-")),
  out = "public/assets/models";
try {
  const root = process.env.MODELS_LOCAL || join(tmp, "repo");
  if (!process.env.MODELS_LOCAL)
    execFileSync("git", ["clone", "--depth", "1", "--", repo, root], {
      stdio: "inherit",
    });
  mkdirSync(out, { recursive: true });
  cpSync("node_modules/three/examples/jsm/libs/draco/gltf", "public/draco", {
    recursive: true,
    filter: (p) => !p.includes("encoder"),
  });
  const files = readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((x) => x.replaceAll("\\", "/"))
    .sort();
  const missing: string[] = [],
    audit = [];
  for (const a of manifest) {
    const matches = files.filter(
      (p) =>
        /\.glb$/i.test(p) &&
        a.aliases.includes(basename(p, extname(p)).toLowerCase()),
    );
    matches.push(
      ...files.filter((p) => p.endsWith("models/agents/" + a.index + ".bin")),
    );
    let ok = false;
    for (const path of matches) {
      try {
        let b: Buffer = readFileSync(join(root, path));
        if (b[0] === 31 && b[1] === 139) b = gunzipSync(b);
        if (
          b.toString("ascii", 0, 4) !== "glTF" ||
          b.readUInt32LE(4) !== 2 ||
          b.readUInt32LE(8) !== b.length
        )
          continue;
        const data = JSON.parse(
          b.toString("utf8", 20, 20 + b.readUInt32LE(12)),
        );
        if (!data.meshes?.length) continue;
        audit.push({
          name: a.name,
          path,
          clips: data.animations?.map((x: { name: string }) => x.name),
          anchors: data.nodes
            .filter((n: { name: string }) => /Socket|Camera/i.test(n.name))
            .map((n: { name: string }) => n.name),
        });
        writeFileSync(join(out, a.id + ".glb"), b);
        ok = true;
        break;
      } catch (e) {
        console.warn(path, e);
      }
    }
    if (!ok) missing.push(a.name);
  }
  writeFileSync("public/models.json", JSON.stringify(audit, null, 2));
  console.log(
    "已成功對應（" + audit.length + "/30）",
    "尚未在 " + repo.replace("https://github.com/", "") + " 找到的缺漏清單",
    missing.join("、") || "無",
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
