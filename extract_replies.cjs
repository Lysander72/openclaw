const fs = require("fs");
const data = JSON.parse(fs.readFileSync("C:/Projects/openclaw/pr_comments_full.json", "utf8"));
const arr = Array.isArray(data) ? data : data.body || [];
const replies = arr.filter(
  (c) =>
    c.user &&
    c.user.login === "ademczuk" &&
    c.in_reply_to_id !== null &&
    c.in_reply_to_id !== undefined,
);
replies.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
for (const r of replies) {
  console.log(
    "=== REPLY to comment id=" +
      r.in_reply_to_id +
      " (comment id=" +
      r.id +
      ", created=" +
      r.created_at +
      ") ===",
  );
  console.log(r.body);
  console.log("=== END ===");
  console.log("");
}
console.log("Total ademczuk replies:", replies.length);
