import express from "express";
import { ObjectId } from "mongodb";
import { allowed, priorities, stages } from "../domain.js";

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
function field(value, label, max, min = 1) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    fail(`${label} must contain ${min}–${max} characters.`);
  return value.trim();
}
export function createApp(collection) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", express.json({ limit: "16kb" }), (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && (!req.body || Array.isArray(req.body)))
      fail("Send a JSON object.");
    next();
  });
  const path = "/api/incidents";
  app.get(path, async (req, res) =>
    res.json(await collection.find().sort({ createdAt: -1 }).toArray()),
  );
  app.post(path, async (req, res) => {
    const title = field(req.body.title, "Title", 100, 4);
    const service = field(req.body.service, "Service", 40);
    const owner = field(req.body.owner, "Owner", 40);
    const note = field(req.body.note, "Impact", 800, 4);
    const { priority } = req.body;
    if (!priorities.includes(priority)) fail("Choose P1, P2 or P3.");
    const status = stages[0],
      createdAt = new Date();
    const item = {
      _id: new ObjectId(),
      title,
      service,
      owner,
      priority,
      status,
      createdAt,
      version: 1,
      events: [{ status, owner, note, at: createdAt }],
    };
    await collection.insertOne(item);
    res.status(201).json(item);
  });
  app.post(path + "/:id/events", async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) fail("Invalid incident ID.");
    const _id = new ObjectId(req.params.id);
    const { status, version } = req.body;
    const owner = field(req.body.owner, "Owner", 40);
    const note = field(req.body.note, "Update", 800, 4);
    if (!Number.isSafeInteger(version) || version < 1) fail("Invalid version.");
    const current = await collection.findOne({ _id });
    if (!current) fail("Incident not found.", 404);
    const stale =
      "Someone updated this incident. Review the latest timeline before saving again.";
    if (current.version !== version) fail(stale, 409);
    if (!allowed(current.status).includes(status))
      fail("Invalid status transition.");
    const at = new Date();
    // Compare again in the write so simultaneous edits cannot overwrite one another.
    const result = await collection.findOneAndUpdate(
      { _id, version },
      {
        $set: {
          owner,
          status,
          ...(status === "Resolved" ? { resolvedAt: at } : {}),
        },
        $push: { events: { owner, status, note, at } },
        $inc: { version: 1 },
      },
      { returnDocument: "after" },
    );
    if (!result) fail(stale, 409);
    res.json(result);
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "Invalid JSON." });
    if (err.status === 413)
      return res.status(413).json({ error: "Request too large." });
    if ([400, 404, 409, 415].includes(err.status))
      return res.status(err.status).json({ error: err.message });
    console.error(err.name);
    res.status(503).json({ error: "Storage unavailable. Please retry." });
  });
  return app;
}
