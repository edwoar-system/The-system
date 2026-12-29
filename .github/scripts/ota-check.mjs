// What a TestFlight build gets from the update server right now, and how the last updates run on phones.
// Run by .github/workflows/eas-status.yml. Prints ids, dates, versions and counts only.
import { Buffer } from "node:buffer";
const PROJECT = "8615b925-7af6-44be-83f5-714fad1b7d66";
const WORDS = ["HOW ARE YOU TODAY?", "New version ready", "Only apps I pick"];
async function manifest(version) {
  const r = await fetch(`https://u.expo.dev/${PROJECT}`, { headers: { accept: "multipart/mixed,application/expo+json,application/json", "expo-platform": "ios", "expo-runtime-version": version, "expo-channel-name": "preview", "expo-protocol-version": "1", "expo-api-version": "1", "expo-current-update-id": "00000000-0000-0000-0000-000000000000", "expo-embedded-update-id": "00000000-0000-0000-0000-000000000000" } });
  const text = await r.text();
  const line = text.split(/\r?\n/).find((l) => l.startsWith("{") && l.includes("launchAsset"));
  if (!line) return { version, status: r.status, text: text.slice(0, 300) };
  const m = JSON.parse(line);
  const ext = text.split(/\r?\n/).find((l) => l.startsWith("{") && l.includes("assetRequestHeaders"));
  const headers = ext ? JSON.parse(ext).assetRequestHeaders?.[m.launchAsset?.key] ?? {} : {};
  return { headers, version, status: r.status, id: m.id, createdAt: m.createdAt, runtime: m.runtimeVersion, group: m.metadata?.updateGroup, branch: m.metadata?.branchName, assets: m.assets?.length, launch: m.launchAsset?.url };
}
const seen = [];
for (const v of ["1.11.0", "1.10.0"]) {
  const m = await manifest(v);
  const { launch, headers, ...show } = m;
  console.log("MANIFEST", JSON.stringify(show));
  if (launch) {
    const res = await fetch(launch, { headers });
    const buf = Buffer.from(await res.arrayBuffer());
    const has = (w) => buf.includes(Buffer.from(w, "utf8")) || buf.includes(Buffer.from(w, "utf16le"));
    console.log("BUNDLE", v, res.status, `${(buf.length / 1e6).toFixed(1)} MB`, WORDS.map((w) => `${w}: ${has(w) ? "yes" : "NO"}`).join(" | "));
    seen.push({ v, group: m.group });
  }
}
const gql = async (query, variables = {}) => {
  const r = await fetch("https://api.expo.dev/graphql", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.EXPO_TOKEN}` }, body: JSON.stringify({ query, variables }) });
  return r.json();
};
const fields = async (name) => ((await gql(`query($n:String!){__type(name:$n){fields{name args{name type{name kind ofType{name kind}}} type{name kind ofType{name kind ofType{name}}}}}}`, { n: name })).data?.__type?.fields ?? []).map((f) => `${f.name}(${f.args.map((a) => a.name).join(",")}):${f.type.name ?? f.type.ofType?.name ?? f.type.ofType?.ofType?.name}`);
console.log("SCHEMA UpdateInsights", (await fields("UpdateInsights")).join(" "));
console.log("SCHEMA CumulativeMetrics", (await fields("CumulativeMetrics")).join(" "));
const span = { start: new Date(Date.now() - 3 * 864e5).toISOString(), end: new Date().toISOString() };
for (const { v, group } of seen) {
  const q = `query($g:ID!,$t:InsightsTimespan!){updatesByGroup(group:$g){id message createdAt runtimeVersion insights{totalUniqueUsers(timespan:$t) cumulativeMetrics(timespan:$t){metricsAtLastTimestamp{totalInstalls totalFailedInstalls}}}}}`;
  console.log("INSIGHTS", v, JSON.stringify(await gql(q, { g: group, t: span })).slice(0, 900));
}
