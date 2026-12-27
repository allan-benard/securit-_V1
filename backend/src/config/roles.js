// Roles and permissions (RBAC, accesscontrol), deny by default.
const { AccessControl } = require("accesscontrol");

const ac = new AccessControl();

ac.grant("user").readOwn("profile");

ac.grant("admin")
  .extend("user")
  .readAny("profile")
  .createAny("challenge")
  .updateAny("challenge")
  .deleteAny("challenge");

module.exports = ac;
