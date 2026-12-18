/* Linux / macOS / Windows のいずれでも TZ=Asia/Tokyo を揃えてテストスクリプトを実行する */
const { spawnSync } = require("child_process");
const [target, ...rest] = process.argv.slice(2);
if (!target) {
  console.error("Usage: node tests/run-with-tz.js <script> [args...]");
  process.exit(1);
}
const res = spawnSync(process.execPath, [target, ...rest], {
  stdio: "inherit",
  env: Object.assign({}, process.env, { TZ: "Asia/Tokyo" }),
});
if (res.error) throw res.error;
process.exit(res.status == null ? 1 : res.status);
