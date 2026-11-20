// Create an account from the Book 3 (sign-up is closed on the public site by default).
// Usage:  docker compose exec api node create-user.js <username>
// The first account created also takes over all data saved before login existed.
import readline from "readline";
import { pool, waitForDb, runMigrations, normaliseUsername, validateCredentials, createUser } from "./db.js";

// One readline interface for every prompt; typed characters are not echoed.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let prompt = "";
rl._writeToOutput = (s) => { if (prompt && s.includes(prompt)) process.stdout.write(prompt); };

function askHidden(question) {
  prompt = question;
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      process.stdout.write("\n");
      resolve(answer);
    }));
}

async function main() {
  const username = normaliseUsername(process.argv[2]);
  if (!username) {
    console.error("Usage: docker compose exec api node create-user.js <username>");
    process.exit(1);
  }
  await waitForDb();
  await runMigrations();

  const password = await askHidden("Password: ");
  const confirm = await askHidden("Confirm password: ");
  if (password !== confirm) throw new Error("Passwords don't match");
  const problem = validateCredentials(username, password);
  if (problem) throw new Error(problem);

  const user = await createUser(username, password);
  console.log(`Created user "${user.username}" (id ${user.id}).`);
  if (user.claimed) console.log(`Moved ${user.claimed} existing saved key(s) into this account.`);
}

main()
  .catch((err) => {
    console.error(err.code === "ER_DUP_ENTRY" ? "That username already exists." : `Error: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    rl.close();
    pool.end();
  });
