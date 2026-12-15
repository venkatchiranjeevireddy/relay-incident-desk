import { connect } from "./db.js";
import { stages } from "../domain.js";
const rows = [
  [
    "Checkout requests timing out",
    "Payments API",
    "Maya Rao",
    "P1",
    13,
    0,
    "One in five card payments times out. Checking the gateway connection pool.",
  ],
  [
    "Delayed delivery of order receipts",
    "Notifications",
    "Sam Lee",
    "P2",
    37,
    1,
    "Receipt queue is growing. Orders are still being saved.",
  ],
  [
    "Elevated latency on sign-in",
    "Identity",
    "Nina Patel",
    "P2",
    82,
    2,
    "Sign-in p95 has exceeded 900 ms in two regions.",
  ],
  [
    "Stale results in product search",
    "Search",
    "Alex Kim",
    "P3",
    157,
    1,
    "Recently added products are missing from search results.",
  ],
  [
    "Retry spike on webhook delivery",
    "Integrations",
    "Maya Rao",
    "P3",
    244,
    2,
    "Partner endpoints receive duplicate retries.",
  ],
  [
    "Image uploads returning 503",
    "Media",
    "Alex Kim",
    "P2",
    368,
    3,
    "Uploads failed after a storage policy change.",
  ],
  [
    "Cache misses on catalog reads",
    "Catalog",
    "Sam Lee",
    "P3",
    502,
    3,
    "Cold cache after a deployment.",
  ],
  [
    "Session refresh failures",
    "Identity",
    "Nina Patel",
    "P2",
    530,
    3,
    "Refresh calls rejected after key rotation.",
  ],
  [
    "Slow invoice export",
    "Payments API",
    "Maya Rao",
    "P3",
    675,
    3,
    "Report generation slowed after a batch import.",
  ],
  [
    "Webhook backlog",
    "Integrations",
    "Sam Lee",
    "P2",
    920,
    3,
    "Worker capacity below demand.",
  ],
  [
    "Email bounce alerts",
    "Notifications",
    "Alex Kim",
    "P3",
    952,
    3,
    "Sender configuration mismatch.",
  ],
  [
    "Missing product thumbnails",
    "Media",
    "Nina Patel",
    "P2",
    1250,
    3,
    "Thumbnail worker stopped processing new images.",
  ],
];
const { client, incidents } = await connect();
try {
  if (await incidents.findOne({}))
    console.log("Skipped samples. The collection already contains incidents.");
  else {
    const now = Date.now();
    await incidents.insertMany(
      rows.map(
        ([title, service, owner, priority, minutes, step, impact], index) => {
          const createdAt = new Date(now - minutes * 60000);
          const notes = [
            impact,
            [
              "",
              "A worker lost its queue lease. Restarting the consumer.",
              "Traced to a connection limit on the session store.",
              "The indexer stopped after a malformed record. Replaying from the last checkpoint.",
              "A downstream timeout triggered retries.",
            ][index] ||
              "Isolated the affected worker and checked recent changes.",
            index === 2
              ? "Increased the pool size. Watching p95 for 15 minutes."
              : index === 4
                ? "Backoff adjusted. Check retry volume at the next handoff."
                : "Mitigation applied. Checking live requests.",
            "Verified normal traffic for 15 minutes and closed the incident.",
          ];
          const events = stages
            .slice(0, step + 1)
            .map((status, k) => ({
              status,
              owner,
              note: notes[k],
              at: new Date(
                +createdAt + k * (step === 3 ? 35 : minutes / 3) * 60000,
              ),
            }));
          return {
            title,
            service,
            owner,
            priority,
            createdAt,
            status: stages[step],
            version: events.length,
            events,
            ...(step === 3 ? { resolvedAt: events.at(-1).at } : {}),
          };
        },
      ),
    );
    console.log("Created sample incidents.");
  }
} finally {
  await client.close();
}
