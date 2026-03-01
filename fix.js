const fs = require("fs");

const file = "d:/autoclicker/content/target-manager.js";
if (fs.existsSync(file)) {
  let c = fs.readFileSync(file, "utf8");
  c = c.replace(/\\`/g, "`").replace(/\\\$/g, "$");
  fs.writeFileSync(file, c);
  console.log("Fixed", file);
} else {
  console.log("Missing", file);
}
