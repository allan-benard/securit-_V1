// Run once by the MongoDB container: creates the API's limited account.
const dbName = process.env.MONGO_DB;
const user = process.env.MONGO_APP_USERNAME;
const password = process.env.MONGO_APP_PASSWORD;

if (!dbName || !user || !password) {
  throw new Error("MONGO_DB, MONGO_APP_USERNAME and MONGO_APP_PASSWORD must be set");
}

db.getSiblingDB(dbName).createUser({
  user,
  pwd: password,
  roles: [{ role: "readWrite", db: dbName }],
});

print(`User "${user}" created with readWrite on "${dbName}" only.`);
