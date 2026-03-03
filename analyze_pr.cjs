const fs = require("fs");
const data = JSON.parse(fs.readFileSync("C:/Projects/openclaw/pr_comments_full.json", "utf8"));

// Find all top-level codex comments
const codexComments = data.filter(
  (c) => c.in_reply_to_id == null && c.user && c.user.login === "chatgpt-codex-connector[bot]",
);

// Build a set of all reply ids from ademczuk
const ademczukReplies = new Map();
for (const c of data) {
  if (c.in_reply_to_id != null && c.user && c.user.login === "ademczuk") {
    if (!ademczukReplies.has(c.in_reply_to_id)) {
      ademczukReplies.set(c.in_reply_to_id, []);
    }
    ademczukReplies.get(c.in_reply_to_id).push(c.id);
  }
}

// Sort chronologically
codexComments.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

let output = "";
for (const c of codexComments) {
  const replies = ademczukReplies.get(c.id) || [];
  const replied = replies.length > 0 ? "YES (reply_ids=" + replies.join(",") + ")" : "NO";
  output +=
    "=== COMMENT id=" +
    c.id +
    " path=" +
    c.path +
    " line=" +
    (c.line || c.original_line || "null") +
    " created=" +
    c.created_at +
    " replied=" +
    replied +
    " ===\n";
  output += c.body + "\n";
  output += "=== END ===\n\n";
}

fs.writeFileSync("C:/Projects/openclaw/codex_comments_analysis.txt", output);
console.log("Total data comments:", data.length);
console.log("Codex top-level comments:", codexComments.length);

const codexIds = new Set(codexComments.map((c) => c.id));
const repliedCount = [...ademczukReplies.keys()].filter((id) => codexIds.has(id)).length;
console.log("Codex comments with ademczuk replies:", repliedCount);
console.log("Codex comments WITHOUT ademczuk replies:", codexComments.length - repliedCount);
console.log("Output written to C:/Projects/openclaw/codex_comments_analysis.txt");
