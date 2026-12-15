import { connect } from "./db.js";
import { createApp } from "./app.js";
try {
  const { incidents, client } = await connect();
  const server = createApp(incidents).listen(
    Number(process.env.PORT || 3000),
    "127.0.0.1",
    () =>
      console.log(
        "Relay listening at http://127.0.0.1:" + server.address().port,
      ),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close(() => client.close()));
} catch {
  console.error("Cannot start Relay. Check MongoDB and MONGODB_URI.");
  process.exitCode = 1;
}
